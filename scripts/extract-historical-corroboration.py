"""Extract five archived Starting Lists offline; never match or create people.

The fixed header shapes were visually checked on all ten rendered pages.
This extraction is evidence, not canonical identity or registration approval.
"""
import argparse
import hashlib
import importlib.util
import json
import re
from datetime import datetime
from pathlib import Path

import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'data-staging/thai-league-2/2025-26'
MANIFEST = BASE / 'edition-208-corroboration-acquisition-20261012.json'
OUTPUT = BASE / 'edition-208-corroboration-extraction-20261012.json'
SPEC = importlib.util.spec_from_file_location('pdf_reader', ROOT / 'scripts/extract-round4-reports.py')
READER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(READER)
HEADERS = {
    37028: ['TRAT FC VS CHAINAT HORNBILL', '19 April 2026 18:00 Trat Provincial Stadium'],
    37029: ['NAKHONPATHOM UNITED VS BANGKOK FC', 'Nakhonpathom Sport School',
            '19 April 2026 18:00', 'Stadium'],
    37030: ['KHON KAEN UNITED VS KASETSART FC', '19 April 2026 18:00 Khonkaen Stadium'],
    37034: ['CHIANGMAI UNITED VS NONGBUA PITCHAYA', 'FC', '100th aniversary CMRU sport',
            '18 April 2026 18:00', 'center'],
    37036: ['RASISALAI UNITED VS MAHASARAKHAM SBT FC', '18 April 2026 18:00 SISAKET STADIUM'],
}


def require(ok, code):
    if not ok:
        raise ValueError(code)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def parse_tables(pages, context):
    """Accept the existing 12-column layout and keep exact source coordinates."""
    rows, teams, closed, starters, numbers = [], [], set(), {}, {}
    for page_number, tables in enumerate(pages, 1):
        require(bool(tables), 'PAGE_WITHOUT_TABLE')
        for table_number, table in enumerate(tables, 1):
            require(len(table) >= 4, 'TABLE_HEADER_MISSING')
            where = f'{page_number}/{table_number}'
            header = READER._cells(table[0], 12, where)
            team = header[0]
            require(team in context['teams'] and not any(header[i] for i in range(1, 12) if i != 5),
                    'TEAM_HEADER_DRIFT')
            require(READER._cells(table[1], 12, where) ==
                    ['#', 'Name', 'Pos', 'Jersey Name', 'DOB', 'Competition Statistic', '', '', '', '', '', ''],
                    'COLUMNS_DRIFT')
            require(READER._cells(table[2], 12, where) ==
                    ['', '', '', '', '', 'MP', 'Min', 'GF', 'GA', 'Y', '2Y', 'R'], 'STATS_HEADER_DRIFT')
            if team not in teams:
                teams.append(team)
                require(teams == context['teams'][:len(teams)], 'TEAM_ORDER_DRIFT')
                starters[team], numbers[team] = True, set()
            require(team not in closed, 'TABLE_AFTER_FOOTER')
            side = context['teams'].index(team)
            for row_number, raw in enumerate(table[3:], 4):
                require(team not in closed, 'ROW_AFTER_FOOTER')
                row = READER._cells(raw, 12, where)
                if row[0] == 'Substitutes':
                    require(starters[team] and not any(row[1:]), 'SUBSTITUTES_MARKER_DRIFT')
                    starters[team] = False
                    continue
                if row[0].startswith('Head Coach:'):
                    require(row[2].startswith('Team Manager:') and
                            not any(row[i] for i in range(1, 12) if i != 2), 'STAFF_FOOTER_DRIFT')
                    closed.add(team)
                    continue
                require(bool(re.fullmatch(r'[0-9]+', row[0])) and bool(row[1]) and bool(row[2]),
                        'UNEXPECTED_PLAYER_ROW')
                number = int(row[0])
                require(number not in numbers[team], 'DUPLICATE_SHIRT')
                numbers[team].add(number)
                name = re.sub(r'(?:\s+(?:\(C\)|GK|F|A|S|U21|U23))+$', '', row[1])
                require(bool(name) and bool(re.fullmatch(r'\d{2}-\d{2}-\d{4}', row[4])), 'NAME_OR_DOB_INVALID')
                dob = datetime.strptime(row[4], '%d-%m-%Y').date().isoformat()
                rows.append({'side': ['home', 'away'][side], 'providerClubId': context['providerClubIds'][side],
                             'tournamentTeamId': context['tournamentTeamIds'][side], 'club': team,
                             'shirtNumber': number, 'name': name, 'rawName': row[1], 'jerseyName': row[3],
                             'dateOfBirth': dob, 'dobRaw': row[4], 'position': row[2],
                             'starter': starters[team], 'captainAsPrinted': '(C)' in row[1],
                             'page': page_number, 'table': table_number, 'row': row_number})
    require(teams == context['teams'] and closed == set(teams) and not any(starters.values()),
            'INCOMPLETE_TEAMS')
    require(all(sum(r['starter'] and r['club'] == team for r in rows) == 11 for team in teams),
            'STARTER_COUNT_DRIFT')
    return rows


