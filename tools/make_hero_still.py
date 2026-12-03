"""Draws public/img/hero-still.webp, the picture of the 3D hero shown before three.js is ready (1920 x 1000).

    python -I tools/make_hero_still.py            (needs Pillow and Microsoft Edge)
    python -I tools/make_hero_still.py --check    renders the far ends of the hero's motion at several screen shapes
                                                  and fails if a device reaches the edge of the picture

Serves the repository on a local port, opens tools/hero-still.html in headless Edge, which draws one frame of
public/hero3d.js, and saves it. Run it again after changing the hero scene or its screenshots, and run --check after
changing how the scene moves or is framed.
"""
import base64
import functools
import http.server
import io
import itertools
import os
import re
import subprocess
import sys
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
EDGE = next(p for p in (
    Path(os.environ.get("ProgramFiles(x86)", "")) / "Microsoft/Edge/Application/msedge.exe",
    Path(os.environ.get("ProgramFiles", "")) / "Microsoft/Edge/Application/msedge.exe",
) if p.exists())

# The far ends of hero3d.js's motion: keep in step with MAX_YAW, MAX_PITCH and MAX_SPREAD there.
YAW, PITCH, SPREAD = 0.11, 0.03, 0.8
# The stage's shapes (styles.css): 1920:1000 on wide screens, 3:2 below 900 px, at a few sizes.
SHAPES = [(1920, 1000), (1100, 573), (899, 599), (390, 260)]


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".webp": "image/webp"}

    def log_message(self, *args):
        pass


def render(base: str, query: str, tries: int = 3) -> Image.Image:
    for _ in range(tries):
        im = render_once(base, query)
        if im:
            return im
    raise SystemExit(f"No picture came back for ?{query}")


def render_once(base: str, query: str):
    """One headless Edge run; None if it gave no picture (WebGL sometimes fails to start when Edge is busy)."""
    with tempfile.TemporaryDirectory() as profile:
        dom = subprocess.run(
            [str(EDGE), "--headless=new", f"--user-data-dir={profile}", "--enable-unsafe-swiftshader",
             "--virtual-time-budget=20000", "--dump-dom", f"{base}/tools/hero-still.html?{query}"],
            capture_output=True, text=True, timeout=120).stdout
    m = re.search(r"data:image/png;base64,([A-Za-z0-9+/=]+)", dom)
    return Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert("RGBA") if m else None


def touches_edge(im: Image.Image) -> list[str]:
    """Which sides have a solid pixel (a device, not the faint shadow) within 1% of the edge."""
    alpha = im.getchannel("A")
    w, h = im.size
    mx, my = max(2, w // 100), max(2, h // 100)
    solid = lambda box: alpha.crop(box).getextrema()[1] > 200
    sides = {"left": (0, 0, mx, h), "right": (w - mx, 0, w, h), "top": (0, 0, w, my), "bottom": (0, h - my, w, h)}
    return [name for name, box in sides.items() if solid(box)]


def main() -> None:
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        if "--check" not in sys.argv:
            im = render(base, "")
            out = ROOT / "public/img/hero-still.webp"
            im.save(out, "WEBP", quality=86, method=6)
            print(out, im.size, out.stat().st_size // 1024, "KB")
            return

        poses = [dict(yaw=y, pitch=p, spread=s) for y, p, s in itertools.product((-YAW, YAW), (-PITCH, PITCH), (0, SPREAD))]
        # Moments in the opening, when the scene is turned away and still rising.
        poses += [dict(yaw=0, pitch=0, spread=0, t=t) for t in (0, 0.25, 0.5, 0.75)]
        jobs = [(w, h, p) for w, h in SHAPES for p in poses]

        def one(job):
            w, h, p = job
            query = "&".join(f"{k}={v}" for k, v in dict(w=w, h=h, **p).items())
            return query, touches_edge(render(base, query))

        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(one, jobs))
        bad = [(q, sides) for q, sides in results if sides]
        for q, sides in bad:
            print("reaches the", " and ".join(sides), "edge:", q)
        print(f"{len(results) - len(bad)} of {len(results)} renders clear of the edges")
        sys.exit(1 if bad else 0)
    finally:
        server.shutdown()


if __name__ == "__main__":
    main()
