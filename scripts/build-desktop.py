#!/usr/bin/env python3
"""Copia el sitio estático al directorio que Tauri empaqueta como frontend."""

from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "desktop-dist"

EXCLUDED = {
    ".git",
    ".github",
    ".vercel",
    "src-tauri",
    "desktop-dist",
    "node_modules",
    "__pycache__",
    "cloudflare-worker",
}

if DEST.exists():
    shutil.rmtree(DEST)

DEST.mkdir(parents=True, exist_ok=True)

for item in ROOT.iterdir():
    if item.name in EXCLUDED or item.name.startswith("."):
        continue
    target = DEST / item.name
    if item.is_dir():
        shutil.copytree(item, target, ignore=shutil.ignore_patterns(
            ".DS_Store", "Thumbs.db", "__pycache__", "node_modules"
        ))
    elif item.is_file():
        shutil.copy2(item, target)

print(f"Sitio preparado para TECNOVARA Desktop: {DEST}")
