# PFT – Änderungen

Was in 2.3.0 neu ist, steht in **README.md**.

## Neu in 2.2.0

- **Berichte wie in PFM:** Unter Fortschritt → Berichte wählst du oben, worum es geht – **Gesamt**, **Training** oder **Essen** – und darunter den Zeitraum: **Woche, Monat, Quartal, Halbjahr oder Jahr**. Der letzte fertige Bericht steht groß oben, mit drei Kennzahlen und „Neu“. Darunter kommen der laufende Zeitraum und alle früheren, jeweils mit Kurzinfo und Veränderung zum Zeitraum davor. „Eigener Zeitraum“ steht am Ende der Liste.
- **Wochenberichte:** KW für KW, verglichen mit der Vorwoche oder der Vorjahreswoche. Auf „Heute“ erscheinen sie nicht, damit es dort ruhig bleibt.
- **Trainingsbericht:** Belastung, Vergleich, **Wochenziel Woche für Woche**, Rhythmus, Fortschritt, Kraftkurven, **jede Sportart im Detail** (Gym, Calisthenics, Laufen mit Pace, längstem und schnellstem Lauf, Hyrox, Fußball) und **„Was du am meisten machst“** – Übungen und Pläne, auch was du öfter als sonst gemacht hast.
- **Essensbericht:** Tage im Kalorien- oder Eiweißziel, Vergleich (auch mit dem Schnitt der letzten Zeiträume), Makros und Eiweiß pro kg. Dazu ein **Kalender mit den Kalorien jedes Tages** – antippen zeigt, was du gegessen hast. Bei langen Zeiträumen gibt es stattdessen den Schnitt je Wochentag. Außerdem **Mahlzeiten**, **woher die Kalorien kommen** (nach Kategorie), **was du am meisten isst** und dein Körpergewicht mit Trend und grobem Bedarf.
- **Gesamtbericht:** alles zusammen, dazu „Training & Essen“ – was du an Trainingstagen und an Ruhetagen isst.
- Im Bericht wechselst du oben direkt zwischen Gesamt, Training und Essen. Das **PDF** gibt es für alle drei, kurz oder ausführlich, hell oder dunkel.
- Hinweise wie „Am Wochenende deutlich mehr“ oder „Weniger Eiweiß an Trainingstagen“ stehen im passenden Bericht. Sind Kalorien ausgeblendet, zeigt der Essensbericht Eiweiß.
- **Helles Design:** Die Texte im Bericht sind dunkler und besser lesbar.

## Neu in 2.1.0

- **Hyrox-Simulation:** Stoppuhr mit großem „Weiter“-Knopf für alle 16 Abschnitte, ganz, halb, einzelne Stationen oder eigene Reihenfolge. „Zurück“ nimmt den letzten Tipp zurück, Wechsel (Roxzone) auf Wunsch. Die Zeit stimmt auch nach gesperrtem Bildschirm oder Neustart. Nachträglich eintragen geht auch, fehlende Zeiten bleiben leer.
- **Hyrox-Auswertung:** Laufen, Stationen, Roxzone, Tempo pro Kilometer, Vergleich mit der letzten und besten gleichen Simulation und „Hier liegt am meisten drin“ – nur gegen deine eigenen Zeiten. Dazu ein Zielzeit-Rechner, bei dem die Summe immer stimmt. Zeiten auch in Verlauf, Bericht, PDF, CSV und Backup.
- **Offizielle Gewichte** für Women, Women Pro, Men und Men Pro (HYROX-Regelwerk Singles, Saison 26/27), überschreibbar. Bei Doubles und Relay wählst du selbst.
- **Wochenplan** (freiwillig, unter Training): pro Tag ein Plan oder eine Sportart. „Heute“ startet dann genau das. Verschieben und Auslassen gelten nur für diese Woche.
- **Pläne teilen:** Plan öffnen → **Teilen**. Der Plan steckt komplett im Link, ohne Gewichte und ohne persönliche Daten. Empfangen: Link öffnen oder unter Training → **Link einfügen**.
- **Startwert für dein Kalorienziel** (freiwillig, ab 18), bis nach 14 vollständigen Tagen deine echten Daten übernehmen.
- **Aufwärmsätze einfügen** im ⋯-Menü einer Gewichtsübung.
- **Problem melden** unter Mehr → Hilfe: ein kurzer Text mit Version und Gerät, den du vor dem Teilen komplett siehst.

## Neu in 2.0.2 – Fehler behoben

- **Offline-Speicher:** PFT löscht nur noch eigene Zwischenspeicher (`pft-…`) und liest nur daraus. PFM bleibt unberührt. (PFM braucht dieselbe Änderung mit `pfm-…`.)
- **Start sofort, auch mit einem Balken Empfang:** PFT startet immer vom Handy und sucht im Hintergrund nach Updates. Eine neue Version wartet, bis du „Neue Version – neu laden“ antippst oder PFT neu startest – nie während eines Trainings oder einer offenen Mahlzeit.
- **Serie:** Die freie Woche gilt auch für die gerade abgelaufene Woche. Jede Woche zählt mit dem Wochenziel, das damals galt.
- **Essen eintippen:** „ohne“, „kein“, „3-4“, „1 1/2“ und „je“ werden richtig verstanden. Belag auf Brot, Brötchen und Toast zählt pro Stück.
- **Import aus Hevy und Strong:** Assistierte Übungen als Hilfe (−30 kg), anderes Gerät = andere Übung, Läufe und andere Sportarten kommen mit, Muskelgruppe in der Vorschau wählbar, Unsicheres steht oben. Schon importiert? „Diesen Import rückgängig machen“ und neu importieren.
- **„Nach der Pause“** nur noch, wenn 3 Wochen lang gar kein Krafttraining war. War nur die Übung länger nicht dran: erst wie beim letzten Mal, ab 8 Wochen etwa 90 %.
- **Heute** zeigt nur, was du trackst. Nur Laufen gewählt? Dann heißt der Hauptknopf „Lauf eintragen“. Immer ein Hauptknopf und höchstens ein Hinweis; nach 7+ Tagen „Push kurz starten“ mit „ganzes Training“ darunter.
- **Wenn etwas schiefgeht:** eine klare Meldung mit „Neu laden“ und „Backup sichern“ – auch dann, wenn PFT gar nicht erst startet.
- **Startbild** neu berechnet und deutlich schärfer. Kontraste und schmale Bildschirme (320 px) nachgebessert.

**Hochladen:** den ganzen Ordner (geändert sind `index.html`, `style.css`, `data.js`, `foods.js`, `views.js`, `app.js`, `import.js`, `pdf.js`, `sw.js`, `splash.jpg`, `README.md`, `NATIVE-APP.md`). Icons unverändert, PFT muss nicht neu auf den Home-Bildschirm. **Danach PFT einmal ganz schließen und neu öffnen** – beim Wechsel von 2.0.1 kommt der Hinweis noch nicht von selbst.

## Neu in 2.0.1 – neues Startbild und die offenen Punkte aus 2.0.0

