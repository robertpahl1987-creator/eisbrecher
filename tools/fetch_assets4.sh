#!/bin/bash
# Stufe 4: Ultra-Texturen (2K) fuer Boden, Rinde und Gebaeude
O="$1"; mkdir -p "$O/tex2k"
python3 - "$O" <<'PY'
import json, os, sys, urllib.request
O=sys.argv[1]; UA={'User-Agent':'Waldbaron-Spiel/1.0 (github.com/robertpahl1987-creator/eisbrecher)'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=180).read()
L=['forest_leaves_04','forest_leaves_02','leaves_forest_ground','snow_02','mud_forest','brown_mud_leaves_01','forest_ground_04','leafy_grass','dirt_floor','gravel_road',
   'pine_bark','jolcham_oak_bark_01','bark_brown_02','chinese_cedar_bark','bark_platanus',
   'brown_planks_07','old_planks_02','corrugated_iron','rusty_corrugated_iron','roof_planks','grey_roof_01','rustic_stone_wall','metal_plate','rough_wood',
   'red_brick_03','concrete_floor_02','painted_concrete','plastered_wall','white_plaster_02','roof_tiles','clay_roof_tiles','wood_planks_grey','weathered_planks','rusty_metal_02','green_metal_rust','blue_metal_plate','asphalt_02','cobblestone_floor_04','castle_brick_07','grey_cartago_01']
for i in L:
    try: j=json.loads(get('https://api.polyhaven.com/files/'+i))
    except Exception as e: print('FEHLT',i,e); continue
    for k,nm in (('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('arm','arm'),('AO','ao')):
        for res in ('2k',):
            m=j.get(k,{}).get(res,{}).get('jpg')
            if m:
                p=f"{O}/tex2k/{i}_{nm}.jpg"; open(p,'wb').write(get(m['url'])); print('ok',p,os.path.getsize(p))
PY
