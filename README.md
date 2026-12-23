# PFT – Personal Fitness Tracker · v2.1.0

Deine Fitness-App fürs Handy: Gym, Calisthenics, Laufen, Hyrox, Fußball und Ernährung. Läuft komplett offline, ohne Konto, ohne Werbung, ohne Tracking. Alle Daten bleiben auf deinem Gerät – nur Suchen bei Open Food Facts gehen ins Netz. Frühere Versionen stehen in **CHANGELOG.md**.

## Neu in 2.1.0

- **Hyrox-Simulation:** Stoppuhr mit großem „Weiter“-Knopf für alle 16 Abschnitte, ganz, halb, einzelne Stationen oder eigene Reihenfolge. „Zurück“ nimmt den letzten Tipp zurück, Wechsel (Roxzone) auf Wunsch. Die Zeit stimmt auch nach gesperrtem Bildschirm oder Neustart. Nachträglich eintragen geht auch, fehlende Zeiten bleiben leer.
- **Hyrox-Auswertung:** Laufen, Stationen, Roxzone, Tempo pro Kilometer, Vergleich mit der letzten und besten gleichen Simulation und „Hier liegt am meisten drin“ – nur gegen deine eigenen Zeiten. Dazu ein Zielzeit-Rechner, bei dem die Summe immer stimmt. Zeiten auch in Verlauf, Bericht, PDF, CSV und Backup.
- **Offizielle Gewichte** für Women, Women Pro, Men und Men Pro (HYROX-Regelwerk Singles, Saison 26/27), überschreibbar. Bei Doubles und Relay wählst du selbst.
- **Wochenplan** (freiwillig, unter Training): pro Tag ein Plan oder eine Sportart. „Heute“ startet dann genau das. Verschieben und Auslassen gelten nur für diese Woche.
- **Pläne teilen:** Plan öffnen → **Teilen**. Der Plan steckt komplett im Link, ohne Gewichte und ohne persönliche Daten. Empfangen: Link öffnen oder unter Training → **Link einfügen**.
- **Startwert für dein Kalorienziel** (freiwillig, ab 18), bis nach 14 vollständigen Tagen deine echten Daten übernehmen.
- **Aufwärmsätze einfügen** im ⋯-Menü einer Gewichtsübung.
- **Problem melden** unter Mehr → Hilfe: ein kurzer Text mit Version und Gerät, den du vor dem Teilen komplett siehst.

**Hochladen:** den ganzen Ordner. Geändert sind `index.html`, `style.css`, `data.js`, `foods.js`, `views.js`, `app.js`, `import.js`, `pdf.js`, `sw.js`, `README.md` und `NATIVE-APP.md`. **Neu ist `CHANGELOG.md`.** Von 2.0.1 aus auch `splash.jpg`. Icons unverändert, PFT muss nicht neu auf den Home-Bildschirm.

**Danach:** Von 2.0.2 aus erscheint „Neue Version – neu laden“, einmal antippen. Von 2.0.1 aus PFT einmal ganz schließen und neu öffnen.

## Auf GitHub aktualisieren

Im bestehenden Repo **Add file → Upload files**, den kompletten Inhalt dieses Ordners hineinziehen (auch die Ordner `icons/` und `fonts/`) und committen. Gleichnamige Dateien werden ersetzt. GitHub Pages veröffentlicht nach etwa einer Minute. PFT holt die neue Version dann im Hintergrund und zeigt **„Neue Version – neu laden“** – oder nimmt sie beim nächsten Neustart. Nie während eines Trainings.

Erstmalig: neues *public* Repository anlegen, Dateien hochladen, **Settings → Pages → Deploy from a branch → `main` / `(root)`**.

## Aufs iPhone holen

Link in **Safari** öffnen → **Teilen → Zum Home-Bildschirm**. Die Home-Bildschirm-App hat ihren eigenen Speicher – ab und zu **Mehr → Backup sichern** (z. B. in iCloud Drive).

## Als echte iPhone-App

PFT lässt sich mit Xcode und Capacitor in eine echte iOS-App packen – für dein iPhone kostenlos (Signatur 7 Tage gültig), für Freunde über TestFlight bzw. öffentlich im App Store mit dem Apple Developer Program (99 USD/Jahr). Schritt-für-Schritt-Anleitung, Kosten, Prüfregeln und Datenübernahme: **NATIVE-APP.md**.

## Kurzbefehle

`#start` (Training) · `#meal` (Mahlzeit eintragen) · `#scan` (Mahlzeit + Barcode-Scanner) · `#weight` (Gewicht eintragen) · `#mymeals` · `#reports` (Berichte) · `#body` · `#food` · `#cali` · `#progress` · `#history` · `#workouts` · `#run` · `#hyrox` · `#fb` · `#more` · `#live`
