import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parents[1] / "scripts"))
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
