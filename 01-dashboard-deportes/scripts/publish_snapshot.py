"""Stage only web source, static assets and one server-side sports snapshot."""

import json
import shutil
import subprocess
import tempfile
import time
from http.client import HTTPException
from pathlib import Path
from urllib.request import urlopen

from export_demo import ROOT, export
from PIL import Image, ImageOps

PHOTO_SIDE = 2560
SITE = "https://marcador-xi.vercel.app"
MAIN_PAGES = ("/", "/pd/2026", "/pd/2026/partidos", "/pd/2026/jugadores", "/pd/2026/estadisticas", "/pd/2026/modelos", "/nba/2026")


def copy_photo(source: Path, dest: Path):
    """Send a lighter photo; the original stays in the project."""
    with Image.open(source) as original:
        photo = ImageOps.exif_transpose(original)
        photo.thumbnail((PHOTO_SIDE, PHOTO_SIDE))
        photo.save(dest, original.format, quality=82, optimize=True, progressive=True, icc_profile=original.info.get("icc_profile"))
    if dest.stat().st_size >= source.stat().st_size:
        shutil.copyfile(source, dest)


def stage(folder: Path):
    web = ROOT / "web"
    link = web / ".vercel/project.json"
    if json.loads(link.read_text(encoding="utf-8")).get("projectName") != "marcador":
        raise ValueError("Revisa la vinculación local de Vercel.")
    (folder / ".vercel").mkdir()
    shutil.copyfile(link, folder / ".vercel/project.json")
    target = folder / ROOT.name / "web"
    files = (
        subprocess.check_output(
            [
                "git",
                "ls-files",
                "-z",
                "--cached",
                "--others",
                "--exclude-standard",
                "public",
                "src",
                "tests/helpers",
                "scripts",
                "package.json",
                "package-lock.json",
                "next.config.ts",
                "tsconfig.json",
                "vercel.json",
            ],
            cwd=web,
        )
        .decode("utf8")
        .split("\0")
    )
    for item in [*filter(None, files), "demo-data/snapshot.tar.gz", "demo-data/season-history.json"]:
        source = web / item
        if not source.exists():
            continue
        if source.is_symlink() or source.name.startswith(".env"):
            raise ValueError("Archivo privado o enlace inesperado")
        dest = target / item
        dest.parent.mkdir(parents=True, exist_ok=True)
        (copy_photo if item.startswith("public/photos/") else shutil.copyfile)(source, dest)
    if not (target / "demo-data/snapshot.tar.gz").is_file():
        raise ValueError("Falta la copia de datos")


def open_main_pages():
    """A new version starts with an empty CDN: the first visits prepare the pages, so they are made here."""
    for path in MAIN_PAGES:
        start = time.monotonic()
        try:
            with urlopen(SITE + path, timeout=60) as page:
                failed = b'digest\\"' in page.read()
            result = "tiene un error" if failed else "lista"
        except (OSError, HTTPException) as error:
            result = f"no se pudo abrir ({error})"
        print(f"{path}: {result}, {time.monotonic() - start:.1f} s")


def publish():
    cli = shutil.which("vercel.cmd") or shutil.which("vercel")
    if not cli:
        raise RuntimeError("Instala Vercel CLI e inicia sesión.")
    export()
    # Vercel may briefly keep a handle to the empty staging directory on Windows.
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        folder = Path(tmp)
        stage(folder)

        def run(*args):
            return subprocess.check_output([cli, *args], cwd=folder, encoding="utf8")

        result = run(
            "deploy",
            "--prod",
            "--skip-domain",
            "--yes",
            "--env",
            "MARCADOR_SNAPSHOT=1",
            "--build-env",
            "MARCADOR_SNAPSHOT=1",
            "--json",
        )
        url = json.loads(result)["deployment"]["url"]
        if not url.startswith("https://marcador-") or not url.endswith(".vercel.app"):
            raise ValueError("Destino de publicación inesperado")
        health = run("curl", "/api/health", "--deployment", url, "--", "-fsS")
        if json.loads(health).get("status") != "ok":
            raise RuntimeError(
                "La copia no responde. Se conserva la publicación anterior."
            )
        for path, marker in [
            ("/pd/2026", "Barcelona"),
            ("/nba/2026", "Lakers"),
            ("/estado", "Copia de lectura"),
        ]:
            body = run("curl", path, "--deployment", url, "--", "-fsS")
            if marker not in body or 'digest\\"' in body:
                raise RuntimeError(
                    f"No se pudo validar {path}. Se conserva la demo anterior."
                )
        subprocess.run([cli, "promote", url, "--yes"], cwd=folder, check=True)
    open_main_pages()


if __name__ == "__main__":
    publish()
