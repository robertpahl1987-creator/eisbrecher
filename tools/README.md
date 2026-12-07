# Grafik-Datenpaket

Alle Modelle und Texturen in `app/src/main/assets/pak/` sind frei nutzbar:

- Poly Haven (CC0): Boden-, Rinden-, Holz- und Metall-Scans, Farne, Sträucher, Felsen, Requisiten, HDR-Himmel, Blatt-Scans
- three.js-Beispielmodelle: Soldier (Mixamo, als Forstarbeiter umgefärbt), Stork, Parrot
- Khronos glTF Sample Assets: Fox (CC0/CC-BY 4.0, PixelMannen / tomkranis)

Neu bauen: Workflow „Grafik-Pakete laden“ mit `tools/fetch_assets.sh`, `fetch_assets2.sh`, `fetch_assets3.sh`
starten, dann `python3 tools/build_pak.py <stufe2> <stufe3/alpha> <stufe1> app/src/main/assets/pak`.
