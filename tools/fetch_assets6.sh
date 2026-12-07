#!/bin/bash
# Stufe 6: echte Tonaufnahmen (nur CC0): Kenney RPG Audio, Impact Sounds, Music Jingles, artisticdude RPG Sound Pack,
# TinyWorlds Forest Ambience, Spring "Birds and Wind", congusbongus "Cathedral in the forest"
O="$1"; mkdir -p "$O/raw" "$O/snd"; cd "$O/raw"
UA="Mozilla/5.0 (Waldbaron-Spiel; github.com/robertpahl1987-creator/eisbrecher)"
for p in 50-rpg-sound-effects rpg-sound-pack forest-ambience birds-and-wind-ambient-birds-wind-and-synth cathedral-in-the-forest-ambient-loop; do
  curl -sfL -A "$UA" "https://opengameart.org/content/$p" -o page.html || { echo "FEHLT Seite $p"; continue; }
  grep -oE 'https://opengameart.org/sites/default/files/[^"]+\.(ogg|mp3|wav|zip|7z)' page.html | sort -u | while read u; do mkdir -p "$p"; curl -sfL -A "$UA" "$u" -o "$p/$(basename "$u")" && echo "ok $p $(basename "$u")" || echo "FEHLT $u"; done
done
for k in impact-sounds music-jingles rpg-audio; do
  curl -sfL -A "$UA" "https://kenney.nl/assets/$k" -o page.html || { echo "FEHLT kenney $k"; continue; }
  u=$(grep -oE 'https://kenney.nl/media/pages/assets/[^"]+\.zip' page.html | head -1); [ -z "$u" ] && u=$(grep -oE '/media/pages/assets/[^"]+\.zip' page.html | head -1 | sed 's#^#https://kenney.nl#')
  [ -n "$u" ] && mkdir -p "kenney-$k" && curl -sfL -A "$UA" "$u" -o "kenney-$k/pack.zip" && echo "ok kenney $k" || echo "FEHLT kenney $k"
done
find . -name "*.zip" -execdir unzip -oq {} \; ; find . -name "*.7z" -execdir 7z x -y {} \; >/dev/null 2>&1
# alles nach OGG (Vorbis) umwandeln, Stereo 44,1 kHz, Qualität 5
find . -type f \( -iname "*.wav" -o -iname "*.mp3" -o -iname "*.ogg" \) | while read f; do n=$(echo "$f" | sed 's#^\./##; s#[ /()]#_#g'); ffmpeg -loglevel error -y -i "$f" -c:a libvorbis -q:a 5 "../snd/${n%.*}.ogg" && echo "snd $n"; done
cd .. && rm -rf raw && ls snd | wc -l && du -sh snd
