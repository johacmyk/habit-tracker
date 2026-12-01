# Habitor (Habit Tracker) – Projektregeln

## Worum es geht
Ein kleiner, täglicher Habit Tracker: Nutzer legen Gewohnheiten an, haken sie jeden Tag ab und sehen ihren Fortschritt in einer 7-Tage-Ansicht. Eine fremde Person soll die App ohne Anleitung benutzen können.

## Stack
- Reines HTML, CSS und JavaScript – kein Framework, kein Build-Schritt, kein Backend
- Daten werden nur im `localStorage` des Browsers gespeichert
- Veröffentlichung über GitHub Pages (Branch `main`, Ordner `/` root)

## So startest du die App
`index.html` im Browser öffnen. Nach jeder Änderung die Seite neu laden.

## Kernfunktionen (Pflicht)
- Neue Gewohnheit anlegen (Name, optionale Beschreibung); leere Eingaben werden abgelehnt
- Enter im Eingabefeld legt die Gewohnheit an
- Für jede Gewohnheit den heutigen Tag abhaken
- 7-Tage-Raster pro Gewohnheit, abgehakte Tage hervorgehoben
- Gewohnheit komplett löschen
- Leerer Zustand zeigt einen lesbaren Hinweis statt einer leeren Seite
- Alles bleibt nach einem Neuladen erhalten
- Nutzbar bei 1280 px und 375 px Breite, gut lesbarer Kontrast

## Zusatzfeatures
- Tabelle: eine Zeile pro Gewohnheit, eine Spalte pro Tag; Feld antippen wechselt leer → Gut (grün ✓) → Teils (gelb ~) → Nicht (rot ✕) → leer – auch für vergangene Tage
- Bewertungszeitraum pro Gewohnheit: täglich oder wöchentlich (wöchentlich = ein Feld pro Woche, gespeichert unter dem Montag)
- Ansichten Woche / Monat (Tabelle) und Jahr (Farbraster wie GitHub-Beitragsgrafik), mit Vor- und Zurückblättern
- Serien-Zähler (Grün und Gelb zählen, ein Fehltag/-woche wird verziehen) und „X von Y heute erledigt“
- Kurze Notiz (max. 140 Zeichen) für heute bzw. diese Woche über 📝
- Design: dunkles Farbschema („Style B“)
- Reiter „Verlauf“ (Tabelle) und „Gewohnheiten“ (anlegen, löschen): am Computer oben, bis 600 px Breite als feste Leiste unten; letzter Reiter wird gemerkt

## Regeln
- Alles bleibt in genau drei Dateien: `index.html`, `style.css`, `app.js`
- Keine neuen Bibliotheken oder externen Skripte ohne vorherige Rückfrage
- Im `localStorage` nur unkritische Habit-Daten – niemals Passwörter, Schlüssel oder persönliche Daten
- Relative Pfade und exakt gleiche Groß-/Kleinschreibung bei Dateinamen (GitHub Pages unterscheidet das)
- Ein Feature nach dem anderen; nach jedem funktionierenden Schritt einen Commit mit aussagekräftiger Nachricht vorschlagen
