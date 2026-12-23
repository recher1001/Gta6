# Salzwind

Eigenes Open-World-Actionspiel für den Browser, auch für das iPad.

**Spielen:** https://recher1001.github.io/Gta6/

Die Adresse funktioniert, sobald GitHub Pages eingeschaltet ist: *Settings → Pages → Deploy from a branch → `main` und `/ (root)` → Save*.

Am besten quer halten. Auf dem iPad in Safari über *Teilen → Zum Home-Bildschirm* läuft das Spiel im Vollbild.

- drei Inseln mit Altstadt, Hochhausviertel, Hafen, Stränden, Vulkan, Festung und Flugplatz
- Prolog, neun Hauptmissionen mit gesprochenen Dialogen, 19 Nebenquests, Rennen
- Autos, Boote, Gleitschirm und Flugzeug
- Mehrspieler: alle auf derselben Seite spielen auf derselben Insel, höchstens 16 je Welt. `?welt=name` an der Adresse öffnet eine eigene Welt für Freunde.

**Hinweis zum Mehrspieler:** Die Spieler sind direkt miteinander verbunden (WebRTC). Dabei können Mitspieler die IP-Adresse der anderen sehen.

Schauplatz, Figuren und Geschichte sind für dieses Spiel erfunden. Das Spiel gehört nicht zu Grand Theft Auto und nutzt nichts daraus.

## Fremde Bestandteile

- Personen und Bewegungen: Microsoft Rocketbox Avatar Library, MIT
- Sportwagen: „Car Concept“ von Eric Chadwick, Darmstadt Graphics Group, CC BY 4.0, verändert (glTF Sample Assets)
- Fotos für Oberflächen, Himmel und Blätter: Poly Haven, CC0
- Stimmen und zwei Musikstücke: für dieses Spiel mit KI erzeugt (vidIQ)
- Three.js und PeerJS, MIT; Schriften Archivo und Barlow Condensed, SIL Open Font License 1.1

Die vollständigen Hinweise stehen im Spiel unter „Mitwirkende“ (`js/credits.js`).

## Selbst starten

`python3 -m http.server 8123` in diesem Ordner, dann `http://localhost:8123` öffnen.
