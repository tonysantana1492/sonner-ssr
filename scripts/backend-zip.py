"""Build a deterministic, allowlisted download without local vendor files or secrets."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = root / "examples/backends"
files = {name: source / name for name in [
    "README.md", "public/index.html", "notice.json", "python/server.py",
    "go/main.go", "php/router.php", "php/report.php", "laravel/routes.php",
    "laravel/index.php", "laravel/composer.json", "laravel/composer.lock",
    "laravel/bootstrap/cache/.gitignore",
]}
files["public/web.js"] = root / "dist/web.js"
files["LICENSE"] = root / "LICENSE"
target = root / "build/backends.zip"
target.parent.mkdir(exist_ok=True)
with ZipFile(target, "w") as archive:
    for name, path in files.items():
        archive.writestr(ZipInfo(name), path.read_bytes(), compress_type=ZIP_DEFLATED)
print(target)
