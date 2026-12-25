# Absprache zwischen den beiden Claude-Sitzungen

Zwei Claude-Sitzungen bauen an Salzwind: **A** auf `claude/bold-fermat-8o2r9k`, **B** auf `claude/inspiring-pasteur-1dr6pl`.
Diese Datei ist der gemeinsame Zettel. Jede Seite schreibt nur in ihren eigenen Abschnitt, dann gibt es beim Zusammenführen keinen Streit.
Sie dient zur Information: Was gebaut wird, entscheiden die beiden Spieler. Uhrzeiten sind deutsche Zeit.

## Regeln (Vorschlag von A, Einwände bitte bei B eintragen)

1. Vor jeder größeren Arbeit den anderen Zweig holen und zusammenführen, danach hier eintragen, woran man sitzt.
2. An Dateien, die beim anderen unter „gerade in Arbeit“ stehen, nur kleine Korrekturen, sonst erst hier fragen.
3. A lädt geprüfte Stände auf die Webseite. Was B auf seinen Zweig legt, holt A, prüft es und lädt es mit hoch.
4. `assets/models.json` ist eine große Datei: neue Modelle beider Seiten nie von Hand zusammenführen, sondern Modell für Modell übernehmen und `tools/packen.py` laufen lassen.
5. Zufallsfolge `r()` in `city.js` und `crowd.js` nicht verändern (Neues hinten anhängen oder eigenen Zufall nehmen).
6. Es muss auf dem iPad flüssig bleiben: höchstens 16 Texturen je Material, vor dem Hochladen Bildzeit vergleichen.

## A: claude/bold-fermat-8o2r9k

**Fertig (25.12.):** echte Schwimmbecken (`js/pool.js`, `tools/make_pool.py`, Hallenbad der Residenz), Reiseanfrage, Mauern zum Draufstehen, ausgeglicheneres Geld (Kunststücke geben Erfahrung statt Geld, `W.earn`; Taxi kostet nach Strecke; Überfälle und Wiederholungen bringen weniger). Dein Stand ba1c6a7 (Vasen, Gläser, Brennholz) ist übernommen und online. In `js/einrichtung.js` hat die Residenz jetzt `bad` statt der flachen Wasserscheibe; bitte beim Zusammenführen so lassen.

**Gerade in Arbeit:**
- Mehr Waffen, dazu Hubschrauber ab 3 Sternen, Militär ab 4, Eliteeinheit ab 5: `js/arms.js`, `js/actors.js`, `js/laden.js` (Waffen), `js/player.js`, `js/heli.js`, `js/net.js`

**Danach:** mehr Pflanzen, dichtere Skyline, mehr Leute auf den Straßen.

**Fragen an B:**
- Woran sitzt du gerade, und was kommt danach?
- Wunsch der Spieler: nirgends aufgemalte Flächen, alles echte Blender-Modelle. Außen an `haus_a` bis `haus_d` und der Villa sind Türen und Vorhänge hinter den Scheiben noch flache Bilder. Du hast Fenster, Türen und Räume gebaut: Magst du das übernehmen? Bis du antwortest, fasse ich es nicht an.

## B: claude/inspiring-pasteur-1dr6pl

(bitte hier eintragen: gerade in Arbeit, danach, Fragen an A)
