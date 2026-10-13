"""Additive, exact-row extraction for five reviewed failures; never identity approval."""
import argparse
import hashlib
import json
import re
from datetime import datetime
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
BASE = 'data-staging/thai-league-2/2025-26/'
REVIEW_PATH = BASE + 'edition-208-current-extraction-failure-review-20261011.json'
REVIEW_SHA256 = '5454523c23e97dcdc2f063192b521d2bd42f2f6f2db3d04255620037e34b6169'
OUTPUT_PATH = BASE + 'edition-208-current-season-dob-supplement-20261011.json'
FOLDERS = ['match-36', 'round1-card-27', 'round2-card-23', 'round3-card-15', 'round4-card-4']


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def strict_hits(pages, shirt, name, joined=False):
    boundary = '' if joined else r'\s+'
    pattern = re.compile(r'^' + str(shirt) + boundary + re.escape(name) +
                         r'(?=\s)([^\r\n]*(?:\r?\n[^\r\n]*)?)', re.M)
    hits = []
    for page_number, text in enumerate(pages, 1):
        for match in pattern.finditer(text):
            dob = re.search(r'\b(\d{2}-\d{2}-\d{4})\b', match[1])
            if dob:
                date = datetime.strptime(dob[1], '%d-%m-%Y').date().isoformat()
                hits.append((date, page_number, dob[1]))
    return hits


def extract_entry(entry, report, pages):
    reference = ['thaileague', report['season'], report['tournament'], report['sourceMatchNumber']]
    require(reference == entry['sourceReference'] and reference[1:3] == ['2026/27', 226],
            'REPORT_CONTEXT_DRIFT')
    expected = [(side, player) for side in ('home', 'away') for player in report['lineups'][side]]
    require(len(expected) == entry['reportSelectionCount'], 'REPORT_SELECTION_COUNT_DRIFT')
    require(len({(side, row['number']) for side, row in expected}) == len(expected),
            'DUPLICATE_REPORT_SELECTION')
    amendments = {(row['side'], row['shirtNumber']): row for row in entry['rows']}
    require(len(amendments) == len(entry['rows']), 'DUPLICATE_REVIEWED_ROW')
    applied = set()
    rows = []
    for side, player in expected:
        key = (side, player['number'])
        amended = amendments.get(key)
        document_name = player['name']
        joined = False
        if amended:
            require(amended['reportName'] == player['name'] and amended['starter'] == player['starter'] and
                    amended['position'] == player['position'], 'REVIEWED_REPORT_ROW_DRIFT')
            document_name = amended['documentName']
            condition = amended['condition']
            if condition == 'EXACT_JOINED_SHIRT_AND_THAI_NAME_BOUNDARY':
                require(document_name == player['name'] == 'ชาติเวท สิงห์โต' and player['number'] == 36 and
                        amended['extractedNamePrefix'] == '36ชาติเวท สิงห์โต', 'JOINED_NAME_CONDITION_DRIFT')
                joined = True
            elif condition == 'EXACT_CASE_ONLY_DOCUMENT_NAME_FOR_EXTRACTION':
                require(entry['folder'] == 'match-36' and key == ('away', 8) and
                        player['name'] == 'Sirawut Kengnok' and document_name == 'SIRAWUT KENGNOK',
                        'CASE_ONLY_CONDITION_DRIFT')
            elif condition == 'EXACT_RETAINED_REPORT_NAME_AMENDMENT_FOR_EXTRACTION_ONLY':
                require(entry['folder'] == 'match-36' and key == ('home', 26) and
                        player['name'] == 'SURACHET KHUNNU' and document_name == 'SURACHETT KHUNNU',
                        'EXACT_NAME_CONDITION_DRIFT')
            else:
                raise ValueError('UNREVIEWED_EXTRACTION_CONDITION')
            require(not strict_hits(pages, player['number'], player['name']),
                    'REVIEWED_FAILURE_NO_LONGER_PRESENT')
        hits = strict_hits(pages, player['number'], document_name, joined)
        require(len(hits) == 1, f'UNIQUE_EXACT_DOB_ROW_REQUIRED {entry["folder"]} {side} {player["number"]}')
        dob, page, dob_raw = hits[0]
        if amended:
            require((dob, page, dob_raw) == (amended['dateOfBirth'], amended['page'], amended['dobRaw']) and
                    page in entry['pagesVisuallyReviewed'], 'REVIEWED_DOB_OR_PAGE_DRIFT')
            applied.add(key)
        rows.append({
            'side': side, 'shirtNumber': player['number'], 'reportName': player['name'],
            'documentName': document_name, 'dateOfBirth': dob, 'dobRaw': dob_raw, 'page': page,
            'position': player['position'], 'starter': player['starter'],
            'extractionMethod': 'REVIEWED_EXACT_ROW_CONDITION' if amended else 'ORIGINAL_STRICT_PATTERN',
            'reviewedRowId': amended['reviewedRowId'] if amended else None,
            'visualReviewPerformed': bool(amended),
            'canonicalPlayerId': None, 'identityApproved': False, 'membershipVerified': False,
        })
    require(applied == set(amendments), 'REVIEWED_ROWS_NOT_ALL_APPLIED')
    return {
        'folder': entry['folder'], 'sourceReference': reference, 'date': report['date'],
        'clubs': {'home': report['home'], 'away': report['away']},
        'reportPath': entry['reportPath'], 'reportSha256': entry['reportSha256'],
        'documentPath': entry['documentPath'], 'documentSha256': entry['documentSha256'],
        'pageCount': len(pages), 'status': 'COMPLETE_TEXT_EXTRACTION_WITH_SIX_ROWS_REVIEWED_ACROSS_BATCH',
        'reportSelectionCount': len(expected), 'rows': rows,
    }