- **Neues Startbild:** Handstand auf Barren im Sturm, dunkel bearbeitet, die Barren in Volt. Im hellen Modus waren die erste Zitatzeile und das „F“ im Claim kaum lesbar (dunkel auf dunklem Bild) – jetzt immer hell.
- **Trainingsname läuft nicht mehr rechts aus dem Bild:** Lange Namen im laufenden Training brechen in eine zweite Zeile um, statt abgeschnitten zu werden. Enter schließt die Tastatur.
- **Heute:** „anderes Training / Überspringen“ steht direkt unter dem Start-Knopf, „+ Mahlzeit“ darunter.
- **„Kalorien ausblenden“ wirkt jetzt überall:** Berichte, PDF, Körper (Wochenwerte, Schätzung des Bedarfs), Lebensmittellisten, Hinweise nach dem Speichern, Logo-Balken (Mint = Eiweiß gegen Eiweißziel), Ziele (das kcal-Feld verschwindet, der Wert bleibt gespeichert). „Nur Eiweiß eintragen“ für Restaurant-Essen.
- **Tippflächen:** Gewicht- und Wiederholungsfelder und der Haken sind 44 px hoch. Das Wochenziel ist ein − / + -Regler statt sieben kleiner Knöpfe.
- **Import aus Hevy und Strong an echte Exporte angepasst:** Hevy auch als TSV (Tab-getrennt), Monatsnamen auf Deutsch, Englisch, Französisch, Spanisch, Italienisch und Portugiesisch, Satztyp „drop“; Strongs älteres Format mit „Workout Duration“ und Einheit pro Zeile (kg und lbs gemischt) – dann fragt PFT nicht mehr nach der Einheit; Datumsangaben mit Schrägstrich (26/01/2024, 1/26/2024 6:03 PM).
- **lb-Vorschläge rund:** Wurde ein Gewicht in kg eingetragen und du nutzt lb (oder umgekehrt), rundet der Plan auf deinen Gewichtsschritt (z. B. 300 lb statt 297,6 lb). Gespeicherte Werte ändern sich nicht. Auch „kg × Wdh.“ heißt in lb jetzt „lb × Wdh.“.
- **Funktionstest** unter Mehr → Hilfe (eingeklappt): Bildschirm anlassen, Haptik, Kamera, Home-Bildschirm-App, Speicher, „nur ein Fenster“, Updates – je ein Tipp, mit Ergebnis. Dafür gedacht, was nur ein echtes iPhone beantworten kann.

**Hochladen:** den ganzen Ordner (geändert sind `index.html`, `style.css`, `data.js`, `foods.js`, `views.js`, `app.js`, `import.js`, `pdf.js`, `sw.js`, `splash.jpg`, `README.md`, `NATIVE-APP.md`). Icons unverändert, PFT muss nicht neu auf den Home-Bildschirm.

## Neu in 2.0.0 – einfacher, übersichtlicher, auf Wunsch detailliert

**Hochladen:** geändert sind `index.html`, `style.css`, `data.js`, `foods.js`, `views.js`, `app.js`, `pdf.js`, `sw.js`, `README.md` und `NATIVE-APP.md`. **Neu ist `import.js`** (Import aus Hevy und Strong, wird bei Bedarf geladen und offline gehalten) – unbedingt mit hochladen. Am einfachsten den ganzen Ordnerinhalt hochladen. Icons, Manifest, Schriften, Startbild und `zxing.min.js` sind unverändert.

**Erster Start (nur bei einer leeren App)**
- Drei kurze Schritte, jeder überspringbar: **Was willst du tracken?** (Gym · Calisthenics · Laufen · Hyrox · Fußball · Ernährung – Nicht-Gewähltes wird ausgeblendet, ohne Ernährung verschwindet auch der Tab Essen) · **Wie oft pro Woche?** (1–7, Vorschlag 3) · **Womit anfangen?** (fertiger Plan: Ganzkörper, Ober-/Unterkörper, Push/Pull/Beine, Calisthenics-Einstieg · eigener Plan · Daten aus anderer App · PFT-Backup laden). Wer schon Daten hat, sieht das nie automatisch – unter **Mehr → Hilfe & Über PFT → Noch einmal zeigen**.

**Heute**
- Der Hauptknopf startet direkt den nächsten Plan: **▶ Pull starten**, darunter „anderes Training“ und „Überspringen“. Vorgeschlagen wird der Plan **nach dem zuletzt trainierten**, in deiner Reihenfolge. Plan unter Training **lange drücken** → nach oben/unten oder **archivieren** (archivierte Pläne werden nicht mehr vorgeschlagen, ihre Trainings bleiben).
- **Wochenziel** statt strenger Serie: „2 von 3“ – jede Sportart zählt, höchstens einmal pro Tag. Die Serie zählt Wochen mit erreichtem Ziel; eine Pausenwoche pro 6 Wochen bricht sie nicht, Krankheit/Urlaub lässt sich als Pause markieren.
- **Wiedereinstieg:** nach 7+ Tagen ohne Training ein freundlicher Hinweis mit kurzer Variante des nächsten Plans (3 Übungen, je 2 Sätze).
- Statt „Nur im Browser“: **„Auf den Home-Bildschirm legen“** mit kurzer Anleitung und dem Hinweis, vorher ein Backup zu sichern; wegtippbar.

**Training**
- **Fokus-Ansicht** (Standard an): nur die aktuelle Übung bzw. der Supersatz ist offen, die anderen sind einzeilig („Schulterdrücken · 0/3 · 23,75 kg“). Fertig → die nächste klappt auf; antippen öffnet jede.
- **− / +** unter dem Satz, an dem du bist: Gewicht im Gewichtsschritt der Übung, Wiederholungen um 1, Haltezeit um 5 s. Tastatur nur, wenn du ins Feld tippst.
- **Große Pausenanzeige:** Pausenleiste antippen → Restzeit groß und „Als Nächstes: Bankdrücken · Satz 3 · 82,5 kg × 7“; danach „Pause seit 0:40 vorbei“.
- **Bildschirm anlassen** während eines Trainings (wo der Browser es kann, auf dem iPhone in der Home-Bildschirm-App ab iOS 18.4).
- **Assistierte Klimmzüge/Dips:** bei Körpergewichts-Übungen auch „−20“ (Unterstützung). Weniger Hilfe bei gleichen Wiederholungen zählt als Steigerung.

**Mehr – fünf Unterseiten**
- **Ziele** (Wochenziel, Ernährungsziele, Kalorien ausblenden, Kalorienziel) · **Training** (Pause, Ton, RIR, Fokus-Ansicht, Bildschirm) · **App** (Sprache, Design, Einheiten, Bereiche, Haptik, Start) · **Deine Daten** · **Hilfe & Über PFT**. Oben immer: „Letztes Backup: … · Jetzt sichern“.

**Essen**
- **Von gestern:** pro Mahlzeit oder der ganze Tag mit einem Tipp, danach Mengen änderbar (mit Rückgängig).
- **Schnell eintragen** nach Tageszeit sortiert (morgens zuerst Frühstück).
- **Nur kcal & Eiweiß** eintragen (Restaurant) – ohne Zutaten.
- **„Tag vollständig“** antippbar – verbessert die Kalorienschätzung und hat Vorrang vor der 50-%-Regel.
- **Quelle** bei Lebensmitteln: „PFT-Durchschnitt“, „Open Food Facts“ oder „eigene Angabe“. Passen beim eigenen Lebensmittel die kcal nicht zu den Makros (über 20 % daneben), weist PFT vor dem Speichern darauf hin (Alkohol, Ballaststoffe, Süßungsmittel) – ein zweiter Tipp speichert trotzdem.
- **Kalorienziel, das sich anpasst:** unter Ziele Abnehmen · Halten · Zunehmen mit Tempo. Aus der Schätzung (nur vollständige Tage) schlägt PFT höchstens einmal pro Woche ein neues Ziel vor, mit Begründung – **übernommen wird nur nach Bestätigung**. Grenzen: höchstens 20 % unter dem Bedarf, höchstens 0,7 % des Körpergewichts pro Woche, 1.200–5.000 kcal. Orientierung, keine medizinische Beratung.
- **Kalorien ausblenden** (unter Ziele): dann zeigt PFT nur Eiweiß und Mahlzeiten.

