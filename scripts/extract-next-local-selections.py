"""Bounded PDF extraction aid. Output never approves a canonical identity."""
import hashlib
import json
import re
from datetime import datetime
from pathlib import Path
from pypdf import PdfReader

base = Path(__file__).resolve().parents[1] / 'data-staging/thai-league-2/2026-27'
english = json.loads((base / 'next-selection-dob-observations.json').read_text(encoding='utf-8'))
result = []
for document in english:
    path = base / document['folder'] / 'starting-list-th.pdf'
    pages = PdfReader(path).pages
    rows = []
    for page_number, page in enumerate(pages, 1):
        lines = page.extract_text().splitlines()
        for index, line in enumerate(lines):
            match = re.match(r'^(\d{1,3})\s*(.+?)\s+(?:DF|MF|FW|GK)\s+(.+)$', line)
            if not match:
                continue
            tail = match[3]
            dob = re.search(r'\b\d{2}-\d{2}-\d{4}\b', tail)
            if not dob and index + 1 < len(lines):
                dob = re.search(r'\b\d{2}-\d{2}-\d{4}\b', lines[index + 1])
            assert dob, f'MISSING_DOB {path} {line}'
            name = match[2].strip()
            # Printed badges are not part of the Name cell. Do not transliterate.
            while re.search(r'\s+(?:F|U21|GK|\(C\))$', name):
                name = re.sub(r'\s+(?:F|U21|GK|\(C\))$', '', name).strip()
            rows.append([int(match[1]), name, datetime.strptime(dob[0], '%d-%m-%Y').date().isoformat(), page_number])
    assert len(rows) == len(document['rows']), f'COVERAGE_MISMATCH {path}'
    paired = []
    for local, en in zip(rows, document['rows']):
        assert local[0] == en[1] and local[2] == en[3], f'SELECTION_DOB_MISMATCH {path} {local}'
        paired.append([en[0], *local])
    result.append({'status': 'EXTRACTION_ONLY_REQUIRES_VISUAL_REVIEW', 'sourceReference': document['sourceReference'], 'folder': document['folder'], 'document': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'pageCount': len(pages), 'columns': document['columns'], 'rows': paired})
print(json.dumps(result, ensure_ascii=False, indent=2))
