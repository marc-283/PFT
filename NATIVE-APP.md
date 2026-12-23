# PFT als echte iPhone-App (Xcode + Capacitor)

Stand: Dezember 2026 · passt zu PFT 2.2.0

## Kurz: Geht das mit dem App Store – und für Freunde?

**Ja.** PFT bleibt dabei eine Web-App: Capacitor packt deine Dateien in eine echte iOS-App mit nativem Rahmen. Der Code bleibt derselbe, du musst nichts neu schreiben. Seit 1.8 ist PFT vorbereitet (1.9 ergänzt die Statusleiste für Hell/Dunkel): Haptik über die Taptic Engine, Backup/CSV/PDF über das iOS-Teilen-Menü, kein „Nur im Browser“-Hinweis mehr.

| Weg | Kosten | Wer kann's nutzen | Haken |
|---|---|---|---|
| **Nur dein iPhone** (Xcode, „Personal Team“) | kostenlos | nur Geräte, die am Mac hängen | Signatur läuft nach **7 Tagen** ab → neu aus Xcode aufspielen; max. 3 Apps pro Gerät |
| **TestFlight** (für Freunde) | Apple Developer Program, **99 USD/Jahr** (in Euro ähnlich) | bis zu **10.000** Tester per E-Mail oder öffentlichem Link | erste Version muss durch eine kurze Beta-Prüfung; jede hochgeladene Version läuft **90 Tage** → spätestens alle 3 Monate neu hochladen |
| **App Store** (öffentlich) | dieselbe Mitgliedschaft | alle | volle App-Prüfung (siehe unten) |

**Meine Empfehlung:** Erst auf deinem iPhone testen (kostenlos), dann mit Mitgliedschaft über **TestFlight** an Freunde – das ist der einfachste Weg und braucht keine Store-Seite. Den öffentlichen App Store erst angehen, wenn's rund läuft.

### Was die App-Prüfung sehen will (öffentlicher Store)

- **Richtlinie 4.2 „Minimum Functionality“:** Apps, die nur eine Website verpacken, werden abgelehnt. PFT ist kein Website-Klon – es läuft offline, speichert lokal, hat Barcode-Scanner, PDF-Export und Haptik. Je mehr „App-Gefühl“, desto sicherer. Gute nächste native Extras: **Mitteilung, wenn die Satzpause vorbei ist** (auch bei gesperrtem Bildschirm), **Apple Health** (Gewicht/Workouts), ein **Widget** fürs Training.
- **Datenschutzerklärung (URL) ist Pflicht** – eine einfache Seite auf GitHub Pages reicht: „PFT speichert alle Daten nur auf deinem Gerät, sendet nichts, keine Konten, keine Werbung, keine Analyse.“ In App Store Connect bei „App-Datenschutz“ dann **„Keine Daten erfasst“**.
- **EU / Digital Services Act:** In App Store Connect musst du angeben, ob du „Händler“ (Trader) bist. Wer mit der App kein Geld verdient (kostenlos, keine In-App-Käufe), kreuzt in der Regel „kein Händler“ an – dann wird keine Adresse veröffentlicht. Das musst du selbst einschätzen; ich bin kein Anwalt.
- **Gesundheit:** Die Belastungs-Einschätzung ist als „Orientierung, keine medizinische Beratung“ gekennzeichnet – so lassen.
- **Name:** „PFT“ allein ist vielleicht vergeben. Store-Name z. B. „PFT – Fitness Tracker“; auf dem Home-Bildschirm darf trotzdem „PFT“ stehen.
- **Bildrechte:** Fürs Startbild nur eigene Fotos oder frei lizenzierte (z. B. Pexels) nehmen; Marken-Schriftzüge (z. B. HYROX auf Hantelscheiben) nicht groß im Bild.
- **Verschlüsselung:** PFT nutzt keine eigene Verschlüsselung → in `Info.plist` `ITSAppUsesNonExemptEncryption` = `NO`, dann fragt App Store Connect nicht bei jedem Upload.

### Deine Daten mitnehmen

Die Web-App (Home-Bildschirm/Safari) und die echte App haben **getrennte Speicher**. Also:
1. In der Web-App: **Mehr → Backup sichern** (in Dateien oder per AirDrop).
2. In der echten App: **Mehr → Backup laden** und die Datei wählen.

Lösch die Web-App erst, wenn in der echten App alles da ist.

---

## Schritt für Schritt (Mac)

**Du brauchst:** Mac mit aktuellem **Xcode** (Mac App Store), **Node.js LTS** (nodejs.org), dein iPhone mit Kabel, deine Apple-ID.

### 1 · Projekt anlegen (Terminal)

```bash
mkdir ~/pft-app && cd ~/pft-app
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/haptics @capacitor/filesystem @capacitor/share @capacitor/status-bar
npx cap init PFT de.DEINNAME.pft --web-dir www
```

`de.DEINNAME.pft` ist die **Bundle-ID** – weltweit eindeutig und später nicht mehr änderbar. Nimm z. B. `de.marcmustermann.pft`.

### 2 · PFT-Dateien hinein

