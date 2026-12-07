#!/usr/bin/env python3
"""Baut das Grafik-Datenpaket fuer Waldbaron aus den CC0-Rohdaten (Poly Haven, three.js, Khronos).
Aufruf: build_pak.py <rohdaten_stufe2> <alpha_stufe3> <figuren_stufe1> <ziel_pak>"""
import json, os, sys, struct, io, re, random, colorsys, shutil
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance
from scipy import ndimage

RAW, ALPHA, ST1, OUT = sys.argv[1:5]
os.makedirs(OUT, exist_ok=True)
for d in ("tex", "fol", "props", "char", "hdri"): os.makedirs(f"{OUT}/{d}", exist_ok=True)
manifest = {"tex": {}, "props": {}, "hdri": [], "fol": []}

def jpg(im, path, size, q=82):
    im = im.convert("RGB")
    if size and im.size[0] > size: im = im.resize((size, size), Image.LANCZOS)
    im.save(path, quality=q, optimize=True)

# ---------- 1) Oberflaechen-Texturen (Boden, Rinde, Holz, Metall) ----------
TEX = {  # name: Aufloesung
    "forest_ground_04": 2048, "forest_leaves_04": 2048, "leaves_forest_ground": 1024, "forest_leaves_02": 1024,
    "dry_decay_leaves": 1024, "snow_02": 1024, "mud_forest": 1024, "brown_mud_leaves_01": 1024, "mossy_rock": 1024,
    "dirt_floor": 1024, "gravel_road": 1024, "muddy_tracks": 1024, "bark_brown_02": 1024, "pine_bark": 1024,
    "knotted_pine_bark": 1024, "jolcham_oak_bark_01": 1024, "chinese_cedar_bark": 1024, "bark_platanus": 1024,
    "eucalyptus_bark": 1024, "bark_willow_02": 1024, "brown_planks_07": 1024, "old_planks_02": 1024, "rough_wood": 1024,
    "rusty_corrugated_iron": 1024, "corrugated_iron": 1024, "metal_plate": 512, "grey_roof_01": 1024, "roof_planks": 1024,
    "rustic_stone_wall": 1024, "gravel_floor": 1024, "leafy_grass": 1024, "winter_leaves": 1024, "forest_floor": 1024}
for n, res in TEX.items():
    src = f"{RAW}/tex/{n}_diff.jpg"
    if not os.path.exists(src): print("fehlt", n); continue
    jpg(Image.open(src), f"{OUT}/tex/{n}_d.jpg", res)
    if os.path.exists(f"{RAW}/tex/{n}_nor.jpg"): jpg(Image.open(f"{RAW}/tex/{n}_nor.jpg"), f"{OUT}/tex/{n}_n.jpg", res, 88)
    arm = f"{RAW}/tex/{n}_arm.jpg"
    if not os.path.exists(arm) and os.path.exists(f"{RAW}/tex/{n}_rough.jpg"):  # ARM aus AO + Rauheit bauen
        r = Image.open(f"{RAW}/tex/{n}_rough.jpg").convert("L")
        ao = Image.open(f"{RAW}/tex/{n}_ao.jpg").convert("L") if os.path.exists(f"{RAW}/tex/{n}_ao.jpg") else Image.new("L", r.size, 255)
        Image.merge("RGB", (ao.resize(r.size), r, Image.new("L", r.size, 0))).save("/tmp/arm.jpg"); arm = "/tmp/arm.jpg"
    if os.path.exists(arm): jpg(Image.open(arm), f"{OUT}/tex/{n}_a.jpg", min(res, 1024), 80)
    manifest["tex"][n] = 1

# ---------- 2) Laub-Atlanten aus echten Blatt-Scans ----------
T = f"{RAW}/trees/"
def sprites(diff, alpha, keep):
    d = Image.open(T + diff).convert("RGB"); a = Image.open(f"{ALPHA}/{alpha}").convert("L")
    an = np.array(a); lab, n = ndimage.label(ndimage.binary_dilation(an > 100, iterations=3)); out = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        m0 = (lab[sl] == i + 1) & (an[sl] > 100); cnt = m0.sum()
        if cnt < 1500: continue
        col = np.array(d)[sl][m0].mean(0)
        if keep is None and (col[1] <= col[0] or cnt / m0.size > .68): continue
        box = (sl[1].start, sl[0].start, sl[1].stop, sl[0].stop)
        m = Image.fromarray(((lab[sl] == i + 1) * 255).astype(np.uint8))
        al = Image.fromarray(np.minimum(an[sl], np.array(m))).filter(ImageFilter.GaussianBlur(.6))
        s = d.crop(box).convert("RGBA"); s.putalpha(al); out.append(s)
    return out
