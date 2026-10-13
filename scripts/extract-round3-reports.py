"""Reviewed Matchweek 3 candidates. Emit only; publication is a separate review gate."""
import importlib.util
import json
from pathlib import Path

spec = importlib.util.spec_from_file_location('extractor', Path(__file__).with_name('extract-round4-reports.py'))
extractor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(extractor)
TYPES = {
9: 'goal goal on off yellow on off on off on off on off on off on off goal on off on off on off yellow yellow',
10: 'goal on off yellow goal yellow on off on off yellow on off on off yellow on off on off yellow on off on off yellow',
11: 'goal on off yellow on off on off on off yellow yellow yellow yellow on off on off on off yellow yellow on off on off yellow goal yellow',
12: 'yellow second_yellow on off on off on off yellow on off on off yellow goal on off on off on off on off yellow on off goal yellow',
13: 'goal goal yellow on off on off on off goal goal on off yellow on off on off on off yellow on off on off on off yellow yellow',
14: 'yellow on off on off yellow on off on off yellow on off yellow on off on off on off on off yellow',
15: 'on off goal yellow on off yellow on off on off on off on off on off on off on off yellow goal yellow goal',
16: 'yellow yellow on off on off on off on off yellow on off goal goal yellow yellow goal on off on off',
17: 'yellow on off goal on off on off on off goal yellow goal goal on off on off on off yellow on off yellow on off',
}
manifest = json.loads((extractor.BASE / 'round-3-documents.json').read_text(encoding='utf-8'))
fixtures = json.loads((extractor.BASE / 'matches-normalized.json').read_text(encoding='utf-8'))['matches']
reports = []
for document in manifest['documents']:
    card = document['cardIndex']
    report = extractor.extract(card, document['files'], fixtures[card], 3, TYPES[card])
    report['reviewStatus'] = 'HELD' if card == 9 else 'REVIEWED'
    if card == 9:
        report['lineage']['notes'] = ['HOLD: header score 2-0 conflicts with three goal icons at 45+2, 53 and 85. No goal silently removed.']
    if card == 12:
        report['lineage']['review'] = "All six local PDF pages visually reviewed (EN Starting List, EN and TH Match Reports). Starting List supplies names and selection; report icons supply event times."
        report['lineage']['notes'] = ["Away 7: EN and TH Match Reports agree on yellow events at 33 and 40. Starting List explicitly records Y=2 and 2Y=1 (expulsion due to second yellow). The immediately preceding Match 15 Starting List has no Y/2Y for this player; both preceding reports contain no cards for him. The 40-minute event is classified second_yellow using the explicit 2Y field, not two icons alone.","Starting List cumulative minutes for away 7 show 270 despite the recorded 2Y. Cumulative minute totals are not imported or presented as match minutes.","Corroborating previous Starting List: ../round2-card-20/starting-list-en.pdf; exact archived URL and hash in that report.json."]
    reports.append(report)
print(json.dumps(reports, ensure_ascii=True, indent=2))

