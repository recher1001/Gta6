#!/usr/bin/env python3
"""Projektkarte: python3 tools/karte.py [Ordner]   schreibt KARTE.md neu (ein Eintrag je Datei in js/ mit Zeilenzahl, Beschreibung und wichtigen Namen samt Zeile).
Die Beschreibung ist der erste Kommentar der Datei nach den Importen. python3 tools/karte.py --fehlt zeigt nur Dateien ohne Beschreibung."""
import re, sys, os
A = [a for a in sys.argv[1:] if not a.startswith('--')]; R = os.path.abspath(A[0] if A else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
def lies(p):
    Z = open(p, encoding='utf-8').read().split('\n'); t = ''
    for z in Z[:60]:
        z = z.strip(); m = re.match(r"(?:/\*\*?\s*(.*?)\s*(?:\*/.*)?|//+\s*(.*))$", z)
        if m: t = (m.group(1) or m.group(2) or '').strip()
        elif not z or z.startswith(('import ', '}', "'use")): c = re.search(r";\s*//+\s*(.{25,})$", z); t = c.group(1) if c else ''
        else: break
        if len(t) > 15: break
        t = ''
    N = []
    for i, z in enumerate(Z, 1):
        for m in re.finditer(r"(?:^|;\s*|\*/\s*)export (?:default )?(?:async )?(class|function\*?|const|let) (\w+)", z): N.append((0 if m.group(1) == 'class' else 1 if m.group(1).startswith('f') else 2, i, m.group(2)))
    N = sorted(sorted(N)[:9], key=lambda n: n[1]); return len(Z), t, ' '.join(f'{n}:{i}' for _, i, n in N)
def kurz(t, n=190):
    if len(t) <= n: return t
    s = t[:n]; p = max(s.rfind('. '), s.rfind(': ')); return s[:p + 1] if p > 60 else s[:s.rfind(' ')] + ' …'
F = sorted(f for f in os.listdir(R + '/js') if f.endswith('.js')); E = {f: lies(f'{R}/js/{f}') for f in F}; ohne = [f for f in F if not E[f][1]]
if '--fehlt' in sys.argv: print('\n'.join(ohne) or 'alle beschrieben'); sys.exit()
O = ['# Projektkarte', '', 'Automatisch erzeugt mit `python3 tools/karte.py`, nicht von Hand ändern. Zuerst hier nachsehen, dann nur die passende Stelle lesen. `Name:Zeile` zeigt, wo etwas steht. Zeilen sind oft sehr lang: mit `cut -c` oder `grep -o` lesen.', '', '`index.html` lädt `js/main.js`; `css/style.css` ist die Oberfläche; `assets/` enthält Modelle (json), Räume (`innen/`), Himmel, Töne; `vendor/` three.js r180.', '', f'## js/ ({len(F)} Dateien)', '']
O += [f'- **{f}** ({n}) {kurz(t) or "OHNE BESCHREIBUNG"}' + (f' `{N}`' if N else '') for f, (n, t, N) in E.items()]
open(R + '/KARTE.md', 'w', encoding='utf-8').write('\n'.join(O) + '\n'); print(f'KARTE.md: {len(F)} Dateien, {len(ohne)} ohne Beschreibung')