def comp_ids(diff, alpha, minpx=1500):
    an = np.array(Image.open(f"{ALPHA}/{alpha}").convert("L")); lab, n = ndimage.label(ndimage.binary_dilation(an > 100, iterations=3))
    return [i for i, sl in enumerate(ndimage.find_objects(lab)) if ((lab[sl] == i + 1) & (an[sl] > 100)).sum() >= minpx]
def tint(s, hsh, sat=1, val=1):
    r, g, b, a = s.split(); h = Image.merge("RGB", (r, g, b)).convert("HSV"); H, S, V = [np.array(c).astype(np.float32) for c in h.split()]
    H = (H + hsh * 255) % 255; S = np.clip(S * sat, 0, 255); V = np.clip(V * val, 0, 255)
    o = Image.merge("HSV", [Image.fromarray(c.astype(np.uint8)) for c in (H, S, V)]).convert("RGB").convert("RGBA"); o.putalpha(a); return o
def paste(canvas, s, x, y, ang, sc, dark=1.0):
    s = s.resize((max(2, int(s.width * sc)), max(2, int(s.height * sc))), Image.LANCZOS)
    if dark != 1: s = Image.merge("RGBA", [*ImageEnhance.Brightness(s.convert("RGB")).enhance(dark).split(), s.split()[3]])
    s = s.rotate(ang, resample=Image.BICUBIC, expand=True)
    canvas.alpha_composite(s, (int(x - s.width / 2), int(y - s.height / 2)))
def save_fol(c, name):
    c = c.resize((1024, 1024), Image.LANCZOS)
    # Farbe in transparente Raender ausbluten lassen (keine hellen Saeume)
    rgb = c.convert("RGB"); a = c.split()[3]; bl = rgb.filter(ImageFilter.GaussianBlur(8)); m = a.point(lambda v: 255 if v > 8 else 0)
    base = Image.composite(rgb, bl, m); base.putalpha(a)
    base.save(f"{OUT}/fol/{name}.webp", quality=88, method=6); manifest["fol"].append(name)

