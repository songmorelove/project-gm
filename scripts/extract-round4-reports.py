"""Read archived PDFs; emit candidate JSON to stdout. Never publish automatically.

Event types below were visually reviewed against both pages of each report.
Text extraction cannot identify the coloured goal/card/substitution icons.
"""
import hashlib
import json
import re
from pathlib import Path
import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'data-staging/thai-league-2/2026-27'
TYPES = {
 1: 'on off goal yellow on off on off on off goal goal on off yellow on off on off on off yellow yellow on off on off',
 2: 'on off on off on off on off yellow on off on off yellow on off on off on off on off',
 3: 'goal on off on off on off on off on off on off yellow on off on off on off on off goal yellow',
 4: 'goal goal yellow on off on off on off goal on off on off on off goal on off on off goal goal on off on off yellow yellow goal yellow',
 5: 'yellow yellow on off yellow on off on off on off goal yellow goal yellow yellow on off on off on off yellow goal on off on off',
 6: 'goal yellow yellow yellow on off on off on off on off on off yellow yellow yellow on off on off on off on off on off yellow',
 7: 'goal on off yellow on off on off on off on off on off on off goal on off yellow',
}

def clean(value):
    return ' '.join((value or '').split())

def _cells(row, width, where):
    if not isinstance(row, (list, tuple)) or len(row) != width:
        raise ValueError(f'{where}: expected {width} columns')
    if any(cell is not None and not isinstance(cell, str) for cell in row):
        raise ValueError(f'{where}: unexpected non-text cell')
    return [clean(cell) for cell in row]


def _document_text(pdf, kind):
    if not pdf.pages:
        raise ValueError(f'{kind}: document has no pages')
    texts = [page.extract_text() for page in pdf.pages]
    if any(not isinstance(text, str) or not text.strip() for text in texts):
        raise ValueError(f'{kind}: missing page text')
    if texts[0].splitlines()[0].strip() != kind:
        raise ValueError(f'{kind}: unexpected document heading')
    text = '\n'.join(texts)
    numbers = re.findall(r'Match No\.\s*([0-9]+)', text)
    if not numbers or len(set(numbers)) != 1:
        raise ValueError(f'{kind}: missing or conflicting Match No.')
    return text, int(numbers[0])


