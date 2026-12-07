#!/bin/bash
# Stufe 5: 4K-Texturen (Ultra-Paket) und weitere Figuren
O="$1"; mkdir -p "$O/tex4k" "$O/models"
T=https://raw.githubusercontent.com/mrdoob/three.js/dev/examples
for m in Michelle Xbot; do curl -sfL "$T/models/gltf/$m.glb" -o "$O/models/$m.glb" && echo "ok $m" || echo "FEHLT $m"; done
python3 - "$O" <<'PY'
import json, os, sys, urllib.request
O=sys.argv[1]; UA={'User-Agent':'Waldbaron-Spiel/1.0 (github.com/robertpahl1987-creator/eisbrecher)'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=300).read()
L=['leafy_grass','mossy_rock','mud_forest','forest_ground_04','snow_02','dirt_floor','gravel_road','cobblestone_floor_04','rustic_stone_wall','clay_roof_tiles','grey_roof_01','brown_planks_07','weathered_planks','plastered_wall','rough_wood','red_brick_03','roof_planks','pine_bark','forest_leaves_02']
for i in L:
    try: j=json.loads(get('https://api.polyhaven.com/files/'+i))
    except Exception as e: print('FEHLT',i,e); continue
    for k,nm in (('Diffuse','diff'),('nor_gl','nor')):
        m=j.get(k,{}).get('4k',{}).get('jpg')
        if m:
            p=f"{O}/tex4k/{i}_{nm}.jpg"; open(p,'wb').write(get(m['url'])); print('ok',p,os.path.getsize(p))
PY