**Fortschritt → Kraft:** zuerst die Antwort („In 4 Wochen stärker bei 6 von 9 Übungen“ mit den drei größten Verbesserungen), dann die Übungen, danach Volumen-Diagramm und Kennzahlen. Erklärungen zu Tonnen und Reihenfolge hinter „?“.

**Ton:** Rot nur für Fehler, Löschen und echte Warnungen; Rückgänge sind grau – in der App und im PDF. „Kurze Einheit – zählt auch“ statt rotem −90 %. Über dem Kalorienziel neutral: „320 kcal über dem Ziel“.

**Import aus Hevy und Strong** (Mehr → Deine Daten → Aus anderer App importieren): CSV wählen → Vorschau (Trainings, Zeitraum, nicht erkannte Zeilen, unbekannte Spalten) → Übungen zuordnen (Vorschlag aus deutschen und englischen Namen, sonst „neu anlegen“) → importieren. Aufwärm-, Drop- und Fehlversuchssätze, RPE (→ RIR), lbs und kg, Dezimalkomma, Zeilenumbrüche in Feldern. Fehlt bei Strong die Gewichtseinheit, fragt PFT nach. **Doppelter Import verdoppelt nichts**, „Rückgängig“ entfernt den ganzen Import.

**Einheiten:** kg/lb und km/mi unter Mehr → App. Gespeichert wird immer kg und km – Umschalten ändert keine Daten, 100 lb bleiben beim erneuten Öffnen 100 lb. Scheibenrechner mit lb-Scheiben (45/35/25/10/5/2,5) und 45-lb-Stange; CSV, Berichte und PDF ziehen mit.

**Deine Daten:** kein Konto · keine Werbung · Daten nur auf diesem Gerät – ehrlich dazu: Suchbegriffe/Barcodes für Open Food Facts gehen an deren Server. **CSV jetzt als drei Dateien** (Training, Ernährung, Gewicht). **Alle Daten löschen** mit Backup-Angebot und Eingabe von LÖSCHEN.

**Technik:** „Neue Version – neu laden“, sobald ein Update bereitliegt – nie während eines Trainings oder einer offenen Mahlzeit. Getestet mit 1.700 Trainings und 8.000 Mahlzeiten: jeder Tab-Wechsel unter 50 ms. Bedienbar bei 200 % Zoom. Beispieldaten zeigen jetzt auch Wochenziel, Fokus-Ansicht und Kalorienziel (3 Wochen Mahlzeiten und Gewichte).

Backups ab 1.3 laden weiter (Format `version: 4`).

## Neu in 1.9.1 – Fehler und Datensicherheit

**Hochladen:** geändert sind `index.html`, `style.css`, `data.js`, `foods.js`, `views.js`, `app.js`, `pdf.js` (nur die Versionszeile), `sw.js` und `README.md` – am einfachsten wieder den ganzen Ordnerinhalt hochladen. Icons, Manifest, Schriften, Startbild und `zxing.min.js` sind unverändert; das Icon auf dem Home-Bildschirm muss nicht neu hinzugefügt werden.

**Backup laden – jetzt mit Vorschau und zwei Wegen**
- Vor dem Laden zeigt PFT, was im Backup steckt: Datum, App-Version, Trainings, Mahlzeiten, Gewichte, eigene Übungen.
- **Alles übernehmen** ersetzt Daten *und* Einstellungen (Pause, RIR, ausgeblendete Sportarten, gelöschte Übungen, Design, Haptik, Ziele, Notizen, Gewichtsschritte, Sprache, Startverhalten). Vorausgewählt, wenn die App noch leer ist – also auf einem neuen Handy. Bisher gewannen dort die Standardwerte, die Einstellungen aus dem Backup gingen verloren.
- **Zusammenführen** behält deine Einträge und Einstellungen und ergänzt, was fehlt (Einträge, Notizen, Namen, Gewichtsschritte, Ziele falls keine gesetzt). Vorausgewählt, wenn schon Daten da sind. Doppeltes Laden verdoppelt nichts.
- Vor „Alles übernehmen“ legt PFT den jetzigen Stand als **Sicherheitskopie** ab: „Rückgängig“ direkt im Hinweis und 7 Tage lang unter **Mehr → Deine Daten → Vorherigen Stand wiederherstellen**.
- Backups enthalten jetzt auch die **Sprache** (Format `version: 4`). Alte Backups ab 1.3 laden weiter; fehlt die Sprache, bleibt die aktuelle.
- Kaputte oder fremde Datei: klare Meldung, es wird nichts verändert.

**Nur ein aktiver Tab**
- Zwei offene Tabs haben sich gegenseitig überschrieben. Jetzt arbeitet PFT immer nur in einem Tab; ein zweiter zeigt „PFT ist in einem anderen Tab offen“ mit **Hier weitermachen**. Der alte Tab speichert dann erst fertig, der neue lädt frisch – auch ein laufendes Training. Ein inaktiver Tab schreibt nie.

**Essen: „mit“ wird verstanden**
- „Brötchen mit Käse“ sind jetzt zwei Zutaten, „halbes Brötchen mit Käse“ ein halbes Brötchen + eine Scheibe Käse, „Kaffee mit Hafermilch“ Kaffee + ein Schuss (30 ml), „200 g Reis mit 150 g Hähnchen“ beides mit eigener Menge. Echte Gerichte bleiben eins („Nudeln mit Pesto“, „Müsli mit Milch“, „Hähnchen mit Reis“).
- Kein Wort verschwindet mehr still: Ein übrig gebliebenes Lebensmittel („Brötchen Käse“) wird eine eigene Zeile, sonstige Wörter stehen klein darunter („Nicht berücksichtigt: barilla“).

**Kalorienbedarf genauer**
- Die Schätzung unter Fortschritt → Körper zählt **heute nie** mit und lässt lückenhafte Tage weg (unter 50 % des Medians). Sie zeigt eine **Spanne** und „aus 16 vollständigen Tagen“; unter 14 vollständigen Tagen steht „noch x Tage“. Auch die Ø-Kalorien in Berichten und PDF zählen nur vollständige Tage und nennen deren Zahl.

**Steigerungsvorschläge passender**
- **Gewichtsschritt pro Übung** (0,5 / 1 / 1,25 / 2 / 2,5 / 5 kg) im ⋯-Menü einer Übung. Vorgaben: Kniebeuge, Kreuzheben, RDL, Hip Thrust 5 · übrige Langhantel 2,5 · Kurzhantel 2 · Kabel/Maschine 2,5 · Seitheben 1. Latzug bekommt also +2,5 statt +5 kg.
- Wäre der Schritt größer als 10 %, schlägt PFT erst mehr Wiederholungen vor.
- **Nach einer Pause** ab 3 Wochen etwa 90 %, ab 8 Wochen etwa 80 % des letzten Gewichts („80 kg × 6–8 zum Reinkommen“).
- **Dreimal ohne Fortschritt** beim gleichen Gewicht: als Option „10 % leichter und neu aufbauen“.
- Übungskarte und Übungsseite sagen dasselbe. Ein festes Ziel „8“ zeigt „× 8“ statt „× 8–8“.

