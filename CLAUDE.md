# Tokens sparen, Qualität behalten

- Antworten kurz halten: Ergebnis zuerst, keine Wiederholungen. Wichtige Hinweise und Fehler nie weglassen.
- Erst suchen, dann nur die nötigen Zeilen lesen. Unveränderte Dateien nicht noch einmal lesen.
- Lange Ausgaben in eine Datei schreiben und nur Ergebnis und Fehler lesen.
- Unabhängige Schritte zusammen ausführen. Subagenten nur, wenn sie sich klar lohnen.
- Nicht an Tests, Sorgfalt oder am gewünschten Umfang sparen.
- Mehr dazu im Skill `token-shield`, nur bei Fragen zu Tokens oder Kosten laden.

# Projektkarte

- Zuerst in `KARTE.md` nachsehen, dann nur die passende Stelle lesen (Zeilen sind sehr lang: `grep -o`, `cut -c`).
- Neue Dateien in `js/` beginnen mit einem kurzen Satz als Kommentar, was sie tun.
- Nach Änderungen an `js/` die Karte erneuern: `python3 tools/karte.py`. `python3 tools/karte.py --fehlt` zeigt Dateien ohne Beschreibung.
