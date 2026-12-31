"""Package a completed Runner gallery with npm run build:v2 for static Pages."""
import gzip
import hashlib
import json
import shutil
import sys
from pathlib import Path

def package(gallery: Path, destination: Path):
    build = Path(__file__).resolve().parents[1] / "dist/v2-preview"
    index = gallery / "status.json"
    if not json.loads(index.read_bytes())["module_status"] or not (gallery / "output").is_dir():
        raise ValueError("No gallery")
    shutil.copytree(build, destination)
    shutil.copyfile(index, destination / "status.json")
    (destination / ".nojekyll").touch()
    (destination / "index.html").write_text(
        '<!doctype html><meta charset="utf-8"><title>AnchorSCAD Browser</title>'
        '<script>location.replace("./v2/"+location.search+location.hash)</script>'
        '<a href="./v2/">Open AnchorSCAD Browser</a>', encoding="utf-8")
    packed = destination / "packed"
    packed.mkdir()
    manifest = {}
    for source in sorted((gallery / "output").rglob("*")):
        if source.is_symlink():
            raise ValueError(source)
        if not source.is_file():
            continue
        name = source.relative_to(gallery)
        if source.suffix.lower() in {".glb", ".stl", ".scad"}:
            data = source.read_bytes()
            digest = hashlib.sha256(data).hexdigest()
            target = packed / (digest + ".bin")
            if not target.exists():
                target.write_bytes(gzip.compress(data, compresslevel=6, mtime=0))
            if gzip.decompress(target.read_bytes()) != data:
                raise ValueError(name)
            manifest[name.as_posix()] = digest
        else:
            target = destination / name
            target.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(source, target)
    entry = destination / "v2/index.html"
    payload = json.dumps(manifest, separators=(",", ":")).replace("<", r"\u003c")
    tag = f'<script id="packed-gallery" type="application/json">{payload}</script>'
    html = entry.read_text(encoding="utf-8")
    if html.count("</head>") != 1:
        raise ValueError("Missing V2 head")
    entry.write_text(html.replace("</head>", tag + "</head>"), encoding="utf-8")
    size = sum(p.stat().st_size for p in destination.rglob("*") if p.is_file())
    print(f"{len(manifest)} packed files, {size:,} bytes total")
    if size >= 1_000_000_000:
        raise ValueError("Gallery exceeds Pages budget")

if __name__ == "__main__":
    package(Path(sys.argv[1]), Path(sys.argv[2]))