**Training beenden und verwerfen**
- Sind noch Sätze offen: „Noch 14 Sätze offen“ mit **Weiter trainieren** oder **Trotzdem beenden**. Alles abgehakt: speichert ohne Nachfrage.
- Nach **Verwerfen** 10 Sekunden „Rückgängig“ – alle Sätze und die Startzeit kommen zurück.

**Belastung: beschreiben statt vorhersagen**
- Bei einem großen Sprung steht jetzt „deutlich mehr, als du gewohnt bist – achte darauf, wie du dich fühlst“; aus „grüner Bereich“ wird „üblicher Bereich“. „Gönn dir Ruhe“ kommt nur noch mit einem zweiten Signal (schwächere Leistung, kein Ruhetag, lange Serie). Auch im PDF.

**Lesbarkeit und Bedienung**
- Hell-Modus: Volt nur noch als Fläche, Text in dunklerem Grün; Grün/Rot für Text dunkler (mind. 4,5 : 1). Dunkel-Modus: Kürzel in den Abzeichen heller.
- Größere Tippflächen (mind. 44 × 44 px, unsichtbar, gleiches Aussehen) für Satznummer, Abhaken, Datumspfeile, Filter-Chips, Umschalter, „Vollbild“, „Verlauf ›“, Logo-Balken, kleine Knöpfe.
- Lange Namen mit „Beispiel“-/„PR“-Marke laufen nicht mehr über den Rand; die Marke bleibt sichtbar.

## Neu in 1.9.0

**Hochladen:** diesmal **den ganzen Ordnerinhalt** hochladen – geändert sind `index.html`, `style.css`, `data.js`, `foods.js` (viele neue Gerichte), `views.js`, `app.js`, `pdf.js`, `sw.js`, `manifest.webmanifest`, `README.md`, `NATIVE-APP.md` und **alle Icons** in `icons/`. Schriften, Startbild und `zxing.min.js` sind unverändert. **Neues Icon auf dem Home-Bildschirm:** iOS übernimmt es erst, wenn du PFT vom Home-Bildschirm löschst und neu hinzufügst – vorher unbedingt **Mehr → Backup sichern** (danach Backup laden).