def read_pdf_observations(starting_path, report_path):
    """Read the observed EN table layout without assigning event icons or identity.

    Row coordinates are one-based in pdfplumber's extracted tables. Names retain
    published case, while whitespace is normalized. Unknown layouts fail closed;
    this is a compatibility reader, not a general PDF or football-fact parser.
    """
    lineups = {'home': [], 'away': []}
    teams = []
    starter = {}
    numbers = {}
    closed = set()
    with pdfplumber.open(starting_path) as pdf:
        start_text, starting_number = _document_text(pdf, 'STARTING LIST')
        starting_pages = len(pdf.pages)
        for page_number, page in enumerate(pdf.pages, 1):
            tables = page.extract_tables()
            if not tables:
                raise ValueError(f'Starting List page {page_number}: no tables')
            for table_number, table in enumerate(tables, 1):
                where = f'Starting List page {page_number} table {table_number}'
                if not isinstance(table, (list, tuple)) or len(table) < 4:
                    raise ValueError(f'{where}: missing table header or body')
                header = _cells(table[0], 12, where)
                team = header[0]
                if not team or any(header[i] for i in range(1, 12) if i != 5):
                    raise ValueError(f'{where}: unexpected team header')
                columns = _cells(table[1], 12, where)
                if columns != ['#', 'Name', 'Pos', 'Jersey Name', 'DOB',
                               'Competition Statistic', '', '', '', '', '', '']:
                    raise ValueError(f'{where}: unexpected lineup column header')
                stats = _cells(table[2], 12, where)
                if stats != ['', '', '', '', '', 'MP', 'Min', 'GF', 'GA', 'Y', '2Y', 'R']:
                    raise ValueError(f'{where}: unexpected statistic header')
                if team not in teams:
                    if len(teams) == 2:
                        raise ValueError(f'{where}: unexpected third team {team}')
                    teams.append(team)
                    starter[team] = True
                    numbers[team] = set()
                if team in closed:
                    raise ValueError(f'{where}: table after team staff footer')
                side = ['home', 'away'][teams.index(team)]
                for row_number, raw_row in enumerate(table[3:], 4):
                    location = f'{where} row {row_number}'
                    row = _cells(raw_row, 12, location)
                    if team in closed:
                        raise ValueError(f'{location}: row after team staff footer')
                    if row[0] == 'Substitutes':
                        if not starter[team] or any(row[1:]):
                            raise ValueError(f'{location}: unexpected Substitutes row')
                        starter[team] = False
                        continue
                    if row[0].startswith('Head Coach:'):
                        if (not row[2].startswith('Team Manager:')
                                or any(row[i] for i in range(1, 12) if i != 2)):
                            raise ValueError(f'{location}: unexpected team staff footer')
                        closed.add(team)
                        continue
                    if not re.fullmatch(r'[0-9]+', row[0]) or not row[1] or not row[2]:
                        raise ValueError(f'{location}: unexpected lineup row')
                    number = int(row[0])
                    if number in numbers[team]:
                        raise ValueError(f'{location}: duplicate player number {number}')
                    numbers[team].add(number)
                    raw_name = row[1]
                    name = re.sub(r'(?:\s+(?:\(C\)|GK|F|A|S|U21|U23))+$', '', raw_name)
                    if not name:
                        raise ValueError(f'{location}: missing player name')
                    lineups[side].append(dict(number=number, name=name,
                        position=row[2], starter=starter[team], captain='(C)' in raw_name,
                        page=page_number, table=table_number, row=row_number,
                        rawName=raw_name, jerseyName=row[3], dobRaw=row[4]))
    if len(teams) != 2 or any(not rows for rows in lineups.values()):
        raise ValueError('Starting List: expected two nonempty team lineups')
    if closed != set(teams) or any(starter.values()):
        raise ValueError('Starting List: missing Substitutes marker or staff footer')

    event_rows = []
    seen_events_header = False
    with pdfplumber.open(report_path) as pdf:
        report_text, report_number = _document_text(pdf, 'MATCH REPORT')
        report_pages = len(pdf.pages)
        if starting_number != report_number:
            raise ValueError('Starting List and Match Report Match No. differ')
        for page_number, page in enumerate(pdf.pages, 1):
            tables = page.extract_tables()
            if not tables:
                raise ValueError(f'Match Report page {page_number}: no event tables')
            for table_number, table in enumerate(tables, 1):
                where = f'Match Report page {page_number} table {table_number}'
                if not isinstance(table, (list, tuple)) or not table:
                    raise ValueError(f'{where}: empty event table')
                for row_number, row in enumerate(table, 1):
                    location = f'{where} row {row_number}'
                    raw = _cells(row, 1, location)[0]
                    if raw == 'Match Events':
                        if row_number != 1:
                            raise ValueError(f'{location}: misplaced event header')
                        seen_events_header = True
                        continue
                    if not seen_events_header:
                        raise ValueError(f'{location}: missing Match Events header')
                    times = re.findall(r"([0-9]+(?:\+[0-9]+)?)'", raw)
                    players = re.findall(r'\[([0-9]+)\]', raw)
                    if len(times) != 1 or len(players) != 1:
                        raise ValueError(f'{location}: unexpected event time/player')
                    time = times[0] + "'"
                    if raw.startswith(time + ' '):
                        side, body = 'away', raw[len(time):].strip()
                    elif raw.endswith(' ' + time):
                        side, body = 'home', raw[:-len(time)].strip()
                    else:
                        raise ValueError(f'{location}: time must identify one event side')
                    match = re.fullmatch(r'([^\[\]]+?) \[([0-9]+)\](?: \([^\[\]]*\))?', body)
                    if not match or not clean(match[1]):
                        raise ValueError(f'{location}: unexpected event name/jersey layout')
                    event_rows.append(dict(order=len(event_rows) + 1, page=page_number,
                        table=table_number, row=row_number, rawText=raw,
                        minuteRaw=times[0], side=side, player=int(players[0]), name=clean(match[1])))
    if not seen_events_header:
        raise ValueError('Match Report: missing Match Events header')
    return dict(startingText=start_text, reportText=report_text,
        startingPages=starting_pages, reportPages=report_pages,
        teams=teams, lineups=lineups, eventRows=event_rows)


