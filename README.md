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

Werft: 5 Schiffsklassen (Polarfuchs bis Polarkönig) und Zubehör (Eissäge, Nitro, Heißwasser-Kanone, Suchscheinwerfer, Sonar, Hubschrauber, Lichterkette, Flagge).
Extras: Ramm-Turbo ⚡, goldene Schollen mit Schätzen, tägliche Aufträge, Station ausbauen (Fabriken, Hafenkran, Großlager, Leuchtturm, Handelshaus),
Personal (Kapitän mit Autopilot, Ingenieurin, Händler), Sammelalbum, Online-Rangliste, Musik und Geräusche, Tag-Nacht-Wechsel,
Schneesturm-Events, Pinguine und Robben retten (⭐ für Schiffs-Skins), Drohnen verdienen auch offline.
Zonen 6 und 7: Vulkaninsel und Versunkene Stadt.

Welt: Eisbären-Diebe, Kraken-Boss (Mammut-Graben), Treibeis und Strömung, Wale und Robbenkolonien, Wetter (klar, spiegelglatt, windig),
Gischt am Bug, Eis zerbricht in echte Stücke, Weihnachts-Event im Dezember (Geschenke im Eis, Weihnachtsbaum, Weihnachtsmann-Skin).
Wirtschaft: Frachtschiff-Export (Export-Kai), Schlepper-Flotte, Forschungslabor, Polarforscher-Bestellungen, Taucher-U-Boot für versunkene Kisten,
Expedition (Prestige), Glücksrad, Erfolge, Schiffs-Sammlung, Wochen-Wettbewerb (Supabase-Tabelle `eb_woche`).
Update 1: Kampagne mit Kapitän Jansen (15 Missionen, Sprachausgabe), Tutorial, Rettungseinsätze, Konvoi, Eisberg-Kalben, Haie & Orcas,
Kamera-Modi (Doppeltipp), automatische Grafikanpassung, Akku-Sparmodus, Musik-Stimmungen je Zone.
Update 2: Gebäude frei verschieben (Bau-Modus), Mitarbeiter-Figuren, Produktionsketten (Wasserwerk, Konserven, Schmuck, Museum),
wachsende Hafenstadt mit Miete, monatlicher Saison-Pass (30 Stufen, Gold-Pass), Android-Benachrichtigungen.

## Technik

- Spiel: `app/src/main/assets/` – echtes 3D mit Three.js (`render3d.js`), Logik in `main.js`, Daten in `data.js`, Ton in `audio.js`,
  Erweiterungen in `extras.js` (Logik/Menüs) und `extras3d.js` (3D)
  - Im Browser testen: Ordner per Webserver ausliefern und `index.html?test=1` öffnen (Test-Menü)
- Rangliste: Supabase (Tabelle `eb_rangliste`, Funktionen `eb_submit` / `eb_top`)
- Android-Hülle: WebView, zwei Produkt-Varianten `probe` und `spiel`
- Build: GitHub Actions (`.github/workflows/build-apk.yml`) bei jedem Push auf `main`
