"""Read the four visually reviewed Matchday 32 PDFs; no identity or database writes."""
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('corroboration_reader', ROOT / 'scripts/extract-historical-corroboration.py')
READER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(READER)
MANIFEST = ROOT / 'data-staging/thai-league-2/2025-26/edition-208-corroboration-supplement-acquisition-20261012.json'
HEADERS = {
    37025: ['KASETSART FC VS TRAT FC', '4 April 2026 18:30 Insee Chantarasatit Stadium'],
    37023: ['CHIANGMAI UNITED VS RASISALAI UNITED', '100th aniversary CMRU sport', '4 April 2026 19:30', 'center'],
    37022: ['NONGBUA PITCHAYA FC VS KHON KAEN UNITED', '5 April 2026 18:00 Pitchaya Stadium'],
    37021: ['BANGKOK FC VS NAKHONSI UNITED', 'Chalerm Phrakiat Bang Mod', '5 April 2026 18:00', 'Stadium'],
}


def build():
    return READER.build(MANIFEST, HEADERS)


if __name__ == '__main__':
    print(json.dumps(build(), ensure_ascii=False, indent=2))