def extract(card, files, fixture, round_number=4, reviewed_types=None):
    folder = BASE / f'round{round_number}-card-{card}'
    observation = read_pdf_observations(folder / 'starting-list-en.pdf', folder / 'match-report-en.pdf')
    report_text = observation['reportText']
    match_number = int(re.search(r'Match No\.\s*(\d+)', report_text)[1])
    old_keys = ('number', 'name', 'position', 'starter', 'captain')
    lineups = {side: [{key: row[key] for key in old_keys} for row in rows]
               for side, rows in observation['lineups'].items()}
    raw = observation['eventRows']
    types = (reviewed_types if reviewed_types is not None else TYPES[card]).split()
    assert len(raw) == len(types), (card, len(raw), len(types), raw)
    events = []
    pending = None
    for row, kind in zip(raw, types):
        minute_text = row['minuteRaw']
        minute = minute_text if '+' in minute_text else int(minute_text)
        side = row['side']
        player = row['player']
        event = dict(minute=minute, side=side, type=kind, player=player)
        if kind == 'on':
            assert pending is None
            pending = event
        elif kind == 'off':
            assert pending and pending['minute'] == minute and pending['side'] == side
            pending.update(type='substitution', out=player)
            events.append(pending)
            pending = None
        else:
            assert pending is None
            events.append(event)
    assert pending is None
    # First-half stoppage time precedes second-half kickoff even if PDF sorts it later.
    events.sort(key=lambda e: tuple(int(x) for x in (str(e['minute']).split('+') + ['0'])[:2]))
    documents = [{**f, 'sha256': hashlib.sha256((folder / f['filename']).read_bytes()).hexdigest()} for f in files]
    return dict(classification='Public Fact', season='2026/27', tournament=226,
        sourceMatchNumber=match_number, date=fixture['date'], kickoff=fixture['kickoffAsDisplayed'],
        venue=fixture['venue'], home=fixture['home'], away=fixture['away'],
        homeScore=fixture['homeScore'], awayScore=fixture['awayScore'],
        attendance=int(re.search(r'Audiences:\s*([\d,]+)', report_text)[1].replace(',', '')),
        referee=clean(re.search(r'Referee:\s*(.*?)\s*Fifth Official:', report_text)[1]),
        formation=None, statistics=None,
        lineage=dict(observedOn='2026-09-26', sourceUrl='https://thaileague.co.th/results/224',
            documents=documents, review='All PDF pages visually reviewed. Starting List supplies names, positions, selection and captains; Match Report supplies events. Event icons manually classified. First-half stoppage events ordered before second half.',
            notes=['Match 28: away 42 booked at 87 after being substituted at 86; retained as published.'] if card == 7 else []),
        lineups=lineups, events=events)

if __name__ == '__main__':
    manifest = json.loads((BASE / 'round-4-documents.json').read_text(encoding='utf-8'))
    fixtures = json.loads((BASE / 'matches-normalized.json').read_text(encoding='utf-8'))['matches']
    reports = [extract(d['cardIndex'], d['files'], fixtures[d['cardIndex']]) for d in manifest['documents']]
    print(json.dumps(reports, ensure_ascii=True, indent=2))
