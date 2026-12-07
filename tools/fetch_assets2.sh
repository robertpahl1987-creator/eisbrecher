#!/bin/bash
# Stufe 2: Poly-Haven-Pakete (CC0) laden
O="$1"; mkdir -p "$O"
python3 - "$O" <<'PY'
import json, os, sys, urllib.request
O=sys.argv[1]; UA={'User-Agent':'Waldbaron-Spiel/1.0 (github.com/robertpahl1987-creator/eisbrecher)'}
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=120).read()
def save(url,path):
    os.makedirs(os.path.dirname(path),exist_ok=True)
    if os.path.exists(path): return
    try: open(path,'wb').write(get(url)); print('ok',path,os.path.getsize(path))
    except Exception as e: print('FEHLT',path,url,e)
def files(i):
    try:
        j=json.loads(get('https://api.polyhaven.com/files/'+i)); os.makedirs(O+'/json',exist_ok=True)
        json.dump(j,open(O+'/json/'+i+'.json','w'),indent=1); return j
    except Exception as e: print('FEHLT json',i,e); return None
PROPS=['fern_02','shrub_03','tree_stump_01','tree_stump_02','rock_moss_set_01','rock_moss_set_02','dry_branches_medium_01','wooden_axe_03','handsaw_wood','wooden_crate_01','wooden_barrels_01','barrel_03','wooden_lantern_01','stone_fire_pit','wooden_picnic_table','wooden_ladder','dead_tree_trunk','moss_01','pine_roots','stone_01','nettle_plant','wooden_bucket_01','hand_truck','wine_barrel_01','street_lamp_02','dandelion_01','shrub_04','fern_02']
TREES=['fir_tree_01','pine_tree_01','island_tree_02','tree_small_02','jacaranda_tree','fir_sapling','pine_sapling_small','dead_tree_trunk_02']
TEX=['forest_ground_04','forest_leaves_04','leaves_forest_ground','forest_leaves_02','dry_decay_leaves','snow_02','mud_forest','brown_mud_leaves_01','mossy_rock','dirt_floor','gravel_road','muddy_tracks','bark_brown_02','pine_bark','knotted_pine_bark','jolcham_oak_bark_01','chinese_cedar_bark','bark_platanus','eucalyptus_bark','bark_willow_02','brown_planks_07','old_planks_02','rough_wood','rusty_corrugated_iron','corrugated_iron','metal_plate','grey_roof_01','roof_planks','rustic_stone_wall','gravel_floor','leafy_grass','winter_leaves','forest_floor']
HDR=['misty_pines','birchwood','autumn_forest_01','horn-koppe_snow','forest_grove','mossy_forest','kloofendal_misty_morning','kloofendal_48d_partly_cloudy_puresky']
for i in dict.fromkeys(PROPS):
    j=files(i)
    if not j: continue
    g=j['gltf'].get('1k',{}).get('gltf')
    if not g: print('kein gltf',i); continue
    save(g['url'],f'{O}/props/{i}/{i}.gltf')
    for p,v in g.get('include',{}).items(): save(v['url'],f'{O}/props/{i}/{p}')
for i in TREES:
    j=files(i)
    if not j: continue
    g=j['gltf'].get('1k',{}).get('gltf')
    if not g: continue
    for p,v in g.get('include',{}).items():
        if not p.endswith('.bin'): save(v['url'],f'{O}/trees/{i}/{p}')
for i in TEX:
    j=files(i)
    if not j: continue
    res='2k' if i in('forest_ground_04','forest_leaves_04') else '1k'
    for k,nm in (('Diffuse','diff'),('nor_gl','nor'),('Rough','rough'),('arm','arm'),('AO','ao')):
        m=j.get(k,{}).get(res,{}).get('jpg') or j.get(k,{}).get(res,{}).get('png')
        if m: save(m['url'],f'{O}/tex/{i}_{nm}.'+m['url'].rsplit('.',1)[1])
for i in HDR:
    j=files(i)
    if not j: continue
    m=j.get('hdri',{}).get('1k',{}).get('hdr')
    if m: save(m['url'],f'{O}/hdri/{i}.hdr')
    t=j.get('tonemapped')
    if t: save(t['url'],f'{O}/hdri/{i}_tm.jpg')
PY
