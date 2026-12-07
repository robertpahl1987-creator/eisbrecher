#!/bin/bash
# Stufe 1: Loader, Figuren/Tiere und Poly-Haven-Katalog laden
O="$1"; UA="Waldbaron-Spiel/1.0 (github.com/robertpahl1987-creator/eisbrecher)"
T=https://raw.githubusercontent.com/mrdoob/three.js/dev/examples
mkdir -p "$O/js" "$O/models" "$O/cat"
for f in jsm/loaders/GLTFLoader.js jsm/utils/BufferGeometryUtils.js jsm/utils/SkeletonUtils.js jsm/loaders/HDRLoader.js jsm/loaders/RGBELoader.js; do
  curl -sfL "$T/$f" -o "$O/js/$(basename $f)" && echo "ok $f" || echo "FEHLT $f"
done
for m in Soldier Xbot Horse Stork Parrot Flamingo RobotExpressive/RobotExpressive; do
  curl -sfL "$T/models/gltf/$m.glb" -o "$O/models/$(basename $m).glb" && echo "ok $m" || echo "FEHLT $m"
done
curl -sfL https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Fox/glTF-Binary/Fox.glb -o "$O/models/Fox.glb" && echo ok Fox || echo FEHLT Fox
for t in models textures hdris; do
  curl -sfL -A "$UA" "https://api.polyhaven.com/assets?t=$t" -o "$O/cat/$t.json" && echo "ok cat $t" || echo "FEHLT cat $t"
done
