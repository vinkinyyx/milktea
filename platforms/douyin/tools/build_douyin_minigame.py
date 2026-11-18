"""Build a local Douyin mini-game candidate from the shared Cocos project.

The shared Cocos project (common/game/) is platform-neutral. This script stages it, applies the Douyin
ad policies, runs the release gates, then asks the installed Creator 3.8.8 to build the built-in
bytedance-mini-game target. It does not upload, open Douyin DevTools, or touch the developer console.
"""
from pathlib import Path
import argparse, hashlib, json, os, re, shutil, subprocess, sys, datetime, zipfile

ROOT = Path(__file__).resolve().parents[3]
PLATFORM_DIR = Path(__file__).resolve().parents[1]
PLATFORM_CONFIG = PLATFORM_DIR / "config"
CREATOR = Path(r"C:\ProgramData\cocos\editors\Creator\3.8.8\CocosCreator.exe")
IGNORED = {"library", "temp", "build", "local", ".git", "evidence", "profiles", ".creator"}

sys.path.insert(0, str(ROOT / "common/tools"))
from stage_platform_runtime import stage_runtime


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def manifest(project):
    files = [p for folder in ("assets", "settings") for p in (project / folder).rglob("*") if p.is_file()]
    files += [project / "package.json", project / "tsconfig.json"]
    return {p.relative_to(project).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build-id", required=True)
    platform = json.loads((PLATFORM_CONFIG / "douyin-minigame.json").read_text(encoding="utf-8-sig"))
    parser.add_argument("--app-id", default=platform["appId"], help="Douyin mini-game AppID; defaults to platforms/douyin/config/douyin-minigame.json")
    parser.add_argument("--version", default="0.0.1")
    parser.add_argument("--evidence-dir", help="Evidence directory relative to project root")
    args = parser.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", args.build_id):
        parser.error("build-id must be an ASCII directory name")
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", args.version):
        parser.error("version must have three numeric components")
    project = ROOT / "common" / "game"
    artifacts = ROOT / "build-artifacts"
    staged = artifacts / "cocos-p1b-build-source" / args.build_id
    output = artifacts / "cocos-douyin-minigame-build" / args.build_id
    evidence = ROOT / args.evidence_dir if args.evidence_dir else ROOT / "evidence/Douyin" / args.build_id
    for path in (staged, output, evidence):
        if path.exists():
            raise FileExistsError(f"Preserve existing candidate and choose a new build-id: {path}")
    if not CREATOR.is_file():
        raise FileNotFoundError(CREATOR)
    evidence.mkdir(parents=True)
    output.mkdir(parents=True)
    before = manifest(project)
    save(evidence / "source-manifest.json", before)
    record = {"buildId": args.build_id, "startedAt": datetime.datetime.now().astimezone().isoformat(),
              "originalProject": str(project), "stagedProject": str(staged), "output": str(output),
              "appIdConfigured": bool(args.app_id), "appId": args.app_id, "version": args.version,
              "platform": "douyin", "runtimeVerified": False, "status": "STARTED",
              "sourceManifestCount": len(before),
              "sourceManifestSha256": hashlib.sha256(json.dumps(before, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest(),
              "tools": {"python": sys.version.split()[0], "node": subprocess.run(["node.exe", "--version"], capture_output=True, text=True).stdout.strip(),
                        "creator": str(CREATOR), "buildTarget": "bytedance-mini-game"}}

    def run(name, command, env=None):
        save(evidence / (name + "-command.json"), {"command": command, "cwd": str(staged)})
        with (evidence / (name + ".log")).open("w", encoding="utf-8") as log:
            code = subprocess.run(command, cwd=staged, env=env, stdout=log, stderr=subprocess.STDOUT).returncode
        record[name + "ExitCode"] = code
        if code != 0:
            raise RuntimeError(f"{name} failed with exit {code}; see {evidence / (name + '.log')}")
        return (evidence / (name + ".log")).read_text(encoding="utf-8")

    try:
        shutil.copytree(project, staged, ignore=shutil.ignore_patterns(*IGNORED))
        if manifest(staged) != before:
            raise ValueError("Source copy does not match original")
        stage_runtime(PLATFORM_DIR, staged / "assets/scripts/platform")
        runtime = staged / "assets/scripts/core/AppRuntime.ts"
        text, count = re.subn(r"static readonly buildId = '[^']+';", f"static readonly buildId = '{args.build_id}';", runtime.read_text(encoding="utf-8"))
        if count != 1:
            raise ValueError("Expected exactly one build identity")
        runtime.write_text(text, encoding="utf-8")
        copied = {}
        for name in ("rewarded-ad-policy.json", "spill-revive-policy.json"):
            source = PLATFORM_CONFIG / name
            target = staged / "assets/resources/config" / name
            if not source.is_file() or not target.is_file():
                raise FileNotFoundError(f"missing Douyin policy pair: {source} -> {target}")
            shutil.copyfile(source, target)
            copied[name] = hashlib.sha256(target.read_bytes()).hexdigest()
        save(evidence / "platform-config.json", {"source": str(PLATFORM_CONFIG), "files": copied})
        run("release-assets", [sys.executable, str(ROOT / "common" / "tools/prepare_p1c_release_assets.py"), "--project", str(staged), "--evidence-dir", str(evidence)])
        run("release-code", ["node.exe", str(ROOT / "common" / "tools/strip_p1c_release_debug.cjs"), str(staged), str(evidence / "release-code-staging.json")])
        tsc = staged / "node_modules/typescript/bin/tsc"
        run("typecheck", ["node.exe", str(tsc), "--project", str(staged / "tsconfig.json")])
        gate_log = run("host-utf8-gate", ["node.exe", str(ROOT / "common" / "tools/verify_host_utf8.cjs"), "--project", str(staged)])
        gate_lines = [line for line in gate_log.splitlines() if line.strip()]
        gate_summary = json.loads(gate_lines[-1])
        if gate_summary.get("status") != "PASS":
            raise RuntimeError(f"host-utf8-gate did not report PASS: {gate_summary}")
        record["hostUtf8Gate"] = {"project": str(staged), "exitCode": 0, "log": str(evidence / "host-utf8-gate.log"), **gate_summary}
        boot = json.loads((staged / "assets/scenes/Boot.scene.meta").read_text(encoding="utf-8-sig"))["uuid"]
        config = {"platform": "bytedance-mini-game", "name": "奶茶挤挤", "buildPath": str(output),
                  "outputName": "bytedance-mini-game", "debug": False, "sourceMaps": False, "startScene": boot,
                  "scenes": [{"uuid": boot, "url": "db://assets/scenes/Boot.scene"}],
                  "packages": {"bytedance-mini-game": {"appid": args.app_id, "orientation": platform.get("orientation", "portrait")}}}
        config_path = evidence / "creator-build-config.json"
        save(config_path, config)
        save(evidence / "staged-source-manifest.json", manifest(staged))
        command = [str(CREATOR), "--user-data-dir=" + str(evidence / "creator-user-data"), "--project", str(staged), "--build", "configPath=" + str(config_path)]
        save(evidence / "creator-command.json", {"command": command, "cwd": str(staged), "childEnvironment": {"MILKTEA_DISABLE_EDITOR_BRIDGE": "1"}})
        env = os.environ.copy()
        env["MILKTEA_DISABLE_EDITOR_BRIDGE"] = "1"
        with (evidence / "creator.log").open("w", encoding="utf-8") as log:
            record["creatorExitCode"] = subprocess.run(command, cwd=staged, env=env, stdout=log, stderr=subprocess.STDOUT).returncode
        if record["creatorExitCode"] != 36:
            raise RuntimeError(f"Creator exit {record['creatorExitCode']}; expected installed 3.8.8 BUILD_SUCCESS=36")
        package_root = output / "bytedance-mini-game"
        if not package_root.is_dir():
            candidates = [p for p in output.iterdir() if p.is_dir() and (p / "game.json").is_file()]
            if len(candidates) != 1:
                raise ValueError(f"Cannot locate the bytedance-mini-game output under {output}")
            package_root = candidates[0]
        for required in ("game.js", "game.json", "project.config.json"):
            if not (package_root / required).is_file():
                raise ValueError(f"Douyin package is missing {required}")
        game_json = json.loads((package_root / "game.json").read_text(encoding="utf-8"))
        record["gameJson"] = game_json
        if game_json.get("deviceOrientation") != platform.get("orientation", "portrait"):
            raise ValueError(f"unexpected deviceOrientation: {game_json.get('deviceOrientation')}")
        project_config = json.loads((package_root / "project.config.json").read_text(encoding="utf-8"))
        if args.app_id:
            if project_config.get("appid") != args.app_id:
                raise ValueError(f"project.config.json appid {project_config.get('appid')!r} does not match {args.app_id!r}")
        else:
            # Creator writes its placeholder when no AppID is supplied. Keep the local build importable
            # but explicitly unconfigured so it can never be mistaken for an uploadable package.
            project_config["appid"] = ""
            (package_root / "project.config.json").write_text(json.dumps(project_config, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            record["appIdPlaceholderRemoved"] = True
            record["requiresAppId"] = True
        record["projectConfigAppId"] = project_config.get("appid")
        forbidden = ("FakeRewardedAdProvider", "debug-mock", "rewardedMock", "__P1B_FIXTURES__", "makeFixtureSnapshot", "__P1B_DIAGNOSTICS__")
        leaked, found = [], {"createRewardedVideoAd": False, "getImRankList": False, "isEnded": False}
        for path in package_root.rglob("*.js"):
            text = path.read_text(encoding="utf-8", errors="ignore")
            leaked += [term for term in forbidden if term in text]
            for term in found:
                found[term] = found[term] or term in text
        if leaked:
            raise ValueError(f"Douyin package contains debug-only strings: {sorted(set(leaked))}")
        if not all(found.values()):
            raise ValueError(f"Douyin adapters missing from package: {found}")
        record["packageSignals"] = found
        zip_path = output / "douyin-minigame.zip"
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
            for path in sorted(package_root.rglob("*")):
                if path.is_file():
                    z.write(path, path.relative_to(package_root).as_posix())
        with zipfile.ZipFile(zip_path) as z:
            if z.testzip() is not None:
                raise ValueError("ZIP integrity failure")
            names = set(z.namelist())
            if not {"game.js", "game.json", "project.config.json"} <= names:
                raise ValueError("Douyin ZIP is missing entry files")
            record.update({"package": str(zip_path), "packageBytes": zip_path.stat().st_size,
                           "packageSha256": hashlib.sha256(zip_path.read_bytes()).hexdigest(),
                           "uncompressedBytes": sum(f.file_size for f in z.infolist()),
                           "fileCount": len(z.infolist()), "pngCount": sum(n.endswith('.png') for n in names)})
        record["status"] = "LOCAL_BUILD_PASS_NOT_HOST_VALIDATED"
    except Exception as error:
        record["status"] = "FAIL"
        record["error"] = str(error)
        raise
    finally:
        after = manifest(project)
        record["originalSourceChanges"] = sorted(k for k in before.keys() | after.keys() if before.get(k) != after.get(k))
        record["finishedAt"] = datetime.datetime.now().astimezone().isoformat()
        if record["originalSourceChanges"]:
            record["status"] = "SOURCE_CHANGED_DURING_BUILD"
        save(evidence / "result.json", record)
        print(json.dumps(record, ensure_ascii=False, indent=2))
    if record["status"] != "LOCAL_BUILD_PASS_NOT_HOST_VALIDATED":
        raise RuntimeError(record["status"])


if __name__ == "__main__":
    main()
