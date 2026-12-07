#!/usr/bin/env python3
"""Ultra-Texturen (2K) ins Datenpaket: build_pak_ultra.py <rohdaten_stufe4> <pak>
Legt pak/tex2k/<name>_d.jpg und _n.jpg (2048) an und ergänzt fehlende 1K-Sätze in pak/tex."""
import os, sys, json
from PIL import Image
RAW, OUT = sys.argv[1:3]; os.makedirs(f"{OUT}/tex2k", exist_ok=True)
man = json.load(open(f"{OUT}/manifest.json")); man.setdefault("tex2k", {})
names = sorted({f.rsplit("_", 1)[0] for f in os.listdir(f"{RAW}/tex2k")})
def sv(im, p, size, q): im = im.convert("RGB"); im = im.resize((size, size), Image.LANCZOS) if im.size[0] != size else im; im.save(p, quality=q, optimize=True)
for n in names:
    src = lambda k: f"{RAW}/tex2k/{n}_{k}.jpg"
    if not os.path.exists(src("diff")): continue
    d = Image.open(src("diff")); nn = Image.open(src("nor")) if os.path.exists(src("nor")) else None
    sv(d, f"{OUT}/tex2k/{n}_d.jpg", 2048, 80)
    if nn: sv(nn, f"{OUT}/tex2k/{n}_n.jpg", 2048, 82)
    man["tex2k"][n] = 1
    if n not in man["tex"]:   # 1K-Satz für Standard-Qualität
        sv(d, f"{OUT}/tex/{n}_d.jpg", 1024, 82)
        if nn: sv(nn, f"{OUT}/tex/{n}_n.jpg", 1024, 86)
        if os.path.exists(src("arm")): sv(Image.open(src("arm")), f"{OUT}/tex/{n}_a.jpg", 1024, 80)
        elif os.path.exists(src("rough")):
            r = Image.open(src("rough")).convert("L"); ao = Image.open(src("ao")).convert("L") if os.path.exists(src("ao")) else Image.new("L", r.size, 255)
            sv(Image.merge("RGB", (ao.resize(r.size), r, Image.new("L", r.size, 0))), f"{OUT}/tex/{n}_a.jpg", 1024, 80)
        man["tex"][n] = 1
    print("ok", n)
json.dump(man, open(f"{OUT}/manifest.json", "w"), indent=1)
