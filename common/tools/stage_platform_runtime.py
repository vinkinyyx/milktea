"""Mount platform-owned Cocos assets into an isolated build or regression copy."""
from pathlib import Path
import argparse
import json
import shutil

ROOT = Path(__file__).resolve().parents[2]
PLATFORM_NAMES = ("taptap", "douyin", "wechat")


def stage_runtime(platform_dir: Path, platform_scripts: Path):
    """Install a single platform into a release copy."""
    _stage((platform_dir,), platform_scripts)


def _stage(platform_dirs: tuple[Path, ...], platform_scripts: Path):
    if platform_scripts.resolve().is_relative_to(ROOT / "common/game"):
        raise ValueError("Platform runtime must be staged outside the shared Cocos project")
    entry = platform_scripts / "shared/ActivePlatforms.ts"
    if not entry.is_file():
        raise FileNotFoundError(entry)
    if any((platform_scripts / name).exists() for name in PLATFORM_NAMES):
        raise FileExistsError(f"Platform runtime already present in {platform_scripts}")

    imports = []
    adapters = []
    for platform_dir in platform_dirs:
        name = platform_dir.name
        if name not in PLATFORM_NAMES:
            raise ValueError(f"Unknown platform: {name}")
        runtime = platform_dir / "runtime"
        if not (runtime / "index.ts").is_file():
            raise FileNotFoundError(runtime / "index.ts")
        shutil.copytree(runtime, platform_scripts / name)
        shutil.copyfile(platform_dir / "runtime.meta", platform_scripts / f"{name}.meta")
        config_path = platform_dir / "config/runtime.json"
        args = ""
        if config_path.is_file():
            config = json.loads(config_path.read_text(encoding="utf-8"))
            if not isinstance(config, dict):
                raise ValueError(f"Expected a runtime configuration object: {config_path}")
            args = json.dumps(config, ensure_ascii=True)
        imports.append(f"import {{ createPlatform as {name} }} from '../{name}/index';")
        adapters.append(f"  {name}({args}),")

    entry.write_text("\n".join([
        "// Generated for this isolated Cocos project.",
        "import type { PlatformAdapter } from './PlatformAdapter';",
        *imports,
        "",
        "export const activePlatforms: readonly PlatformAdapter[] = [",
        *adapters,
        "];",
        "",
    ]), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--regression-scripts", type=Path, required=True)
    args = parser.parse_args()
    shutil.copytree(ROOT / "common/game/assets/scripts", args.regression_scripts)
    # The regression suite exercises all adapters in one Node process. Release builders use stage_runtime.
    _stage(tuple(ROOT / "platforms" / name for name in PLATFORM_NAMES),
           args.regression_scripts / "platform")


if __name__ == "__main__":
    main()
