# Vilhelm Parfumerie, Mango Skin: wide pebble of wave-cut glass, saffron label and a tall saffron cap on a silver collar.
# Run: blender -b --factory-startup --python models/vilhelm_mango.py -- assets/models/vilhelm-mango.glb
import os, sys; sys.path.insert(0, os.path.dirname(__file__))
from _lib import *

out = start()
PX = 0.112 / 226  # metres per pixel of the 260x400 photo (body width = 226 px)
def px(v): return v * PX

W, D, H = px(226), px(110), px(110)
body = block("body", W, D, H, 0, [("vertical", px(36), 8), ("top", px(18), 4), ("bottom", px(14), 4)], "wave-glass")
wrap_uv(body, 0, H)
block("collar", px(60), px(50), px(8), H, [("vertical", px(14), 4)], "silver")
block("cap", px(82), px(72), px(104), H + px(8), [("vertical", px(10), 4), ("top", px(5), 2), ("bottom", px(2), 1)], "saffron")
label_quad("label", px(145), px(54), px(62), -D / 2 - 0.0002, "label")
export(out)
