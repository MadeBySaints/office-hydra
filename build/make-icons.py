"""Builds the OfficeHydra app icons from the logo.

assets/icons/officehydra.png is the master: a 1024 px square with a transparent
background. This writes assets/icons/office.png (512 px, read by Linux packages)
and assets/icons/office.ico (16 to 256 px, embedded by Windows).

Needs Pillow. Run from the project root:  py build/make-icons.py
"""

import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ICONS = os.path.join(os.path.dirname(HERE), "assets", "icons")
SIZES = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]

master = Image.open(os.path.join(ICONS, "officehydra.png")).convert("RGBA")
master.resize((512, 512), Image.LANCZOS).save(os.path.join(ICONS, "office.png"), optimize=True)
master.save(os.path.join(ICONS, "office.ico"), format="ICO", sizes=SIZES)
print("Wrote office.png and office.ico")