def build(manifest_path=MANIFEST, headers=HEADERS):
    manifest_bytes = manifest_path.read_bytes()
    manifest = json.loads(manifest_bytes)
    require(manifest['tournamentId'] == 208 and manifest['seasonLabel'] == '2025/26' and
            manifest['kind'] == 'starting_list' and manifest['language'] == 'en' and
            manifest['canImport'] is False and manifest['canPublish'] is False and
            manifest['databaseWrites'] is False, 'MANIFEST_SCOPE_DRIFT')
    require(sorted(d['providerMatchId'] for d in manifest['documents']) == sorted(headers), 'DOCUMENT_SET_DRIFT')
    inventory_path = BASE / 'edition-208-inventory-observation.json'
    inventory_bytes = inventory_path.read_bytes()
    inventory = json.loads(inventory_bytes)
    matches = [dict(zip(inventory['columns'], r)) for p in inventory['pages'] for r in p['rows']]
    documents = []
    for doc in manifest['documents']:
        hits = [r for r in matches if r['id'] == doc['providerMatchId']]
        require(len(hits) == 1, 'INVENTORY_MATCH_AMBIGUOUS')
        match = hits[0]
        require(match['tournament_id'] == 208 and match['match_no'] == doc['sourceMatchNumber'] and
                match['start_date'][:10] == doc['date'] and
                [match['home_team'], match['away_team']] == doc['tournamentTeamIds'], 'INVENTORY_CONTEXT_DRIFT')
        require(all(any(p['id'] == tid and p['club_id'] == cid for p in inventory['participants'])
                    for tid, cid in zip(doc['tournamentTeamIds'], doc['providerClubIds'])), 'CLUB_CONTEXT_DRIFT')
        path = (BASE / doc['filename']).resolve()
        require(path.is_relative_to(BASE) and path.suffix == '.pdf', 'PDF_PATH_OUT_OF_SCOPE')
        data = path.read_bytes()
        require(len(data) == doc['bytes'] and sha(data) == doc['sha256'] and data.startswith(b'%PDF-'), 'PDF_BYTES_DRIFT')
        with pdfplumber.open(path) as pdf:
            require(len(pdf.pages) == 2, 'PAGE_COUNT_DRIFT')
            text, number = READER._document_text(pdf, 'STARTING LIST')
            require(number == doc['sourceMatchNumber'], 'MATCH_NUMBER_DRIFT')
            lines = pdf.pages[0].extract_text().splitlines()
            expected = ['STARTING LIST', f'Match No. {number}'] + headers[doc['providerMatchId']]
            require(lines[:len(expected)] == expected, 'PRINTED_HEADER_DRIFT')
            rows = parse_tables([page.extract_tables() for page in pdf.pages], doc)
        documents.append({**doc, 'sourceReference': ['thaileague', '2025/26', 208, number],
                          'pageCount': 2, 'selectionCount': len(rows), 'rows': rows})
    return {'schemaVersion': 1, 'status': 'OFFLINE_STARTING_LIST_EXTRACTION_NOT_IDENTITY',
            'canImport': False, 'canPublish': False, 'writesPerformed': 0, 'canonicalBindings': [],
            'manifestSha256': sha(manifest_bytes), 'inventorySha256': sha(inventory_bytes),
            'documents': documents, 'summary': {'documents': len(documents), 'pages': sum(d['pageCount'] for d in documents),
            'selections': sum(d['selectionCount'] for d in documents)},
            'limitations': ['Selections are not appearances or complete registration lists.',
                            'Same name/DOB in a second match is corroboration, not automatic canonical identity.',
                            'Printed season statistics are not extracted or promoted to season totals.']}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='Create the dated extraction once; never overwrite it')
    args = parser.parse_args()
    result = build()
    if args.write:
        with OUTPUT.open('x', encoding='utf-8') as out:
            json.dump(result, out, ensure_ascii=False, indent=2)
            out.write('\n')
        print(json.dumps(result['summary']))
    else:
        print(json.dumps(result, ensure_ascii=False, indent=2))
