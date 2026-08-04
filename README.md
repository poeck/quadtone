# QuadTone

Ein lokales Audio-Studio für FPV-Startmelodien. Lade eine MP3, wähle einen kurzen Ausschnitt, korrigiere bei Bedarf die erkannten Noten und exportiere die Melodie für Bluejay. Drei mitgelieferte Originalaufnahmen lassen sich direkt ausprobieren.

![QuadTone-Studio mit der Wellenform von Solar Drift, dem Bluejay-Konverter und drei Sample-Tracks](docs/images/quadtone-studio.png)

## Lokal starten

Du brauchst Git, Python 3 und einen aktuellen Browser. Klone das Repository über seine Git-Adresse. Ein lokaler Repository-Pfad oder ein Git-Bundle funktioniert ebenfalls.

```sh
git clone <Git-Adresse-oder-Pfad> QuadTone
cd QuadTone
python3 -m http.server 5173 --bind 127.0.0.1 --directory public
```

Öffne **http://localhost:5173**. Unter Windows kannst du für den Serverbefehl auch `py -3` anstelle von `python3` verwenden. Der Browser lädt alle Assets vom lokalen Server. Die App verarbeitet Audiodateien auf deinem Gerät. Du brauchst weder Build noch Konto oder API-Schlüssel.

## Vom Sound zum Motor

1. Wähle einen Sample-Track oder importiere eine Datei per Dialog oder Drag-and-drop. MP3 und WAV sind gute Ausgangsformate. Weitere Formate hängen vom Decoder des Browsers ab. Die Dateigrenze liegt bei 40 MiB.
2. Spiele das Original ab. Unter **Ausschnitt** kannst du Start und Ende in Sekunden wählen. Bei langen Aufnahmen sind zunächst die ersten zwölf Sekunden ausgewählt.
3. Klicke **Melodie erzeugen**. Die Vorschau spielt die exportierten Tonhöhen und Dauern mit einem synthetischen Klang. Klicke eine Note an, um Tonhöhe und Länge zu ändern, eine Pause zu setzen oder sie zu entfernen. Das Tempo lässt sich für die gesamte Melodie anpassen.
4. Speichere die RTTTL-Datei oder kopiere den Code. Die Speicheranzeige berücksichtigt auch lange Töne und Pausen. Zu große Melodien lassen sich im Editor kürzen.
5. Über **Auf den Quad übertragen** findest du die Schritte zum Melody Editor im [ESC Configurator](https://esc-configurator.com/). Entferne vor dem Anschließen die Propeller. Die serielle Verbindung und das Schreiben auf Bluejay übernimmt der Configurator.

## Audioanalyse

Ein OfflineAudioContext mischt den Ausschnitt auf Mono, filtert tiefe Frequenzen ab und rendert ihn bei 12 kHz. Ein Web Worker schätzt alle zehn Millisekunden die Grundfrequenz mit einer normalisierten YIN-Differenzfunktion. Eine Energie- und Periodizitätsprüfung trennt stabile Töne von Pausen. Kurze Ausreißer werden geglättet, zusammenhängende Tonhöhen zu Noten gebündelt. Die Rhythmusanalyse probiert mehrere Tempi und wählt das Notenraster mit dem kleinsten Zeitfehler. Sie kann ein musikalisch gleichwertiges halbes oder doppeltes Tempo wählen.

Pfeifen, Gesang ohne Begleitung und klare Synthesizer-Leads eignen sich besonders gut. Bei dichten Mischungen kann die Analyse auf Bass oder Begleitung springen. QuadTone erzeugt eine einstimmige Notenfolge. Sprache, Schlagzeug und die Klangfarbe der Aufnahme lassen sich damit nur begrenzt abbilden. Für den gewählten Exportbereich werden Töne bei Bedarf oktaviert.

Der mitgelieferte [Bluejay-Referenzparser](https://github.com/bird-sanctuary/bluejay-rtttl-parse) prüft jedes Ergebnis im 128-Byte-Format. Die Zeichenanzahl des RTTTL-Texts ist unabhängig vom Speicherbedarf des codierten Tons.

## Entwicklung

Vanilla JavaScript, CSS, Canvas und Web Audio. Alle Laufzeitdateien liegen in `public/`. Ein beliebiger statischer HTTP-Server mit JavaScript-MIME-Typ genügt.

- `public/analysis.js` – Grundfrequenzschätzung und Segmentierung.
- `public/melody.js` – Quantisierung, RTTTL-Export und Speicherprüfung.
- `public/app.js` – Dateiimport, Audio-Vorschau, Editor und Export.
- `node --test` – Regressionstests mit Node.js 20 oder neuer, ohne Paketinstallation.
- `python3 scripts/make_samples.py` – erzeugt die drei mitgelieferten MP3s aus den Originalkompositionen. Nur für die Neugenerierung ist FFmpeg mit libmp3lame erforderlich.

## Lizenz und Sample-Tracks

Code, die Kompositionen **Solar Drift**, **Violet Orbit** und **Afterglow**, ihre synthetisierten Aufnahmen und die prozeduralen Cover stehen unter der [MIT-Lizenz](LICENSE). Du kannst diese Inhalte einschließlich der Demos unter den Lizenzbedingungen weiterverwenden und verbreiten. Die Aufnahmen werden ausschließlich aus den Noten und Oszillatoren in diesem Repository erzeugt.

Der unveränderte Parser in `public/vendor/bluejay-rtttl.js` enthält den ursprünglichen MIT-Hinweis von Dinesh Manajipet und den Verweis auf Adam Rahwane.
