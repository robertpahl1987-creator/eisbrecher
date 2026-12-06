# ❄️ Eisbrecher-König: Polar-Tycoon

Ein Abbau- und Aufbauspiel im Stil von „Bulldozer Master“ – nur im Polarmeer:
Du steuerst einen Eisbrecher, rammst Eisschollen, sammelst eingefrorene Schätze
und machst daraus in deiner Station Geld.

## Download

Unter **Releases** liegen nach jedem Build zwei Apps:

| Datei | Für wen | Besonderheit |
|---|---|---|
| `Eisbrecher-Test.apk` | nur zum Testen | Test-Menü 🧪, lila Symbol, eigener Spielstand |
| `Eisbrecher.apk` | für alle Spieler | ohne Test-Menü |

Beide Apps lassen sich gleichzeitig installieren und aktualisieren sich selbst.

## Spielablauf

1. Mit dem Finger ziehen = Schiff steuern
2. Eis rammen, bis es bricht – der Greifarm sammelt die Funde
3. Zur gelben Anlegezone fahren – die Fabrik macht Geld daraus
4. Ausbauen: Bug, Motor, Laderaum, Greifarm, Fließband, Veredelung, Drohnen
5. Neue Zonen: Packeis-Bucht → Gletscherfjord → Nordlicht-Meer → Mammut-Graben → Ewiges Eis (Boss: Wikingerschiff)

Extras: Schneesturm-Events (doppelte Funde), Pinguine und Robben retten (⭐ für Schiffs-Skins), Drohnen verdienen auch offline.

## Technik

- Spiel: `app/src/main/assets/index.html` (HTML5-Canvas, läuft auch im Browser – mit `?test=1` erscheint das Test-Menü)
- Android-Hülle: WebView, zwei Produkt-Varianten `testapp` und `spiel`
- Build: GitHub Actions (`.github/workflows/build-apk.yml`) bei jedem Push auf `main`
