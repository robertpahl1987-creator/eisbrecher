# 🌲 Waldbaron – Vom Axtschwinger zum Holz-Tycoon

Ein 3D-Aufbauspiel im Stil von „Bulldozer Master“ – mit einer Figur im Wald:
Du fällst Bäume, trägst die Stämme zum Sägewerk und baust ein Holzimperium auf.

> Dieses Repository hieß früher „Eisbrecher-König“. Das Spiel wurde komplett zum Waldbaron umgebaut;
> der alte Stand liegt in der Git-Historie. Die App-Kennung und die APK-Namen sind gleich geblieben, damit das Auto-Update funktioniert.

## Download

Unter **Releases** liegen nach jedem Build zwei Apps:

| Datei | Für wen | Besonderheit |
|---|---|---|
| `Eisbrecher-Test.apk` | nur zum Testen | Waldbaron TEST: Test-Menü 🧪, lila Symbol |
| `Eisbrecher.apk` | für alle Spieler | Waldbaron ohne Test-Menü |

## Spielablauf

1. Finger ziehen = Figur steuern; an einem Baum fällt die Figur ihn automatisch
2. Stämme einsammeln (stapeln sich auf der Kraxe bzw. dem Fahrzeug)
3. Zur gelben Abgabe am Sägewerk bringen – daraus wird Geld
4. Ausbauen: Kraft, Rucksack, Schuhe, Spaltkeil, Sägewerk, Holzqualität, Waldarbeiter

**Werkstatt:** Axt → Bügelsäge → Kettensäge → Profi-Kettensäge → Laser-Säge, dazu Outfits
**Fahrzeuge:** Schubkarre, Quad mit Anhänger, Traktor, Forwarder, Harvester, Holz-Hubschrauber
**Gebäude:** Fahrzeughalle, Lagerhalle, Hobelwerk, Lkw-Rampe, Baumschule, Schreinerei, Waldfeuerwehr, Papierfabrik, Pelletwerk
**Wälder:** Kiefernwald, Birkenhain, Herbstwald, verschneiter Bergwald, Mammutbaum-Tal, Regenwald, Kristallwald
**Ereignisse:** Waldbrand, Sturm, Regen, Borkenkäfer, Bär am Holzstapel, Wildtiere, Nachwachsen/Aufforsten
**Außerdem:** Missionen mit Förster Hansen (Sprachausgabe), Tutorial, tägliche Aufträge, Holz-Lkw-Export, Tag/Nacht, Rangliste, Kamera-Modi (Doppeltipp), Zoom, Akku-Sparmodus

## Technik

- `app/src/main/assets/`: `main.js` (Logik & Menüs), `render3d.js` (3D mit Three.js), `data.js`, `textures.js`, `audio.js`
- Im Browser testen: Ordner per Webserver ausliefern, `index.html?test=1` öffnen
- Android: WebView-Hülle (`probe` = Test-App, `spiel` = Spiel), Build per GitHub Actions bei jedem Push auf `main`
- Rangliste: Supabase-Funktionen `eb_submit` / `eb_top`
