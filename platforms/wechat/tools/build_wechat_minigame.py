"""Build an isolated Cocos Creator 3.8.8 WeChat mini-game candidate."""
from pathlib import Path
import argparse, datetime, hashlib, json, os, re, shutil, subprocess, sys, zipfile

ROOT = Path(__file__).resolve().parents[3]
PLATFORM = Path(__file__).resolve().parents[1]
CREATOR = Path(r"C:\ProgramData\cocos\editors\Creator\3.8.8\CocosCreator.exe")
IGNORED = {"library", "temp", "build", "local", ".git", "evidence", "profiles", ".creator"}
APP_ID = "wx71e5cb7fdb6c766e"
sys.path.insert(0, str(ROOT / "common/tools"))
from stage_platform_runtime import stage_runtime


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def manifest(project):
    files = [p for folder in ("assets", "settings") for p in (project / folder).rglob("*") if p.is_file()]
    files += [project / "package.json", project / "tsconfig.json"]
    return {p.relative_to(project).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}


def run(name, command, cwd, evidence, record, env=None):
    save(evidence / f"{name}-command.json", {"command": command, "cwd": str(cwd)})
    with (evidence / f"{name}.log").open("w", encoding="utf-8") as log:
        code = subprocess.run(command, cwd=cwd, env=env, stdout=log, stderr=subprocess.STDOUT).returncode
    record[name + "ExitCode"] = code
    if code:
        raise RuntimeError(f"{name} failed with exit {code}; see {evidence / f'{name}.log'}")
    return (evidence / f"{name}.log").read_text(encoding="utf-8")


