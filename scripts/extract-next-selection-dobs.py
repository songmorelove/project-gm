"""Read-only extraction aid. Output is not identity approval or a PDF review."""
import hashlib
import argparse
import json
import re
from pathlib import Path
from datetime import datetime
from pypdf import PdfReader

root = Path(__file__).resolve().parents[1]
base = root / 'data-staging/thai-league-2/2026-27'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--folders', nargs='+', help='Archived report folders; extraction only, never review approval')
args = parser.parse_args()
if args.folders:
    if len(set(args.folders)) != len(args.folders) or any(not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', f) for f in args.folders):
        parser.error('Folder names must be unique direct children of the archived season')
    review = {'entries': [{'folder': f} for f in args.folders]}
else:
    review = json.loads((base / 'next-event-header-review.json').read_text(encoding='utf-8'))
documents = []
for entry in review['entries']:
    folder = base / entry['folder']
    report = json.loads((folder / 'report.json').read_text(encoding='utf-8'))
    pdf = folder / 'starting-list-en.pdf'
    digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
    expected = [d for d in report['lineage']['documents'] if d['filename'] == pdf.name]
    assert len(expected) == 1 and digest == expected[0]['sha256'], 'PDF_CHECKSUM_MISMATCH'
    pages = [p.extract_text() for p in PdfReader(pdf).pages]
    rows = []
    for side in ('home', 'away'):
        for player in report['lineups'][side]:
            # Same printed row, allowing only the known wrapped Jersey Name cell.
            pattern = re.compile(r'^' + str(player['number']) + r'\s+' + re.escape(player['name']) + r'(?=\s)([^\r\n]*(?:\r?\n[^\r\n]*)?)', re.M)
            hits = []
            for page_number, text in enumerate(pages, 1):
                for match in pattern.finditer(text):
                    dob = re.search(r'\b(\d{2}-\d{2}-\d{4})\b', match[1])
                    if dob:
                        hits.append([side, player['number'], player['name'], datetime.strptime(dob[1], '%d-%m-%Y').date().isoformat(), page_number])
            assert len(hits) == 1, f'REVIEW_EXTRACTION {report["sourceMatchNumber"]} {side} {player["number"]}: {len(hits)}'
            rows.append(hits[0])
    documents.append({'status': 'EXTRACTION_ONLY_REQUIRES_VISUAL_REVIEW', 'sourceReference': ['thaileague', report['season'], report['tournament'], report['sourceMatchNumber']], 'folder': entry['folder'], 'document': pdf.name, 'sha256': digest, 'pageCount': len(pages), 'columns': ['side', 'shirtNumber', 'documentName', 'dateOfBirth', 'page'], 'rows': rows})
print(json.dumps(documents, ensure_ascii=False, indent=2))