**Neues Design „Indigo + Volt“ – wieder mit der Farbformel**
- **Indigo** (#4E64F2) ist die Hauptfarbe (Links, Diagramme, Auswahl, Kalender), **Volt** (#84F230, Indigo − 137,5°) der Akzent fürs Wichtigste (Hauptknöpfe, aktiver Tab, Rekorde, laufende Uhr). Dazu helles Indigo (#8F97CF) und dunkles Indigo (#0E1545); 60 % neutral · 30 % Indigo · 10 % Volt. Sportarten, Muskelgruppen, Mahlzeiten und Makros haben neue Farben aus derselben Formel (Eiweiß Blau, Fett Orange, Kohlenhydrate Gelb, Ernährung Mint).
- **Hell oder Dunkel:** unter **Mehr → Darstellung** „Automatisch (wie iPhone)“, „Hell“ oder „Dunkel“. Standard ist Automatisch. Im hellen Modus bleiben die Farben, nur Hintergrund und Flächen werden hell; Statusleiste und Startfarbe passen sich beim nächsten Öffnen an.
- **Oben nichts mehr verschwommen:** der Bereich unter der Statusleiste ist jetzt eine ruhige, feste Fläche statt Unschärfe; auch Tab-Leiste und Live-Leiste sind ohne Weichzeichner.

**Neues Logo mit Live-Balken**
- Neues App-Icon im Raster des PFM-Icons (gleiche Größen, Abstände und Strichstärke): **P · F · T** auf Indigo – das P mit Fortschrittsring, der T-Balken in Volt, darunter zwei Balken: **Volt für Training, Mint für Ernährung**.
- In der App sind die zwei Balken **live** – auf dem Startbildschirm (sie füllen sich beim Öffnen) und oben auf „Heute“: Der Volt-Balken ist voll, sobald heute ein Training eingetragen ist (halb, solange eins läuft). Der Mint-Balken zeigt die heute gegessenen kcal gegen dein Kalorienziel (ohne Ziel: voll, sobald etwas eingetragen ist). Antippen der Balken auf „Heute“ zeigt die Werte. Das Icon auf dem Home-Bildschirm selbst kann iOS nicht live ändern – dafür ist später ein iPhone-Widget gedacht (siehe NATIVE-APP.md).

**Übungen aufräumen – Wischen zum Löschen**
- Im **Übungspool** eine Übung von rechts nach links ziehen → rechts erscheint ein roter **Löschen**-Knopf; ganz durchziehen löscht sofort. Das geht jetzt auch bei den **vorinstallierten Übungen**. Danach kurz **Rückgängig** im Hinweis.
- Gelöschte vorinstallierte Übungen verschwinden aus Pool und Auswahl, dein **Verlauf bleibt komplett** erhalten. Unten im Pool unter **„Gelöschte Übungen“** holst du jede mit einem Tipp zurück. Eigene, nie benutzte Übungen werden ganz entfernt.

**Viel mehr Gerichte und Zutaten**
- Rund **400 neue Einträge** (jetzt über 870): Pizzen (z. B. Pizza Amatriciana, Prosciutto e Funghi, Diavola), Pasta, **Soßen** (z. B. Pilzrahmsoße, Jägersoße, Hollandaise, Pesto), deutsche, türkische, griechische, asiatische, amerikanische und spanische Küche, Frühstück, Salate, Brot, Beilagen, Gemüse, Obst, Milchprodukte, Süßes, Getränke und Sport-Snacks. Werte sind Durchschnitte typischer Rezepte pro 100 g.
- Spezifisches gewinnt: „Pilzrahmsoße“ findet jetzt die Pilzrahmsoße statt einer allgemeinen Bratensoße, „Pizza Amatriciana“ die Amatriciana statt Margherita. Tippfehler werden weiter erkannt. Bereits gespeicherte Mahlzeiten behalten ihre kcal.

Backups aus 1.3 bis 1.8 laden weiter.

## Neu in 1.8.1

**Hochladen:** geändert sind `index.html`, `style.css`, `views.js`, `sw.js` und `README.md` (dazu die Versionszeile in `data.js`, `foods.js`, `app.js` und `pdf.js`) – am einfachsten wieder den ganzen Ordnerinhalt hochladen. Icons, Manifest und alles andere sind unverändert, das Icon auf dem Home-Bildschirm muss diesmal nicht neu hinzugefügt werden.

- **Neuer Claim: „Push Further Today“** – auf dem Startbildschirm und unter dem PFT-Logo auf „Heute“, statt „Personal Fitness Tracker“. Die Anfangsbuchstaben P · F · T sind hervorgehoben, das F gelb wie im Logo. Der Claim bleibt in beiden Sprachen englisch; der App-Name (Home-Bildschirm, Titel) bleibt „PFT – Personal Fitness Tracker“.

## Neu in 1.8.0

**Hochladen:** diesmal **den ganzen Ordnerinhalt** hochladen – geändert sind `index.html`, `style.css`, `data.js`, `foods.js` (nur die Versionszeile), `views.js`, `app.js`, `pdf.js`, `sw.js`, `manifest.webmanifest`, `README.md` und die **Icons** (`icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png`). Neu ist `icons/icon-1024.png` (für die spätere App-Store-Version) und `NATIVE-APP.md` (Anleitung Xcode/App Store). `zxing.min.js`, Schriften und Startbild sind unverändert. **Das neue Icon auf dem Home-Bildschirm:** iOS übernimmt es erst, wenn du PFT vom Home-Bildschirm löschst und neu hinzufügst – vorher unbedingt **Mehr → Backup sichern**, denn mit dem Löschen sind die Daten der Web-App weg (danach Backup laden).

**Neues Design – Farbformel „goldener Schnitt“**
- **Petrol** (#249CB2) ist die Hauptfarbe: Links, Hinweise, Diagramme, ausgewählte Chips und Tage, Kalender. **Gelb** (#F2D830, Hauptfarbe − 137,5°) bleibt der Akzent für das Wichtigste: Hauptknöpfe, aktiver Tab, Rekorde, laufende Uhr. Dazu helles Petrol (#8FC4CF) und dunkles Petrol (#0E3C45); Hintergründe und Grautöne sind leicht petrol getönt. Verteilung 60 % neutral · 30 % Petrol · 10 % Gelb.
- Sportarten, Muskelgruppen, Mahlzeiten und Makros bekommen Farben aus derselben Formel (immer 137,5° weiter) – sie passen zusammen und sind gut unterscheidbar. Eiweiß ist jetzt überall Blau, Fett Lachs, Kohlenhydrate Bernstein.
- **Neues App-Icon** (dunkles Petrol, P·F·T mit gelbem F, Hantel) und Statusleiste/Startfarbe im neuen Ton.

**Bedienung – weicher und schneller**
- **Haptik:** leichtes Ticken beim Abhaken eines Satzes, Tab-Wechsel, Auswahl-Chips, Rekorden, Speichern und beim Wischen zurück. Auf dem iPhone in Safari ab iOS 18, in der späteren App über die Taptic Engine. Abschaltbar unter **Mehr → Haptisches Feedback**.
- **Tab nochmal antippen = einen Schritt zurück:** Bist du in einem Tab tiefer drin (z. B. Fortschritt → Übung → Training), bringt dich jeder Tipp auf den Tab eine Ebene zurück; ganz oben scrollt er an den Anfang.
- **Zurück zum Tab, von dem du kamst:** Öffnest du z. B. einen Bericht von „Heute“ aus, führt Zurück (Pfeil, Wischen oder Tab) wieder zu „Heute“.
- **Wischen von links nach rechts** geht eine Ebene zurück – jetzt auch aus der Bildschirmmitte, mit weniger Kraft und schräger, der vorige Bildschirm ist darunter sichtbar. Ein schneller kurzer Wisch reicht.
- **Knöpfe geben nach:** alles Antippbare federt unter dem Finger leicht ein und wieder zurück; Zurück gleitet von links herein, Vor von rechts.
- **Inhalte erscheinen beim Scrollen:** Auf einem neuen Bildschirm bauen sich die Blöcke nacheinander auf, weiter unten liegende gleiten beim Scrollen herein; lange Listen Zeile für Zeile. Wird derselbe Bildschirm neu gezeichnet (Filter, Satz abgehakt), steht alles sofort da. Mit „Bewegung reduzieren“ in iOS aus.

**Berichte – mehr Auswertung**
- **Rhythmus:** Ø Trainingstage pro Woche, aktive Tage, längste Serie und längste Pause, Tageszeit („meist abends“). **Trainingskalender:** beim Monat ein Kalenderblatt mit Punkten je Sportart, bei längeren Zeiträumen ein Jahresraster – je heller, desto mehr Belastung. Dazu **Einheiten pro Wochentag** mit deinem stärksten Tag in Gelb.
- **Kraftkurven:** deine drei häufigsten Übungen (möglichst aus verschiedenen Muskelgruppen) als Kurve über den Zeitraum – bereinigt um die Reihenfolge, mit gestrichelter Trendlinie, Veränderung in % und pro Woche (z. B. „+1,1 kg pro Woche“).
- **Balance Drücken · Ziehen · Beine · Rumpf:** ein Balken mit den Anteilen, das Verhältnis Drücken : Ziehen und eine klare Empfehlung, z. B. „Ziehen kommt zu kurz – rund 10 Sätze Rücken oder Bizeps mehr pro Woche“ oder „Beine kommen zu kurz“. Steht auch unter „Zu beachten“ / „Gut gelaufen“.
- **Werte antippen:** jeder Balken, Punkt und Kalendertag zeigt beim Antippen ein Etikett mit den Zahlen (Tag, Training, Dauer, kcal und Makros, Vergleichswert …).
- In der Zusammenfassung steht dein häufigster Trainingstag und die Tageszeit.
- **PDF:** der ausführliche Bericht enthält Balance, Rhythmus (Kalender + Wochentage) und die Kraftkurven. Pfeile (→, ↑, ↓) werden im PDF jetzt richtig gedruckt (vorher „?“).

**Vorbereitet für die echte iPhone-App**
- Läuft PFT später in Xcode als App (Capacitor), erkennt es das: Backup, CSV und PDF gehen über das iOS-Teilen-Menü (Dateien, AirDrop, Mail), die Haptik über die Taptic Engine, der Hinweis „Nur im Browser“ verschwindet. Anleitung und App-Store-Infos: **NATIVE-APP.md**.

Backups aus 1.3 bis 1.7 laden weiter.

## Neu in 1.7.0

**Hochladen:** geändert sind `index.html`, `style.css`, `data.js`, `foods.js`, `views.js`, `app.js`, `sw.js` und `README.md`. **Neu ist `pdf.js`** (der PDF-Export) – unbedingt mit hochladen, neben `index.html`. Am einfachsten wieder den ganzen Ordnerinhalt hochladen. `manifest.webmanifest`, `zxing.min.js`, Icons, Schriften und Startbild sind unverändert.

**Berichte – neu gebaut, wie in PFM**
- **Zeitraum frei wählbar:** Monat, Quartal, Halbjahr, Jahr – oder **Frei** mit Von/Bis bzw. Schnellwahl (letzte 7, 30, 90 Tage, 6 Wochen, dieses Jahr). Verglichen wird mit dem Zeitraum davor oder dem Vorjahr.
- **Als Story:** große Szenen, die sich beim Scrollen aufbauen – Trainingszeit, **Belastung & Erholung**, Vergleich, **wo du stärker wurdest**, Sportarten und harte Sätze pro Muskelgruppe (mit 10–20-Sätze-Band), **was du gegessen hast** (Ø kcal und Eiweiß pro Tag, Eiweiß pro kg, Makro-Verteilung, Kalorien pro Tag mit Ziellinie), Körpergewicht, „Zu beachten“ / „Gut gelaufen“ und am Ende die Diagramme (Trainingszeit und Volumen pro Woche bzw. Monat). Umschalter **Kurz · Ausführlich** (mit allen Tabellen).
- **Belastung & Erholung:** Belastung = Minuten × Anstrengung (RPE, RIR oder ein typischer Wert). Verglichen werden die letzten 7 Tage mit deinem 4-Wochen-Schnitt (grüner Bereich 0,8–1,3), dazu Ruhetage, Serien ohne Pause, ob deine Übungen besser oder schlechter werden (bereinigt um die Reihenfolge), Sätze pro Muskelgruppe, Eiweiß und Kalorien. Daraus eine klare Aussage: **Weitermachen**, **Auf Erholung achten** oder **Gönn dir Ruhe** – eine Orientierung, keine medizinische Beratung.
- **PDF-Export** wie in PFM: hell (Drucklook) oder dunkel (App-Design), Kurzbericht oder ausführlicher Bericht mit Deckblatt, Inhaltsverzeichnis, Kapiteln, Tabellen und allen Trainings im Anhang. Auf dem iPhone über „Teilen“ in Dateien sichern, mailen oder drucken. Funktioniert auch offline.

**Essen**
- **Portion mit beliebigem Faktor:** Im Mahlzeiten-Editor steht der Faktor jetzt in einem Feld – z. B. 1,15 eintippen; − / + springen weiter in den üblichen Schritten.
- **Tippfehler werden verziehen:** „Hänchenbrust“, „Bananne“, „chiken breast“, „Brokoli“ werden erkannt. Marken wie „Barilla“ oder „Rewe“ stören nicht mehr („Barilla Tomato sauce“ → Tomatensoße).
- **„Meintest du …“:** Wird etwas nicht erkannt, schlägt PFT bis zu drei ähnliche Lebensmittel vor – antippen, fertig. Auch in der Suche und in der Auswahl.
- **31 neue Gerichte und Süßes**, z. B. Baklava, Künefe, Pizza Funghi/Tonno/Hawaii/Prosciutto/Quattro Formaggi/Diavola/Vegetaria, Calzone, Lahmacun, Pide, Börek, Gyoza, Frühlingsrollen, Butter Chicken, Fish & Chips, Panna Cotta, Kaiserschmarrn, Churros, Bubble Tea, Overnight Oats, Sugo und Bolognesesoße.

**Training**
- **Übungen per langem Druck verschieben:** Übungsnamen kurz gedrückt halten – alle Karten klappen zusammen – und nach oben oder unten ziehen. Antippen öffnet weiter das Menü.
- **Die Zeit bleibt im Bild:** Zeit, Sätze und Volumen stehen in einer Leiste, die beim Scrollen oben stehen bleibt.
- **„t“ beim Volumen erklärt:** t = Tonnen (1 t = 1.000 kg) – der Hinweis steht jetzt unter dem Diagramm.

## Neu in 1.6.0

**Hochladen:** geändert sind `index.html`, `style.css`, `data.js`, `foods.js` (nur die Versionszeile), `views.js`, `app.js`, `sw.js` und `README.md` – am einfachsten wieder den ganzen Ordnerinhalt hochladen. `manifest.webmanifest`, `zxing.min.js`, Icons, Schriften und Startbild sind unverändert.

- **Übungen nach Muskelgruppe:** Fortschritt → Kraft hat über der Übungsliste Filter-Chips (Alle · Brust · Rücken · …, mit Anzahl). Eine Gruppe antippen zeigt alle ihre Übungen, nochmal antippen oder „Alle“ hebt den Filter auf.
- **Fortschritt bereinigt um die Reihenfolge:** Wer Bankdrücken nach Butterfly macht, schafft weniger – das ist keine Verschlechterung. PFT rechnet jetzt zu jedem Training aus, wie viele harte Sätze vorher die gleichen Muskeln belastet haben (voll für dieselbe Muskelgruppe, etwa halb für mithelfende Muskeln wie Schultern und Trizeps beim Bankdrücken, wenig für den Rest), und schätzt daraus die Ermüdung (etwa 2 % nach einem Satz, 9 % nach sechs, höchstens 15 %). **Bereinigt** heißt: so gerechnet, als hättest du die Übung an ihrer üblichen Stelle gemacht.
  - Übungsliste: Umschalter **Echt · Bereinigt** (Standard: bereinigt, wird gemerkt). „≈“ markiert Werte, die die Reihenfolge verändert hat; auch der 12-Wochen-Trend rechnet dann bereinigt.
  - Übungsansicht: echter Wert groß, darunter der bereinigte; im Chart eine gepunktete Linie, wo die Reihenfolge etwas verändert hat. Karte **Reihenfolge**: an welcher Stelle die Übung zuletzt war, was davor kam, echt vs. bereinigt – und „Wie wird bereinigt?“. Im Verlauf steht die Stelle, wenn sie von der üblichen abweicht („3. Übung“).
  - Wie stark dich die Reihenfolge bremst, lernt PFT aus deinen eigenen Trainings (persönlicher Faktor, startet beim Standard).
  - Rekorde und Bestwerte bleiben echt.
- **Im Training:** Steht eine Übung heute später als letztes Mal, sagt die Karte z. B. „Heute später dran als letztes Mal (nach Butterfly) – ca. 1 Wdh. weniger ist normal.“, steht sie früher: „da ist eher mehr drin“.
- PFT merkt sich jetzt, wann du den ersten Satz jeder Übung abhakst. So zählt die echte Reihenfolge, auch wenn du die Liste nicht umsortierst. Bei älteren Trainings gilt die Reihenfolge der Liste.
- Backups aus 1.3 bis 1.5 laden weiter.

## Neu in 1.5.0

**Hochladen:** geändert sind `index.html`, `style.css`, `data.js`, `foods.js`, `views.js`, `app.js`, `sw.js` und `README.md` – am einfachsten wieder den ganzen Ordnerinhalt hochladen. `manifest.webmanifest`, `zxing.min.js`, Icons, Schriften und Startbild sind unverändert.

**Fehler behoben**
- **Speichern ohne Datenverlust:** Jeder gespeicherte Stand trägt jetzt einen Zeitstempel. Beim Start liest PFT IndexedDB *und* den Notfall-Speicher (localStorage) und nimmt den neueren Stand – bisher konnte nach einem fehlgeschlagenen Speichern beim nächsten Start ein älterer Stand zurückkommen. Nach einem Fehlschlag versucht PFT beim nächsten Speichern wieder IndexedDB. Kann IndexedDB beim Start gar nicht gelesen werden, werden die neuen Einträge später zusammengeführt statt überschrieben.
- **Heute bei laufendem Training:** Statt Hinweis *und* Knopf gibt es nur noch den großen Knopf „▶ Weiter · 0:42“ mit laufender Uhr.
- **Berichte:** Das Eiweißziel aus dem Körpergewicht rechnet für vergangene Zeiträume mit dem Gewicht des jeweiligen Tages, nicht mit dem heutigen.

**Übersichtlicher**
- **Heute** zeigt höchstens einen Hinweis: neuer Bericht vor fälligem Backup vor Rekorden der Woche – der nächste erscheint, wenn der vorherige erledigt ist.
- **Übungskarte:** Die Zeile „Letztes Mal (Datum): …“ ist weg (das zeigt schon die Spalte „Vorher“); das Datum steht klein in der Heute-Zeile: „Heute 82,5 kg × 6–8 · letztes Mal 3. Nov.“.
- **Essen:** „Meine Mahlzeiten“ und „Nochmal?“ sind jetzt ein Abschnitt **Schnell eintragen** (bis zu 5 eigene ★ + 3 zuletzt gegessene, je „+ Heute“). Die kcal-/Eiweiß-Grafik liegt aufklappbar unten unter „Verlauf 14/30 Tage“.
- **Eiweißziel** stellst du nur noch unter Mehr → Tagesziele ein; Fortschritt → Körper zeigt den Wert (z. B. „180 g (2 g × 90 kg)“) mit „ändern ›“.
- **Fortschritt → Kraft** hat einen Abschnitt **Skills** mit allen Calisthenics-Skills, die schon Einträge haben (Stufenleiter, aktuelle Stufe, Bestwert).
- Beim allerersten Start wählt PFT Deutsch, wenn das Handy auf Deutsch steht, sonst Englisch. Texte sagen überall „Mehr“ statt „Einstellungen“.

**Mehr fürs Training**
- **Notiz pro Übung** (⋯ → Notiz), z. B. „Sitz Stufe 4, enger Griff“ – steht grau unter dem Übungsnamen in jedem Training und ist in der Übungsansicht änderbar.
- **Vergleich nach dem Training:** „Im Vergleich zum letzten Mal“ (gleicher Workout-Plan, sonst gleiche Sportart) mit Volumen ±%, Dauer, harten Sätzen, erreichten „Heute“-Zielen (x von y Übungen) und neuen Rekorden.
- **Monatskalender im Verlauf** mit farbigen Punkten je Sportart; Tag antippen zeigt nur diesen Tag, nochmal antippen hebt den Filter auf.
- **RIR (Wiederholungen in Reserve), optional:** Mehr → Pausen-Timer → „RIR erfassen“. Dann gibt es pro Satz ein kleines RIR-Feld (antippen → 0–4). Steht im Verlauf und in der CSV.
- **Scheibenrechner:** ⋯ an einer kg-Übung → „Scheiben berechnen“. Zielgewicht ist mit dem aktuellen Satz vorbelegt, Stange 20/15/10 kg oder ohne → Scheiben pro Seite aus 25/20/15/10/5/2,5/1,25 kg, mit Bild.
- CSV-Export mit RIR und Übungsnotiz. Notizen und RIR sind im Backup; Backups aus 1.3 und 1.4 laden weiter.

## Neu in 1.4.1

- **Barcode-Scanner auf dem iPhone repariert:** Der Barcode-Leser liegt jetzt als `zxing.min.js` direkt neben `index.html` (kein Unterordner mehr – der Ordner `vendor` aus 1.4.0 war beim Hochladen nicht mit auf GitHub gelandet, deshalb blieb die Kamera nach dem Erlauben aus). Er wird ein paar Sekunden nach dem Start im Hintergrund geladen, damit der erste Scan schnell ist und danach auch offline klappt.
- Kamera-Start robuster: höhere Auflösung für schärfere Codes, kein Hängenbleiben beim Videostart, „Kamerabild bleibt schwarz? Einmal antippen“, Hinweis wenn die Kamera von einer anderen App beendet wird, „Neu scannen“ nach einem Ladeproblem.
- Fehlt die Datei auf dem Server, sagt PFT das jetzt genau so („Datei zxing.min.js fehlt“) statt „bist du online?“.

## Neu in 1.4.0

**Bedienung**
- **Tab-Leiste unten:** Heute · Training · Essen · Fortschritt · Mehr. Jeder Tab merkt sich, wo du warst; den aktiven Tab nochmal antippen → zurück zu seinem Anfang. Im laufenden Training und im Mahlzeit-Editor ist die Leiste ausgeblendet.
- **Heute:** zwei große Knöpfe **Training** und **Mahlzeit**, darunter „Als Nächstes“, heute gegessen, Gewicht, letztes Training und die Woche. Hyrox, Fußball und Sonstiges stehen nicht mehr im Hauptmenü – sie sind über **Training starten → Andere Sportarten** und im Tab Training erreichbar.
- **Sportarten ausblenden:** Mehr → „Sportarten in der App“ – Laufen, Hyrox, Fußball (und Sonstiges) abwählen. Sie verschwinden aus Training und Start-Menü, die Einträge bleiben und zählen weiter in Verlauf und Berichten.
- **Fortschritt** bündelt Kraft, Körper, Verlauf und Berichte. **Mehr** enthält nur noch Einstellungen (Sprache, Sportarten, Pausen-Timer, Tagesziele, Daten, Startverhalten); Lebensmittel sind unter Essen, der Verlauf unter Fortschritt.
- **Nichts geht mehr aus Versehen verloren:** Wer ein altes Training bearbeitet oder eine Mahlzeit nicht gespeichert hat und zurückgeht, wird gefragt (Speichern · Verwerfen · Weiter bearbeiten). Im Live-Training und im Mahlzeit-Editor geht Zurückwischen nur noch vom linken Rand.

**Training**
- **„Heute: …“ in jeder Übungskarte:** der Steigerungsvorschlag direkt im Training, z. B. „Heute 82,5 kg × 6–8 – letztes Mal alle Sätze mit 8 Wdh.“ oder „10 kg × 12 · 12 – eine Wdh. mehr pro Satz“. Bei Skills: mehr Sekunden/Wdh. oder die nächste Stufe.
- **Pause pro Übung:** ⏱-Knopf in der Übungskarte und im Workout-Plan, z. B. 3:00 für Kniebeugen, 1:00 für Seitheben. Wird im Plan gespeichert und für die Übung gemerkt; sonst gilt die Standard-Pause.
- **Supersätze:** ⋯ an einer Übung → „Supersatz mit nächster Übung“. Nach dem Satz der ersten Übung kein Timer, PFT springt zur zweiten; die Pause startet erst nach der letzten Übung des Supersatzes.
- **Dropsätze:** Nach einem abgehakten Arbeitssatz „+ Dropsatz – weniger Gewicht, direkt danach“. Vorschlag ca. 20 % weniger (oder was du letztes Mal als Dropsatz hattest). Dropsätze zählen ins Volumen, aber nicht als eigener Satz und nicht für Rekorde. Alternativ die Satznummer antippen: normal → Aufwärmen → Dropsatz.

**Körper & Ernährung**
- **Körpergewicht:** Fortschritt → Körper. Ein Eintrag pro Tag, Kurve mit Tageswerten und Ø 7 Tage, Veränderung über 4 Wochen und – wenn in den letzten 4 Wochen genug Mahlzeiten und Gewichte eingetragen sind – eine grobe Schätzung deines Kalorienbedarfs aus Essen + Gewichtstrend.
- **Eiweißziel aus dem Gewicht:** Mehr → Tagesziele → „Aus Körpergewicht“, z. B. 1,8 g pro kg → rechnet sich mit dem Ø der letzten 7 Tage automatisch mit.
- **Barcode scannen:** Kamera-Knopf neben der Suche in Lebensmittel, in der Zutaten-Auswahl, im Mahlzeit-Editor („Barcode scannen“), im eigenen Lebensmittel und als **Scannen** neben „Mahlzeit eintragen“. Den Code in den Rahmen halten – er wird von selbst erkannt. Oder die Nummer unten eintippen (Prüfziffer wird kontrolliert). PFT schaut zuerst in deinen eigenen Lebensmitteln nach, dann in Open Food Facts; nicht gefunden → Werte von der Packung eintragen, der Barcode wird mitgespeichert und beim nächsten Scan sofort erkannt. Auf dem iPhone fragt Safari beim ersten Scan nach der Kamera.
- Berichte zeigen jetzt auch **Ø Körpergewicht** und die Veränderung von der ersten bis zur letzten Woche; der CSV-Export enthält Satzart (Aufwärmen/Dropsatz), Supersätze und das Körpergewicht.

**Unter der Haube**
- **Speicher ohne Grenze:** Daten liegen jetzt in **IndexedDB** statt in einem großen localStorage-Eintrag (dort waren ca. 5 MB Schluss). Alte Daten werden beim ersten Start automatisch übernommen. Eingebaute Lebensmittel in Mahlzeiten werden nur noch als ID + Gramm gespeichert, die Nährwerte kommen beim Laden aus der Lebensmittelliste (eigene Lebensmittel behalten ihre Werte). PFT bittet den Browser außerdem, die Daten dauerhaft zu behalten. Ohne IndexedDB (manche private Modi) läuft alles wie bisher über localStorage.
- **Code aufgeteilt:** `index.html` (Gerüst), `style.css`, `data.js` (Texte, Übungen, Speicher), `foods.js` (Lebensmittel), `views.js` (Bildschirme, Charts), `app.js` (Bedienung, Scanner, Start). Der Barcode-Leser für iPhone (`zxing.min.js`, ZXing, Apache-2.0, Lizenz in `ZXING-LICENSE.txt`) wird beim ersten Scan bzw. kurz nach dem Start geladen und dann offline gehalten.

## Neu in 1.3.0

- **Berichte:** eigenes Menü (Kachel „Berichte“ im Hauptmenü) mit Monats-, Quartals-, Halbjahres- und Jahresberichten. Ein Bericht erscheint automatisch, sobald der Zeitraum vorbei ist – im Menü steht dann „Neuer Bericht“. Der laufende Zeitraum lässt sich jederzeit ansehen („läuft noch – Stand heute“, verglichen bis zum gleichen Tag).
  - **Das hast du geleistet:** Zusammenfassung in Sätzen (mehr/weniger Training, aktivster Monat seit …, Rekorde, neue Skill-Stufen, Laufkilometer, Ernährung).
  - **Überblick als Liste:** Einheiten, Trainingszeit, aktive Tage, Rekorde, Gym-Volumen, Sätze, Wiederholungen, Haltezeit, Läufe, km, Ø Pace, Hyrox, Fußball – jeweils mit Vergleichswert und ▲/▼ in Prozent.
  - **Vergleich wählbar:** Vormonat/-quartal/-halbjahr oder derselbe Zeitraum im Vorjahr; mit ‹ › durch die Zeiträume blättern.
  - **Grafisch:** kumulierte Linie (dieser vs. Vergleichszeitraum) und Balken pro Woche bzw. Monat – für Zeit, Einheiten, Volumen, Sätze oder km, antippen zum Ablesen.
  - **Kategorien:** Sportarten (Trainingszeit) und Muskelgruppen (harte Sätze) mit Vergleichsbalken.
  - **Steigerungen:** Bestwert je Übung (e1RM, bester Satz, längste Haltezeit) gegenüber dem Vergleichszeitraum, neue Stufen, neue Rekorde, Bestwerte beim Laufen, Ernährung im Schnitt.
- **Eigene Lebensmittel wie auf der Packung:** Energie (kcal oder kJ), Fett, davon gesättigte Fettsäuren, Kohlenhydrate, davon Zucker, Ballaststoffe, Eiweiß, Salz – wahlweise pro 100 g, pro 100 ml oder pro Portion (wird automatisch auf 100 g umgerechnet). Dazu Marke und Mengen (1 Stück, 1 Portion, 1 Packung = … g). Anlegen über Ernährung → „Eigenes Lebensmittel anlegen“, Lebensmittel → „Meine Lebensmittel“ oder direkt im Mahlzeit-Editor. Danach in jeder Mahlzeit einfach den Namen (oder Marke + Name) eintippen; Zucker, Ballaststoffe, Salz usw. werden angezeigt, wo sie bekannt sind.
- **Übungen direkt im Training ändern:** Übungsnamen oder ⋯ antippen → Übung tauschen (eingetragene Sätze bleiben), bearbeiten (Name, Muskelgruppe), Verlauf ansehen, verschieben oder entfernen (mit Rückgängig). Gleiches im Workout-Editor.
- Bessere Erkennung zusammengesetzter Wörter beim Eintippen, z. B. „erdnuss butter“, „protein riegel“, „vollkorn toast“.

## Neu in 1.2.0

- **Mengen anpassen:** Jede Zutat einer Mahlzeit hat jetzt − / + und ein Mengenfeld; die Einheit lässt sich umschalten (g ↔ Stück, Scheiben, EL, TL, Glas, Becher …). kcal, Eiweiß, Fett und Kohlenhydrate rechnen sich proportional mit. Dazu **Portion ×½ … ×4** für alle Zutaten auf einmal.
- **Meine Mahlzeiten:** Eine Mahlzeit mit „★ Als meine Mahlzeit speichern" ablegen (z. B. Porridge) und an jedem Tag mit **„+ Heute"** eintragen – oder antippen, Mengen anpassen und dann speichern. Verwalten unter Ernährung → Meine Mahlzeiten (Kurzbefehl `#mymeals`).
- **Viel mehr Lebensmittel:** ca. 450 eingebaut (neu u. a. Fisch & Meeresfrüchte, mehr Käse, Brot, Wurst, Obst, Gemüse, Getränke, Snacks, ~50 Gerichte).
- **Open Food Facts:** In Lebensmittel und in der Auswahl einer Zutat lassen sich Millionen Packungsprodukte suchen – per Name oder Barcode-Nummer. Treffer antippen → Werte prüfen → als eigenes Lebensmittel speichern. Braucht Internet; die Daten stammen von der Community (ODbL).
- Mahlzeiten aus 1.1 werden automatisch übernommen und sind danach ebenfalls anpassbar.

## Neu in 1.1.0

- **Sprache:** Englisch als Standard, umschaltbar auf Deutsch (Einstellungen → Language/Sprache). Die Wahl bleibt gespeichert.
- **Ernährung:** Zutaten frei eintippen, z. B. „eier 5 stk, brot 2 scheiben, 200g hähnchen" – PFT erkennt Lebensmittel und Mengen (g, ml, Stk, Scheiben, EL, TL, Glas, Tasse, Handvoll, Dose, Portion …, deutsch oder englisch) und zeigt kcal, Eiweiß, Fett und Kohlenhydrate in Gramm. Tagesübersicht, Verlauf als Chart, „Nochmal?" für wiederkehrende Mahlzeiten, eigene Lebensmittel von der Packung, optionale Tagesziele.
- **Calisthenics:** eigenes Menü mit Halte-Skills (Handstand, L-Sitz, Elbow Lever, Front/Back Lever, Planche, Human Flag …), dynamischen Skills (Muscle-up, Hüftaufschwung, HSPU, Dragon Flag, Pistol Squat …) und Grundübungen – jeweils mit Progressionsstufen, Haltezeiten bzw. Wiederholungen, Rekorden und Tipp für die nächste Stufe.
- **Wischen wie in PFM:** zurück jetzt vom linken Rand *und* von fast überall auf der Seite (nicht auf Charts, Eingabefeldern und Chip-Leisten).
- **Neues Startbild:** Turnring im Spotlight mit Magnesia-Wolke.
- Daten aus 1.0 werden automatisch übernommen.

## Was sonst drin ist

- **Gym-Training live loggen:** Sätze mit kg und Wiederholungen, „Vorher"-Werte vom letzten Mal, Aufwärm- und Dropsätze, Supersätze, Pausen-Timer pro Übung, Rekorde live.
- **Workouts bauen:** eigene Pläne mit Sätzen, Wdh.-Spanne und (bei Skills) Stufe.
- **Fortschritt grafisch:** e1RM, Gewicht, Volumen je Übung mit Rekordlinie, Antippen zum Ablesen, Vollbild mit „Abspielen"; Wochenvolumen, Sätze pro Muskelgruppe.
- **Laufen, Hyrox, Fußball, Sonstiges:** Dauer, Distanz, Pace, Art, Anstrengung, Tore/Vorlagen, Bestwerte.
- **Daten:** Backup als JSON, CSV-Export (Sätze, Mahlzeiten, Körpergewicht), Beispieldaten zum Ausprobieren.
