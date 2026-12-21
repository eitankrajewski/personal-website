# Dries Van Noten, Soie Malaquais: oxblood glass over a blue-and-white porcelain sleeve, engraved silver collar and cap.
# Run: blender -b --factory-startup --python models/dvn_soie.py -- assets/models/dvn-soie.glb
import os, sys; sys.path.insert(0, os.path.dirname(__file__))
from _lib import *

out = start()
PX = 0.148 / 315  # metres per pixel of the 319x400 photo (cap top to base = 315 px)
def px(v): return v * PX

W, D = px(124), px(84)
sleeve = block("porcelain", W, D, px(115), 0, [("vertical", px(10), 3), ("bottom", px(8), 3)], "porcelain")
box_uv(sleeve, 0, px(115), W, D)
block("glass", W, D, px(120), px(115), [("vertical", px(10), 3), ("top", px(16), 5)], "red-glass")
collar = block("collar", px(86), px(70), px(48), px(235), [("vertical", px(16), 4), ("top", px(3), 2), ("bottom", px(3), 2)], "silver-engraved")
wrap_uv(collar, px(235), px(48))
block("neck", px(30), px(26), px(8), px(282), [("vertical", px(6), 3)], "silver")
block("cap", px(44), px(38), px(26), px(289), [("vertical", px(6), 3), ("top", px(4), 2)], "silver-cap")
export(out)