def configure_wechat_release_bundles(staged, evidence):
    catalog_path = staged / "assets/resources/art/p1/catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8-sig"))
    moved = []
    for variant in catalog.get("variants", []):
        if variant.get("bundle") != "classic": continue
        source = staged / Path(variant["png"])
        relative = Path(variant["png"]).relative_to("assets/classic")
        target = staged / "assets/common" / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)
        meta = Path(str(source) + ".meta")
        if meta.is_file(): shutil.copy2(meta, Path(str(target) + ".meta"))
        source.unlink()
        if meta.is_file(): meta.unlink()
        variant["png"] = (Path("assets/common") / relative).as_posix()
        variant["bundle"] = "common"
        moved.append({"assetId": variant["asset_id"], "source": source.relative_to(staged).as_posix(), "destination": target.relative_to(staged).as_posix(), "bytes": target.stat().st_size})
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    builder_path = staged / "settings/v2/packages/builder.json"
    builder = json.loads(builder_path.read_text(encoding="utf-8-sig"))
    config = builder.get("bundleConfig", {}).get("custom", {}).get("p1c-classic", {}).get("configs", {}).get("miniGame")
    if not isinstance(config, dict): raise ValueError("P1-C classic mini-game bundle config missing")
    config["configMode"] = "overwrite"
    config.setdefault("overwriteSettings", {})["wechatgame"] = {"isRemote": False, "compressionType": "subpackage"}
    builder_path.write_text(json.dumps(builder, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    save(evidence / "wechat-bundle-staging.json", {"classicAudioSubpackage": "classic", "movedArtToMainBundle": moved,
         "reason": "Keep startup/gameplay imagery in the main package; only optional classic audio is loaded from the local WeChat subpackage."})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build-id", required=True)
    parser.add_argument("--version", default="0.0.1")
    parser.add_argument("--app-id", default=APP_ID)
    args = parser.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", args.build_id): parser.error("build-id must be an ASCII directory name")
    if not re.fullmatch(r"\d+\.\d+\.\d+", args.version): parser.error("version must have three numeric components")
    if args.app_id != APP_ID: parser.error(f"this candidate is bound to the configured WeChat AppID {APP_ID}")
    project, artifacts = ROOT / "common/game", ROOT / "build-artifacts"
    staged = artifacts / "cocos-p1b-build-source" / args.build_id
    output = artifacts / "cocos-wechat-minigame-build" / args.build_id
    package_root = output / "wechatgame"
    evidence = ROOT / "evidence/Wechat" / args.build_id
    for path in (staged, output, evidence):
        if path.exists(): raise FileExistsError(f"Preserve existing candidate and use a new build-id: {path}")
    if not CREATOR.is_file(): raise FileNotFoundError(CREATOR)
    evidence.mkdir(parents=True); output.mkdir(parents=True)
    before = manifest(project)
    record = {"buildId": args.build_id, "platform": "wechat", "status": "STARTED", "startedAt": datetime.datetime.now().astimezone().isoformat(),
              "originalProject": str(project), "stagedProject": str(staged), "output": str(package_root), "appId": args.app_id,
              "version": args.version, "creator": str(CREATOR), "buildTarget": "wechatgame", "sourceManifestCount": len(before),
              "sourceManifestSha256": hashlib.sha256(json.dumps(before, sort_keys=True).encode()).hexdigest()}
    save(evidence / "source-manifest.json", before)
    try:
        shutil.copytree(project, staged, ignore=shutil.ignore_patterns(*IGNORED))
        if manifest(staged) != before: raise ValueError("isolated source differs from shared project manifest")
        stage_runtime(PLATFORM, staged / "assets/scripts/platform")
        runtime_id = staged / "assets/scripts/core/AppRuntime.ts"
        text, count = re.subn(r"static readonly buildId = '[^']+';", f"static readonly buildId = '{args.build_id}';", runtime_id.read_text(encoding="utf-8"))
        if count != 1: raise ValueError("expected exactly one AppRuntime.buildId declaration")
        runtime_id.write_text(text, encoding="utf-8")
        # The WeChat first release contains no ad policy or ad runtime configuration.
        for name in ("rewarded-ad-policy.json", "spill-revive-policy.json"):
            for suffix in ("", ".meta"):
                (staged / "assets/resources/config" / f"{name}{suffix}").unlink(missing_ok=True)
        run("release-assets", [sys.executable, str(ROOT / "common/tools/prepare_p1c_release_assets.py"), "--project", str(staged), "--evidence-dir", str(evidence)], staged, evidence, record)
        configure_wechat_release_bundles(staged, evidence)
        run("release-code", ["node.exe", str(ROOT / "common/tools/strip_p1c_release_debug.cjs"), str(staged), str(evidence / "release-code-staging.json")], staged, evidence, record)
        run("open-data-regression", ["node.exe", str(PLATFORM / "tools/verify_wechat_open_data.cjs")], ROOT, evidence, record)
        run("rank-host-regression", ["node.exe", str(PLATFORM / "tools/verify_wechat_rank_host.cjs")], ROOT, evidence, record)
        tsc = staged / "node_modules/typescript/bin/tsc"
        run("typecheck", ["node.exe", str(tsc), "--project", str(staged / "tsconfig.json")], staged, evidence, record)
        utf_log = run("host-utf8-gate", ["node.exe", str(ROOT / "common/tools/verify_host_utf8.cjs"), "--project", str(staged)], staged, evidence, record)
        utf = json.loads([line for line in utf_log.splitlines() if line.strip()][-1])
        if utf.get("status") != "PASS": raise ValueError(f"host UTF-8 check did not pass: {utf}")
        record["hostUtf8Gate"] = utf
        boot = json.loads((staged / "assets/scenes/Boot.scene.meta").read_text(encoding="utf-8-sig"))["uuid"]
        config = {"platform": "wechatgame", "name": "奶茶挤挤", "buildPath": str(output), "outputName": "wechatgame",
                  "debug": False, "sourceMaps": False, "startScene": boot,
                  "scenes": [{"uuid": boot, "url": "db://assets/scenes/Boot.scene"}],
                  "packages": {"wechatgame": {"appid": args.app_id, "orientation": "portrait"}}}
        build_config = evidence / "creator-build-config.json"; save(build_config, config); save(evidence / "staged-source-manifest.json", manifest(staged))
        command = [str(CREATOR), "--user-data-dir=" + str(evidence / "creator-user-data"), "--project", str(staged), "--build", "configPath=" + str(build_config)]
        env = os.environ.copy(); env["MILKTEA_DISABLE_EDITOR_BRIDGE"] = "1"
        with (evidence / "creator.log").open("w", encoding="utf-8") as log:
            record["creatorExitCode"] = subprocess.run(command, cwd=staged, env=env, stdout=log, stderr=subprocess.STDOUT).returncode
        if record["creatorExitCode"] != 36: raise RuntimeError(f"Creator exit {record['creatorExitCode']}; expected installed 3.8.8 BUILD_SUCCESS=36")
        if not package_root.is_dir():
            candidates = [p for p in output.iterdir() if p.is_dir() and (p / "game.js").is_file()]
            if len(candidates) != 1: raise ValueError(f"cannot locate wechatgame output in {output}")
            package_root = candidates[0]
        for name in ("game.js", "game.json", "project.config.json"):
            if not (package_root / name).is_file(): raise ValueError(f"WeChat package missing {name}")
        game_json_path = package_root / "game.json"; game_json = json.loads(game_json_path.read_text(encoding="utf-8")); game_json["openDataContext"] = "openDataContext"
        save(game_json_path, game_json)
        shutil.copytree(PLATFORM / "open-data", package_root / "openDataContext")
        shutil.copyfile(PLATFORM / "materials/wechat-share-card.jpg", package_root / "share-card.jpg")
        project_config_path = package_root / "project.config.json"; project_config = json.loads(project_config_path.read_text(encoding="utf-8-sig"))
        if project_config.get("appid") != APP_ID: raise ValueError(f"project.config.json appid mismatch: {project_config.get('appid')!r}")
        if project_config.get("compileType") != "game": raise ValueError(f"expected WeChat mini-game compileType 'game', got {project_config.get('compileType')!r}")
        record.update({"projectConfigAppId": project_config.get("appid"), "compileType": project_config.get("compileType"), "gameJson": game_json,
                       "openDataContextEntry": str(package_root / "openDataContext/index.js"), "shareCard": str(package_root / "share-card.jpg")})
        if not (package_root / "openDataContext/index.js").is_file(): raise ValueError("openDataContext/index.js missing")
        active = (staged / "assets/scripts/platform/shared/ActivePlatforms.ts").read_text(encoding="utf-8")
        if "../wechat/index" not in active or "../douyin/" in active or "../taptap/" in active: raise ValueError("staged platform isolation check failed")
        forbidden_segments = ("/douyin/", "/taptap/")
        leaks = [p.relative_to(package_root).as_posix() for p in package_root.rglob("*") if p.is_file() and any(seg in "/" + p.relative_to(package_root).as_posix() for seg in forbidden_segments)]
        if leaks: raise ValueError(f"other platform files leaked into package: {leaks[:10]}")
        zip_path = output / "wechat-minigame.zip"
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as archive:
            for path in sorted(package_root.rglob("*")):
                if path.is_file(): archive.write(path, path.relative_to(package_root).as_posix())
        with zipfile.ZipFile(zip_path) as archive:
            if archive.testzip() is not None: raise ValueError("candidate ZIP integrity failure")
            entries = archive.infolist()
            if not {"game.js", "game.json", "project.config.json", "openDataContext/index.js", "share-card.jpg"} <= set(archive.namelist()): raise ValueError("candidate ZIP missing WeChat entry/resources")
        all_files = [p for p in package_root.rglob("*") if p.is_file()]
        total = sum(p.stat().st_size for p in all_files)
        subpackages = game_json.get("subPackages", game_json.get("subpackages", []))
        roots = [item.get("root", "") for item in subpackages if isinstance(item, dict)]
        if not roots: raise ValueError("game.json does not declare the expected WeChat asset subpackage")
        def in_subpackage(path):
            rel = path.relative_to(package_root).as_posix()
            return any(rel == root.rstrip("/") or rel.startswith(root.rstrip("/") + "/") for root in roots)
        main_bytes = sum(p.stat().st_size for p in all_files if not in_subpackage(p))
        if main_bytes > 4 * 1024 * 1024: raise ValueError(f"WeChat main package exceeds 4 MiB: {main_bytes} bytes")
        if total > 20 * 1024 * 1024: raise ValueError(f"WeChat candidate exceeds conservative 20 MiB total budget: {total} bytes")
        record.update({"package": str(zip_path), "packageBytes": zip_path.stat().st_size, "packageSha256": hashlib.sha256(zip_path.read_bytes()).hexdigest(),
                       "uncompressedBytes": total, "mainPackageBytes": main_bytes, "subpackages": subpackages, "fileCount": len(entries), "packageRoot": str(package_root),
                       "status": "LOCAL_BUILD_PASS_HOST_PENDING"})
        save(evidence / "package-manifest.json", {p.relative_to(package_root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in package_root.rglob("*") if p.is_file()})
        platform_files = [p for folder in ("runtime", "open-data", "config", "materials", "tools") for p in (PLATFORM / folder).rglob("*") if p.is_file()]
        save(evidence / "platform-source-manifest.json", {p.relative_to(PLATFORM).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in platform_files})
        save(evidence / "result.json", record)
    except Exception as error:
        record.update({"status": "FAIL", "error": str(error)})
        save(evidence / "result.json", record)
        raise
    finally:
        after = manifest(project)
        record["originalSourceChanges"] = sorted(k for k in before.keys() | after.keys() if before.get(k) != after.get(k))
        record["finishedAt"] = datetime.datetime.now().astimezone().isoformat()
        if record["originalSourceChanges"]: record["status"] = "SOURCE_CHANGED_DURING_BUILD"
        save(evidence / "result.json", record)
    print(json.dumps(record, ensure_ascii=False, indent=2))


if __name__ == "__main__": main()
