"""Visually reviewed Matchweeks 1 and 2. Emit candidates; never publish automatically."""
import importlib.util
import json
import sys
from pathlib import Path

spec = importlib.util.spec_from_file_location('extractor', Path(__file__).with_name('extract-round4-reports.py'))
extractor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(extractor)
TYPES = {
    18: 'yellow on off on off on off on off on off on off yellow on off on off on off yellow',
    19: 'own_goal on off on off yellow on off on off goal yellow on off on off on off on off on off on off',
    20: 'yellow on off on off on off on off on off yellow yellow on off yellow on off on off on off yellow',
    21: 'goal yellow on off on off on off yellow on off on off goal yellow on off on off on off on off on off penalty_goal',
    22: 'goal goal on off on off on off on off on off on off on off goal yellow on off on off yellow',
    23: 'goal on off yellow yellow on off on off on off on off goal yellow on off on off goal yellow on off on off on off yellow goal',
    24: 'own_goal goal on off on off yellow goal on off on off on off on off on off on off on off on off',
    25: 'goal goal yellow goal on off on off on off yellow on off on off yellow on off on off on off on off yellow yellow',
    26: 'goal on off yellow yellow on off goal on off on off on off goal on off on off on off on off yellow on off yellow',
    27: 'goal yellow yellow on off goal goal yellow on off on off goal goal on off on off yellow on off yellow on off on off goal on off yellow yellow yellow',
    28: 'yellow goal goal yellow yellow on off on off on off on off on off on off on off on off on off on off',
    29: 'yellow yellow on off on off yellow goal on off yellow on off on off on off on off',
    30: 'yellow on off penalty_goal on off yellow goal on off on off on off yellow goal on off on off on off on off on off goal',
    31: 'goal yellow yellow yellow on off on off on off goal on off on off on off on off on off own_goal on off yellow on off yellow goal second_yellow',
    32: 'yellow goal on off on off yellow yellow yellow on off on off on off yellow yellow yellow on off on off on off on off yellow',
    33: 'yellow yellow on off yellow on off goal on off on off on off on off on off on off on off',
    34: 'goal on off on off goal on off on off yellow yellow on off on off yellow yellow on off',
    35: 'yellow on off on off on off yellow on off yellow on off on off on off',
}
NOTES = {
    19: ['Home 47 own goal at 35 explicitly marked (OG) in Match Report; beneficiary is away.'],
    21: ['Home 41 goal at 90+4 explicitly marked (P) in Match Report.'],
    23: ['Starting List does not mark a home captain. No captain inferred from other fixtures.'],
    24: ['Away 7 own goal at 12 explicitly marked (OG) in Match Report; beneficiary is home.'],
    26: ['Away 21 booked at 87 after being substituted at 83; retained as published.'],
    30: ['Home 19 goal at 45+1 explicitly marked (P) in Match Report.'],
    31: ['Home 3 own goal at 74 explicitly marked (OG) in Match Report; beneficiary is away.',
         'Home 24: Match Report has yellows at 81 and 90+4. Starting List row 24 explicitly records Y=2 and 2Y=1 (expulsion due to second yellow). Classified 90+4 as second_yellow using both documents.'],
    34: ['Away 24 booked at 66, listed immediately after substitution at the same minute; source ordering retained.'],
}
fixtures = json.loads((extractor.BASE / 'matches-normalized.json').read_text(encoding='utf-8'))['matches']
reports = []
for round_number in (2, 1):
    manifest = json.loads((extractor.BASE / f'round-{round_number}-documents.json').read_text(encoding='utf-8'))
    for document in manifest['documents']:
        card = document['cardIndex']
        report = extractor.extract(card, document['files'], fixtures[card], round_number, TYPES[card])
        report['reviewStatus'] = 'REVIEWED'
        report['lineage']['notes'] = NOTES.get(card, [])
        reports.append(report)
selected = reports if len(sys.argv) == 1 else reports[:9] if sys.argv[1] == '2' else reports[9:]
print(json.dumps(selected, ensure_ascii=True))