Ordner `www` anlegen und den **kompletten Inhalt** des PFT-Ordners hineinkopieren (`index.html`, alle `.js` inkl. `pdf.js` und `import.js`, `style.css`, `manifest.webmanifest`, `icons/`, `fonts/`, `splash.jpg` …).

`capacitor.config.json` so ergänzen:

```json
{
  "appId": "de.DEINNAME.pft",
  "appName": "PFT",
  "webDir": "www",
  "backgroundColor": "#07080A",
  "ios": { "contentInset": "never", "backgroundColor": "#07080A" }
}
```

### 3 · iOS-Projekt erzeugen und öffnen

```bash
npx cap add ios
npx cap sync ios
npx cap open ios
```

### 4 · In Xcode einstellen

1. Links **App** anklicken → Reiter **Signing & Capabilities** → **Team**: deine Apple-ID („Personal Team“) bzw. später dein bezahltes Team. Bundle Identifier prüfen.
2. Reiter **Info** → mit „+“ hinzufügen:
   - **Privacy – Camera Usage Description**: „PFT nutzt die Kamera, um Barcodes von Lebensmitteln zu scannen.“
   - **App Uses Non-Exempt Encryption**: `NO`
   - Statusleiste: nichts einstellen – PFT schaltet sie selbst um (dunkle Schrift im hellen Design, helle im dunklen), über das Plugin `@capacitor/status-bar`.
3. **Assets → AppIcon**: `www/icons/icon-1024.png` hineinziehen (eine Größe reicht, Xcode macht den Rest).
4. Unter **General → Minimum Deployments** iOS 16 oder neuer.

### 5 · Auf dein iPhone

1. iPhone: **Einstellungen → Datenschutz & Sicherheit → Entwicklermodus** an (Neustart).
2. iPhone per Kabel an den Mac, oben in Xcode als Ziel wählen, **▶ Run**.
3. Beim ersten Mal mit kostenloser Apple-ID: **Einstellungen → Allgemein → VPN & Geräteverwaltung** → deinem Entwicklerzertifikat vertrauen.
4. In der App testen: Satz abhaken (tickt es?), Mehr → Backup sichern (kommt das Teilen-Menü?), Bericht → PDF, Barcode scannen.

### 6 · Neue PFT-Version einspielen

Neue Dateien nach `www/` kopieren, dann:

```bash
npx cap sync ios
```

und in Xcode wieder **▶ Run** (bzw. für TestFlight neu archivieren). Wichtig: Die echte App aktualisiert sich **nicht** mehr automatisch über GitHub Pages – Updates kommen nur mit einem neuen Build.

---

## Später: Widget mit den Live-Balken

Das App-Icon selbst kann iOS nicht live ändern (alternative Icons sind fest eingebaut, und iOS zeigt bei jedem Wechsel einen Hinweis). Der übliche Weg ist ein **Widget auf dem Home-Bildschirm** – das geht nur mit der echten App aus Xcode, nicht mit der Web-App:

1. In Xcode: **File → New → Target → Widget Extension** (SwiftUI). Das Widget zeigt das PFT-Logo mit den zwei Balken: Volt = heute trainiert, Mint = kcal heute / Ziel – genau wie oben auf „Heute“.
2. App und Widget teilen sich die Werte über eine **App Group** (Signing & Capabilities → + App Groups, z. B. `group.de.deinname.pft`).
3. Eine kleine native Brücke schreibt nach jedem Speichern die zwei Werte (Training 0/½/1, Ernährung 0–1) in die gemeinsamen Einstellungen der App Group und ruft `WidgetCenter.shared.reloadAllTimelines()` auf. Die Werte berechnet PFT schon heute (`logoNow()` in `views.js`).

Sag Bescheid, wenn die App in Xcode läuft – dann baue ich Widget und Brücke dazu.

---

## Für Freunde: TestFlight

1. **Apple Developer Program** beitreten (developer.apple.com/programs, als Einzelperson, 99 USD/Jahr). In Xcode danach das bezahlte Team wählen.
2. **App Store Connect → Apps → „+“ → Neue App**: Plattform iOS, Name, Sprache Deutsch, deine Bundle-ID, SKU (z. B. `pft`).
3. Xcode: Ziel **Any iOS Device** → **Product → Archive** → **Distribute App → App Store Connect → Upload**.
4. App Store Connect → **TestFlight**: Beta-Beschreibung, Kontakt-E-Mail, Infos für die Beta-Prüfung ausfüllen; **externe Gruppe** anlegen, Build hinzufügen → wird geprüft (meist schnell).
5. **Öffentlichen Link** aktivieren und an Freunde schicken. Sie installieren die App **TestFlight** aus dem App Store und öffnen deinen Link.
6. Alle paar Wochen neuen Build hochladen (läuft sonst nach 90 Tagen ab). Ab der zweiten Version ist die Prüfung meist kürzer.

## Später: öffentlich im App Store

In App Store Connect zusätzlich: Screenshots (iPhone 6,9″), Beschreibung, Schlüsselwörter, Kategorie **Gesundheit & Fitness**, Preis kostenlos, Altersfreigabe, **Datenschutz-URL**, App-Datenschutz „Keine Daten erfasst“, DSA-Händlerstatus → **Zur Prüfung einreichen**.