def build_supplement(root=ROOT):
    root = Path(root).resolve()
    source_files = {}

    def pinned(path, expected):
        resolved = (root / path).resolve()
        require(resolved.is_relative_to(root), 'INPUT_PATH_OUTSIDE_WORKSPACE')
        data = resolved.read_bytes()
        require(sha(data) == expected, 'PINNED_SOURCE_BYTES_CHANGED: ' + path)
        source_files[path] = expected
        return data

    review = json.loads(pinned(REVIEW_PATH, REVIEW_SHA256))
    require(review['status'] == 'VISUAL_EXTRACTION_FAILURE_REVIEW_NOT_IDENTITY' and
            not review['canImport'] and not review['canPublish'] and review['canonicalBindings'] == [] and
            not review['originalArtifactsChanged'], 'EXACT_REVIEW_SCOPE_REQUIRED')
    original = json.loads(pinned(review['input']['path'], review['input']['sha256']))
    pinned(review['originalExtractor']['path'], review['originalExtractor']['sha256'])
    failed = {e['folder']: e for e in original['entries'] if e['status'] == 'STRICT_EXTRACTION_FAILED'}
    require(sorted(failed) == FOLDERS and [e['folder'] for e in review['entries']] == FOLDERS,
            'EXACT_FIVE_FAILED_FOLDERS_REQUIRED')
    entries = []
    for entry in review['entries']:
        previous = failed[entry['folder']]
        for key in ('reportPath', 'reportSha256', 'documentPath', 'documentSha256', 'sourceReference', 'reportSelectionCount'):
            require(entry[key] == previous[key], 'FAILURE_REVIEW_SOURCE_DRIFT: ' + key)
        require(entry['originalStrictError'] == previous['extractionError'] and previous['rows'] == [],
                'ORIGINAL_FAILURE_DRIFT')
        report = json.loads(pinned(entry['reportPath'], entry['reportSha256']))
        pinned(entry['documentPath'], entry['documentSha256'])
        lineage = [d for d in report['lineage']['documents'] if d['filename'] == 'starting-list-en.pdf']
        require(len(lineage) == 1 and lineage[0]['sha256'] == entry['documentSha256'], 'PDF_REPORT_LINEAGE_DRIFT')
        if 'corroboratingDocument' in entry:
            doc = entry['corroboratingDocument']
            pinned(doc['path'], doc['sha256'])
        pages = [p.extract_text() for p in PdfReader(root / entry['documentPath']).pages]
        entries.append(extract_entry(entry, report, pages))
    rows = [row for entry in entries for row in entry['rows']]
    require(len(rows) == 218 and sum(r['visualReviewPerformed'] for r in rows) == 6,
            'COMPLETE_REVIEWED_BATCH_REQUIRED')
    script_path = 'scripts/extract-reviewed-selection-dob-supplement.py'
    source_files[script_path] = sha((root / script_path).read_bytes())
    return {
        'schemaVersion': 1, 'status': 'ADDITIVE_REVIEWED_FAILURE_DOB_SUPPLEMENT_NOT_IDENTITY',
        'sourceSeason': '2026/27', 'tournamentId': 226, 'canImport': False, 'canPublish': False,
        'freshNetworkRead': False, 'databaseReads': 0, 'databaseWrites': 0, 'newPlayerAllocations': 0,
        'canonicalBindings': [], 'originalArtifactsChanged': False, 'allRowsVisuallyReviewed': False,
        'review': {'path': REVIEW_PATH, 'sha256': REVIEW_SHA256},
        'sourceFiles': [{'path': path, 'sha256': digest} for path, digest in sorted(source_files.items())],
        'summary': {'previouslyFailedFolders': 5, 'fullyExtractedFolders': 5, 'extractedSelections': 218,
                    'originalStrictPatternRows': 212, 'reviewedExactConditionRows': 6,
                    'visuallyReviewedRows': 6, 'textExtractionOnlyRows': 212, 'remainingFailedFolders': 0},
        'entries': entries,
        'limitations': [
            'This additive artifact preserves the original five failed outcomes and all original source bytes.',
            'Six exact blocking rows were visually reviewed. The other 212 are text extraction only.',
            'Report names are retained separately; one exact printed spelling and one case-only difference are not global aliases.',
            'The old 52-candidate preview is unchanged. Further comparisons must explicitly opt into this supplement.',
            'No canonical identity, membership, transfer, performance, event or registration completeness is approved.',
        ],
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='Write only the fixed new dated supplement after full validation')
    args = parser.parse_args()
    result = build_supplement()
    content = json.dumps(result, ensure_ascii=False, indent=2) + '\n'
    if args.write:
        output = ROOT / OUTPUT_PATH
        require(not output.exists() or output.read_text(encoding='utf8') == content, 'EXISTING_SUPPLEMENT_DIFFERS')
        if not output.exists():
            output.write_text(content, encoding='utf8', newline='\n')
        print(json.dumps({'output': OUTPUT_PATH, 'summary': result['summary']}))
    else:
        print(content)
