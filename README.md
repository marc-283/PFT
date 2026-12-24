# PFT – Personal Fitness Tracker · v2.3.0

Deine Fitness-App fürs Handy: Gym, Calisthenics, Laufen, Hyrox, Fußball und Ernährung. Läuft komplett offline, ohne Konto, ohne Werbung, ohne Tracking. Alle Daten bleiben auf deinem Gerät – nur Suchen bei Open Food Facts gehen ins Netz. Frühere Versionen stehen in **CHANGELOG.md**.

## Neu in 2.3.0

- **Berichte genau wie in PFM:** dieselbe ruhige Systemschrift (auf dem iPhone SF Pro), normale Groß- und Kleinschreibung, dieselben Karten, Abstände und Diagramme – nur in den Berichten, der Rest von PFT bleibt, wie er ist. Die Farben bleiben PFT-Farben.
- **Menü wie in PFM:** oben Gesamt · Training · Essen, darunter Woche bis Jahr, der letzte fertige Bericht groß, dann der laufende und alle früheren. „Eigener Zeitraum“ steht weiter am Ende der Liste.
- **Bericht wie in PFM:** Ring (Wochenziel oder Tage im Kalorienziel), Vergleich mit dem Zeitraum davor, dem Vorjahr und dem Schnitt der letzten Zeiträume (alle drei auf einmal, kein Umschalter mehr), Sportarten bzw. Kategorien, Makros als Balken, **„Tag für Tag“ als Kalender zum Antippen** – darunter öffnet sich, was du an dem Tag trainiert oder gegessen hast –, bei langen Zeiträumen „Nach Wochentag“, „Was sich wiederholt“, „Zu beachten“ und „Gut gelaufen“, Wochenziel bzw. Kalorienziel **Woche für Woche**, **der Verlauf über die letzten Zeiträume** und **dein Körpergewicht mit Hochrechnung**. Unten „‹ Vorheriger“ und „Nächster ›“.
- Belastung, Fortschritt, Kraftkurven, Muskeln und jede Sportart bleiben im Trainingsbericht – im neuen Look.
- **PDF:** Die Überschrift „Einschätzung“ steht nicht mehr allein unten auf einer Seite.
- **Speicher:** Deine Daten liegen weiter in IndexedDB (seit 1.4) – Platz für viele Jahre. Neu: Verliert das iPhone die Verbindung zur Datenbank (passiert manchmal, wenn PFT länger im Hintergrund war), öffnet PFT sie neu und speichert noch einmal, statt auf den kleinen Browser-Speicher auszuweichen. Beim Zurückkehren in die App prüft PFT die Verbindung. Unter **Mehr → Deine Daten** steht jetzt, wie viel belegt ist und wie viel das Gerät erlaubt. Backup-Format unverändert.

**Hochladen:** den ganzen Ordner. Geändert sind `index.html`, `style.css`, `views.js`, `app.js`, `data.js`, `sw.js`, `README.md`, `CHANGELOG.md` und `NATIVE-APP.md`. `foods.js`, `import.js` und `pdf.js` haben nur eine neue Versionszeile. Icons, Bilder und Schriften sind unverändert, PFT muss nicht neu auf den Home-Bildschirm.

**Danach:** „Neue Version – neu laden“ einmal antippen. Deine Daten bleiben, wo sie sind – es gibt keinen Umzug.

## Auf GitHub aktualisieren

Im bestehenden Repo **Add file → Upload files**, den kompletten Inhalt dieses Ordners hineinziehen (auch die Ordner `icons/` und `fonts/`) und committen. Gleichnamige Dateien werden ersetzt. GitHub Pages veröffentlicht nach etwa einer Minute. PFT holt die neue Version dann im Hintergrund und zeigt **„Neue Version – neu laden“** – oder nimmt sie beim nächsten Neustart. Nie während eines Trainings.

Erstmalig: neues *public* Repository anlegen, Dateien hochladen, **Settings → Pages → Deploy from a branch → `main` / `(root)`**.

## Aufs iPhone holen

Link in **Safari** öffnen → **Teilen → Zum Home-Bildschirm**. Die Home-Bildschirm-App hat ihren eigenen Speicher – ab und zu **Mehr → Backup sichern** (z. B. in iCloud Drive).

## Als echte iPhone-App

PFT lässt sich mit Xcode und Capacitor in eine echte iOS-App packen – für dein iPhone kostenlos (Signatur 7 Tage gültig), für Freunde über TestFlight bzw. öffentlich im App Store mit dem Apple Developer Program (99 USD/Jahr). Schritt-für-Schritt-Anleitung, Kosten, Prüfregeln und Datenübernahme: **NATIVE-APP.md**.

## Kurzbefehle

`#start` (Training) · `#meal` (Mahlzeit eintragen) · `#scan` (Mahlzeit + Barcode-Scanner) · `#weight` (Gewicht eintragen) · `#mymeals` · `#reports` (Berichte) · `#body` · `#food` · `#cali` · `#progress` · `#history` · `#workouts` · `#run` · `#hyrox` · `#fb` · `#more` · `#live`
