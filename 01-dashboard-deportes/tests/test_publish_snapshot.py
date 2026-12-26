import io
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parents[1] / "scripts"))
import publish_snapshot
from publish_snapshot import copy_photo


def test_big_photos_travel_smaller_and_the_original_stays(tmp_path):
    source, dest = tmp_path / "original.jpg", tmp_path / "copia.jpg"
    Image.effect_noise((4000, 2000), 60).convert("RGB").save(source, quality=95)
    before = source.read_bytes()
    copy_photo(source, dest)
    with Image.open(dest) as copy:
        assert copy.format == "JPEG"
        assert copy.size == (2560, 1280)
    assert dest.stat().st_size < len(before)
    assert source.read_bytes() == before


def test_a_photo_that_would_not_shrink_is_copied_as_it_is(tmp_path):
    source, dest = tmp_path / "original.jpg", tmp_path / "copia.jpg"
    Image.effect_noise((800, 400), 60).convert("RGB").save(source, quality=20)
    copy_photo(source, dest)
    assert dest.read_bytes() == source.read_bytes()


def test_opens_the_main_pages_once_and_goes_on_when_one_fails(monkeypatch, capsys):
    opened = []

    def urlopen(url, timeout):
        opened.append(url)
        if url.endswith("/partidos"):
            raise TimeoutError("tarda demasiado")
        return io.BytesIO(b'{\\"digest\\":\\"1\\"}' if url.endswith("/jugadores") else b"<html></html>")

    monkeypatch.setattr(publish_snapshot, "urlopen", urlopen)
    publish_snapshot.open_main_pages()

    site = "https://marcador-xi.vercel.app"
    assert opened == [site + path for path in ("/", "/pd/2026", "/pd/2026/partidos", "/pd/2026/jugadores", "/pd/2026/estadisticas", "/pd/2026/modelos", "/nba/2026")]
    lines = capsys.readouterr().out.splitlines()
    assert len(lines) == len(opened)
    assert "no se pudo abrir (tarda demasiado)" in lines[2]
    assert "tiene un error" in lines[3]
    assert not any("error" in line or "no se pudo" in line for line in [*lines[:2], *lines[4:]])
