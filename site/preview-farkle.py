"""Load a simulator from the course site into a Jupyter notebook output."""

from html import escape
from pathlib import Path

from IPython.display import IFrame, display


def show_farkle(part):
    assets = Path(__file__).resolve().parent
    title, height = {
        "rate": ("Explore the one-die Farkle rate", 620),
        "dice": ("Roll and score six dice", 455),
    }[part]
    styles = (assets / "style.css").read_text(encoding="utf-8")
    widget = (assets / f"farkle-{part}.html").read_text(encoding="utf-8")
    script = (assets / "farkle.js").read_text(encoding="utf-8")
    preview = f"""<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="form-action 'none'">
<style>{styles}</style>
<body><main style="padding: 0 .75rem 1rem">{widget}</main>
<script>{script}</script></body></html>"""
    display(IFrame(
        "about:blank", width="100%", height=height,
        extras=[
            f'title="{title}"', 'sandbox="allow-scripts allow-forms"',
            f'srcdoc="{escape(preview, quote=True)}"',
        ],
    ))