random.seed(4)
fir = sprites("fir_tree_01/textures/fir_tree_01_twig_diff_1k.jpg", "fir_tree_01__twig_alpha.jpg", None)
leaf = sprites("island_tree_02/textures/island_tree_02_leaves_diff_1k.jpg", "island_tree_02__leaves_alpha.jpg", None)
frond = sprites("jacaranda_tree/textures/jacaranda_tree_leaves_diff_1k.jpg", "jacaranda_tree__leaves_alpha.jpg", None)
print("Sprites", len(fir), len(leaf), len(frond))
# a) Nadelzweig: Ast von links (Stamm) nach rechts, Zweige beidseitig, zur Spitze kleiner
def needle_branch(snow=False):
    W = 2048; c = Image.new("RGBA", (W, W), (0, 0, 0, 0)); big = sorted(fir, key=lambda s: -s.width * s.height)
    from PIL import ImageDraw
    dr = ImageDraw.Draw(c); dr.line([(10, W // 2), (W - 120, W // 2)], fill=(70, 52, 34, 255), width=22)
    for layer in range(3):
        for k in range(26):
            t = k / 25; x = 60 + t * (W - 260); spread = (1 - t * .65) * W * .36
            for side in (-1, 1):
                s = random.choice(big[:5]); sc = (1.5 - t * .8) * random.uniform(.8, 1.15) * (1.15 - layer * .15)
                y = W / 2 + side * random.uniform(.15, .5) * spread
                ang = -side * random.uniform(35, 75) - 90 + random.uniform(-10, 10)
                paste(c, s, x + random.uniform(-30, 30), y, ang, sc, dark=.62 + layer * .2 + random.uniform(-.05, .05))
    paste(c, big[0], W - 150, W / 2, -90, 1.2)
    if snow:
        a = np.array(c); al = a[..., 3] > 40; up = np.zeros_like(al); up[:-6] = al[6:] & ~al[:-6] | (al[:-6] & ~al[6:])
        rnd = np.random.RandomState(3).rand(*al.shape) < .55; m = al & ndimage.binary_dilation(up, iterations=5) & rnd
        a[m, :3] = (a[m, :3] * .2 + np.array([235, 242, 250]) * .8).astype(np.uint8); c = Image.fromarray(a)
    return c
save_fol(needle_branch(), "needles")
save_fol(needle_branch(True), "needles_snow")
# b) Laubbuendel: runder, dichter Blatt-Klumpen
def leaf_clump(spr, n=420, sc=(.34, .52), hue=None, light=1.0):
    W = 2048; c = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    for i in range(n):
        r = (random.random() ** .7) * W * .4; a = random.uniform(0, 6.283); x = W / 2 + np.cos(a) * r; y = W / 2 + np.sin(a) * r * .9
        s = random.choice(spr)
        if hue: s = tint(s, *random.choice(hue))
        dark = (.55 + .45 * (i / n)) * light * random.uniform(.9, 1.1)
        paste(c, s, x, y, np.degrees(-a) - 90 + random.uniform(-40, 40), random.uniform(*sc), dark)
    return c
save_fol(leaf_clump(leaf), "leaves")
save_fol(leaf_clump(leaf, 700, (.2, .3), light=1.12), "leaves_small")
save_fol(leaf_clump(leaf, 420, (.34, .52), hue=[(-.08, 1.5, 1.15), (-.11, 1.6, 1.05), (-.05, 1.3, 1.2), (-.13, 1.4, .9), (0, 1, 1)]), "leaves_autumn")
# c) Wedel-Faecher fuer den Regenwald
def frond_fan():
    W = 2048; c = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    for i in range(9):
        s = random.choice(frond); ang = -60 + i * 15 + random.uniform(-6, 6)
        paste(c, s, W / 2 + random.uniform(-80, 80), W / 2 + random.uniform(-80, 80), ang, random.uniform(1.6, 2.0), .7 + i * .04)
    return c
save_fol(frond_fan(), "fronds")

# ---------- 3) Requisiten: glTF -> GLB (kleinere Texturen, Alpha eingebettet) ----------
PROPS = {"fern_02": 1024, "shrub_03": 512, "shrub_04": 1024, "rock_moss_set_01": 1024, "rock_moss_set_02": 1024, "dead_tree_trunk": 1024,
         "dry_branches_medium_01": 512, "tree_stump_01": 1024, "tree_stump_02": 1024, "wooden_axe_03": 512, "handsaw_wood": 512,
         "wooden_crate_01": 512, "wooden_barrels_01": 1024, "barrel_03": 512, "wooden_lantern_01": 512, "stone_fire_pit": 512,
         "wooden_picnic_table": 1024, "wooden_ladder": 512, "wooden_bucket_01": 512, "hand_truck": 512, "wine_barrel_01": 512, "street_lamp_02": 512}
ALPHAS = {"fern_02": "fern_02__Alpha.jpg", "shrub_03": "shrub_03__Alpha.jpg", "shrub_04": "shrub_04__Alpha.jpg"}
def pack_glb(gl, binb, imgs, path):
    # imgs: Liste (bytes, mime) passend zu gl["images"]
    blob = bytearray(binb); views = gl["bufferViews"]
    for i, (b, mime) in enumerate(imgs):
        while len(blob) % 4: blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(b)}); blob += b
        gl["images"][i] = {"bufferView": len(views) - 1, "mimeType": mime}
    while len(blob) % 4: blob.append(0)
    gl["buffers"] = [{"byteLength": len(blob)}]
    js = json.dumps(gl, separators=(",", ":")).encode()
    while len(js) % 4: js += b" "
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack("<II", len(blob), 0x004E4942)); f.write(blob)
for pid, res in PROPS.items():
    d = f"{RAW}/props/{pid}"; gl = json.load(open(f"{d}/{pid}.gltf")); binb = open(f"{d}/{pid}.bin", "rb").read()
    imgs = []
    for im in gl["images"]:
        uri = im["uri"]; pic = Image.open(f"{d}/{uri}")
        if pic.size[0] > res: pic = pic.resize((res, res), Image.LANCZOS)
        buf = io.BytesIO()
        if "_diff" in uri and pid in ALPHAS:
            al = Image.open(f"{ALPHA}/{ALPHAS[pid]}").convert("L").resize(pic.size, Image.LANCZOS)
            pic = pic.convert("RGBA"); pic.putalpha(al); pic.save(buf, "PNG", optimize=True); imgs.append((buf.getvalue(), "image/png"))
        else:
            pic.convert("RGB").save(buf, "JPEG", quality=84, optimize=True); imgs.append((buf.getvalue(), "image/jpeg"))
    for m in gl["materials"]:
        if pid in ALPHAS: m["alphaMode"] = "MASK"; m["alphaCutoff"] = .45; m["doubleSided"] = True
    pack_glb(gl, binb, imgs, f"{OUT}/props/{pid}.glb"); manifest["props"][pid] = 1

