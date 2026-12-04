"""Convert bundled browser fonts to WOFF2; requires fonttools and brotli, never changes PDF fonts."""

from pathlib import Path
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]


def convert(source, target):
    """Preserve all glyphs, variable axes and original timestamps while changing only the web font container."""
    font = TTFont(ROOT / source, recalcTimestamp=False)
    font.flavor = "woff2"
    font.save(ROOT / target)
    restored = TTFont(ROOT / target)
    assert font.getBestCmap() == restored.getBestCmap()
    assert font.getGlyphOrder() == restored.getGlyphOrder()
    assert font["hmtx"].metrics == restored["hmtx"].metrics
    assert font["fvar"].compile(font) == restored["fvar"].compile(restored)
    print(f"{target}: {(ROOT / target).stat().st_size:,} bytes; glyphs and axes verified")


if __name__ == "__main__":
    convert("web/public/fonts/DMSans.ttf", "web/public/fonts/DMSans-v1.woff2")
    convert("assets/NotoSansDevanagari.ttf", "web/public/fonts/NotoSansDevanagari-v1.woff2")
