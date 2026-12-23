# PFT – Personal Fitness Tracker · v2.2.0

Deine Fitness-App fürs Handy: Gym, Calisthenics, Laufen, Hyrox, Fußball und Ernährung. Läuft komplett offline, ohne Konto, ohne Werbung, ohne Tracking. Alle Daten bleiben auf deinem Gerät – nur Suchen bei Open Food Facts gehen ins Netz. Frühere Versionen stehen in **CHANGELOG.md**.

## Neu in 2.2.0

- **Berichte wie in PFM:** Unter Fortschritt → Berichte wählst du oben, worum es geht – **Gesamt**, **Training** oder **Essen** – und darunter den Zeitraum: **Woche, Monat, Quartal, Halbjahr oder Jahr**. Der letzte fertige Bericht steht groß oben, mit drei Kennzahlen und „Neu“. Darunter kommen der laufende Zeitraum und alle früheren, jeweils mit Kurzinfo und Veränderung zum Zeitraum davor. „Eigener Zeitraum“ steht am Ende der Liste.
- **Wochenberichte:** KW für KW, verglichen mit der Vorwoche oder der Vorjahreswoche. Auf „Heute“ erscheinen sie nicht, damit es dort ruhig bleibt.
- **Trainingsbericht:** Belastung, Vergleich, **Wochenziel Woche für Woche**, Rhythmus, Fortschritt, Kraftkurven, **jede Sportart im Detail** (Gym, Calisthenics, Laufen mit Pace, längstem und schnellstem Lauf, Hyrox, Fußball) und **„Was du am meisten machst“** – Übungen und Pläne, auch was du öfter als sonst gemacht hast.
- **Essensbericht:** Tage im Kalorien- oder Eiweißziel, Vergleich (auch mit dem Schnitt der letzten Zeiträume), Makros und Eiweiß pro kg. Dazu ein **Kalender mit den Kalorien jedes Tages** – antippen zeigt, was du gegessen hast. Bei langen Zeiträumen gibt es stattdessen den Schnitt je Wochentag. Außerdem **Mahlzeiten**, **woher die Kalorien kommen** (nach Kategorie), **was du am meisten isst** und dein Körpergewicht mit Trend und grobem Bedarf.
- **Gesamtbericht:** alles zusammen, dazu „Training & Essen“ – was du an Trainingstagen und an Ruhetagen isst.
- Im Bericht wechselst du oben direkt zwischen Gesamt, Training und Essen. Das **PDF** gibt es für alle drei, kurz oder ausführlich, hell oder dunkel.
- Hinweise wie „Am Wochenende deutlich mehr“ oder „Weniger Eiweiß an Trainingstagen“ stehen im passenden Bericht. Sind Kalorien ausgeblendet, zeigt der Essensbericht Eiweiß.
- **Helles Design:** Die Texte im Bericht sind dunkler und besser lesbar.

**Hochladen:** den ganzen Ordner. Geändert sind `index.html`, `style.css`, `views.js`, `app.js`, `sw.js`, `README.md`, `CHANGELOG.md` und `NATIVE-APP.md`. Die übrigen `.js`-Dateien haben nur eine neue Versionszeile. Icons, Bilder und Schriften sind unverändert, PFT muss nicht neu auf den Home-Bildschirm.

**Danach:** „Neue Version – neu laden“ einmal antippen.

## Auf GitHub aktualisieren

Im bestehenden Repo **Add file → Upload files**, den kompletten Inhalt dieses Ordners hineinziehen (auch die Ordner `icons/` und `fonts/`) und committen. Gleichnamige Dateien werden ersetzt. GitHub Pages veröffentlicht nach etwa einer Minute. PFT holt die neue Version dann im Hintergrund und zeigt **„Neue Version – neu laden“** – oder nimmt sie beim nächsten Neustart. Nie während eines Trainings.

Erstmalig: neues *public* Repository anlegen, Dateien hochladen, **Settings → Pages → Deploy from a branch → `main` / `(root)`**.

## Aufs iPhone holen

Link in **Safari** öffnen → **Teilen → Zum Home-Bildschirm**. Die Home-Bildschirm-App hat ihren eigenen Speicher – ab und zu **Mehr → Backup sichern** (z. B. in iCloud Drive).

## Als echte iPhone-App

PFT lässt sich mit Xcode und Capacitor in eine echte iOS-App packen – für dein iPhone kostenlos (Signatur 7 Tage gültig), für Freunde über TestFlight bzw. öffentlich im App Store mit dem Apple Developer Program (99 USD/Jahr). Schritt-für-Schritt-Anleitung, Kosten, Prüfregeln und Datenübernahme: **NATIVE-APP.md**.

## Kurzbefehle

`#start` (Training) · `#meal` (Mahlzeit eintragen) · `#scan` (Mahlzeit + Barcode-Scanner) · `#weight` (Gewicht eintragen) · `#mymeals` · `#reports` (Berichte) · `#body` · `#food` · `#cali` · `#progress` · `#history` · `#workouts` · `#run` · `#hyrox` · `#fb` · `#more` · `#live`