# ---------- 4) Figuren: Forstarbeiter (Schutzkleidung in Outfit-Farben), Tiere ----------
for f in ("Soldier.glb", "Fox.glb", "Stork.glb", "Parrot.glb", "Flamingo.glb", "Horse.glb"):
    shutil.copy(f"{ST1}/models/{f}", f"{OUT}/char/{f.lower()}")
def glb_images(path):
    b = open(path, "rb").read(); l = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + l]); o0 = 20 + l + 8; out = []
    for im in j["images"]:
        bv = j["bufferViews"][im["bufferView"]]; o = o0 + bv.get("byteOffset", 0); out.append(Image.open(io.BytesIO(b[o:o + bv["byteLength"]])))
    return out
base = np.array(glb_images(f"{ST1}/models/Soldier.glb")[1].convert("RGB")).astype(np.float32) / 255
hsv = np.array(Image.fromarray((base * 255).astype(np.uint8)).convert("HSV")).astype(np.float32) / 255
H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
armor = (H > .04) & (H < .14) & (S > .12) & (S < .6) & (V > .45)
stripe = ((H < .03) | (H > .95)) & (S > .5) & (V > .25)
cloth = (H > .14) & (H < .3) & (S > .15) & (V > .12) & (V < .5)
armor = ndimage.binary_closing(armor, iterations=2); lum = base.mean(2, keepdims=True); ref = np.median(lum[armor])
OUTFITS = {"klassik": ("#ff6d00", "#33691e", "#ffd600"), "foerster": ("#4e6b2a", "#2e3b1e", "#ff6d00"), "neon": ("#d4ff00", "#263238", "#ff1744"),
           "blau": ("#1e63c8", "#263238", "#ffffff"), "koenig": ("#d4a017", "#5d1a1a", "#ffffff")}
def hx(c): return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
for k, (a, c, s) in OUTFITS.items():
    o = base.copy(); sh = np.clip(lum / ref, 0, 1.6)
    o[armor] = (hx(a) * sh)[armor]; o[stripe] = (hx(s) * np.clip(lum / np.median(lum[stripe]), 0, 1.4))[stripe]
    cl = np.clip(lum / np.median(lum[cloth]), 0, 1.6); o[cloth] = (hx(c) * cl)[cloth]
    Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).save(f"{OUT}/char/outfit_{k}.jpg", quality=88)

# ---------- 5) HDR-Himmel und Loader ----------
for f in os.listdir(f"{RAW}/hdri"):
    if f.endswith(".hdr"): shutil.copy(f"{RAW}/hdri/{f}", f"{OUT}/hdri/{f}"); manifest["hdri"].append(f[:-4])
for f in ("GLTFLoader.js", "SkeletonUtils.js", "BufferGeometryUtils.js", "HDRLoader.js"):
    s = open(f"{ST1}/js/{f}").read()
    s = re.sub(r"from ['\"]three['\"]", "from '../three.module.js'", s)
    s = s.replace("'../utils/BufferGeometryUtils.js'", "'./BufferGeometryUtils.js'").replace("'../utils/SkeletonUtils.js'", "'./SkeletonUtils.js'")
    os.makedirs("app/src/main/assets/lib", exist_ok=True); open(f"app/src/main/assets/lib/{f}", "w").write(s)  # Code gehört in die App, nicht ins Paket
json.dump(manifest, open(f"{OUT}/manifest.json", "w"), indent=1)
print("fertig")
