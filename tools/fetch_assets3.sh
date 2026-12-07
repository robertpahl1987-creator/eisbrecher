#!/bin/bash
# Stufe 3: Alpha-Masken fuer Laub/Pflanzen
O="$1"; mkdir -p "$O/alpha"
python3 - "$O" <<'PY'
import json, os, sys, urllib.request
O=sys.argv[1]; UA={'User-Agent':'Waldbaron-Spiel/1.0 (github.com/robertpahl1987-creator/eisbrecher)'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=120).read()
for i in ['fir_tree_01','pine_tree_01','island_tree_02','tree_small_02','jacaranda_tree','fir_sapling','pine_sapling_small','fern_02','shrub_03','shrub_04','moss_01','nettle_plant','dandelion_01','pine_roots','dry_branches_medium_01']:
    try: j=json.loads(get('https://api.polyhaven.com/files/'+i))
    except Exception as e: print('FEHLT',i,e); continue
    for k,v in j.items():
        if 'alpha' in k.lower() or 'mask' in k.lower():
            m=v.get('1k',{}).get('jpg') or v.get('1k',{}).get('png')
            if m:
                p=f"{O}/alpha/{i}__{k}.{m['url'].rsplit('.',1)[1]}"
                open(p,'wb').write(get(m['url'])); print('ok',p)
PY
