#!/usr/bin/env python3
"""Turns docs/alimentos/*.md into src/features/nutrition/country-foods.json. Run it after editing a list.

Portugal keeps its own catalogue in the app, so portugal.md is not read.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
COUNTRIES = {
    'alemanha': 'DE', 'austria': 'AT', 'belgica': 'BE', 'bulgaria': 'BG', 'chequia': 'CZ', 'chipre': 'CY',
    'croacia': 'HR', 'dinamarca': 'DK', 'eslovaquia': 'SK', 'eslovenia': 'SI', 'espanha': 'ES', 'estonia': 'EE',
    'finlandia': 'FI', 'franca': 'FR', 'grecia': 'GR', 'hungria': 'HU', 'irlanda': 'IE', 'italia': 'IT',
    'letonia': 'LV', 'lituania': 'LT', 'luxemburgo': 'LU', 'malta': 'MT', 'paises-baixos': 'NL', 'polonia': 'PL',
    'romenia': 'RO', 'suecia': 'SE',
}


def number(text):
    """`< 0,5` is kept as its upper bound, traces count as 0; `sem dados` and dashes are unknown."""
    if text.strip() == 'vestígios':
        return 0.0
    text = text.strip().lstrip('<').strip().replace(',', '.')
    try:
        return float(text)
    except ValueError:
        return None


def read(path):
    foods, names = [], None
    for line in path.read_text().splitlines():
        if not line.startswith('|'):
            names = None
            continue
        cells = [cell.strip() for cell in line.strip().strip('|').split('|')]
        if 'kcal' in cells:
            # The columns before kcal are the names, each with its language: `Alimento (fr)`, `Food (EN)`.
            names = [re.search(r'\((\w+)\)', cell).group(1).lower() for cell in cells[:cells.index('kcal')]]
            continue
        if not names or set(cells[0]) <= set('-: '):
            continue
        values = [number(cell) for cell in cells[len(names):len(names) + 9]]
        if values[0] is None:
            continue
        labels = {code: cells[i] for i, code in enumerate(names) if cells[i] not in ('', 'sem dados')}
        foods.append([labels, values, cells[len(names) + 9]])
    return foods


lists = {code: read(ROOT / 'docs/alimentos' / f'{name}.md') for name, code in sorted(COUNTRIES.items())}
empty = [code for code, foods in lists.items() if not foods]
assert not empty, f'No foods read for {empty}'
target = ROOT / 'src/features/nutrition/country-foods.json'
target.write_text(json.dumps(lists, ensure_ascii=False, separators=(',', ':')) + '\n')
print(sum(map(len, lists.values())), 'foods,', target.stat().st_size // 1024, 'KB')
print({code: len(foods) for code, foods in lists.items()})
