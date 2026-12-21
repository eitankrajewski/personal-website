# Byredo, Bal d'Afrique: squat round glass with a thick base, wrapped paper label and the black dome cap.
# Run: blender -b --factory-startup --python models/byredo_bal.py -- assets/models/byredo-bal.glb
import os, sys, math; sys.path.insert(0, os.path.dirname(__file__))
from _lib import *

out = start()
PX = 0.064 / 116  # metres per pixel of the 286x400 photo (body width = 116 px)
def px(v): return v * PX
P = lambda pts: [(px(r), px(z)) for r, z in pts]

lathe("body", P([(0, 0), (50, 0), (55, 1.2), (57.4, 4), (58, 8), (58, 118), (57.3, 124), (55, 128), (50, 130), (20, 130), (19, 137), (0, 137)]), "clear-glass", segs=72)
dome = [(36 * math.cos(t), 168 + 34 * math.sin(t)) for t in [math.radians(a) for a in range(0, 90, 10)]]
lathe("cap", P([(0, 137), (35, 137), (36, 139)] + dome + [(0, 202)]), "black-cap", segs=72, sharp=50)
lathe("label", P([(58.3, 5), (58.3, 107)]), "paper", segs=32, arc=(-1.1, 1.1))
export(out)
