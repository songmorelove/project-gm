"""Offline PDF extraction review; stdout only, never an application import packet.

Requires an integrity-checked availability ledger and a byte-bound manual review.
Uses the existing PDF reader, never current-season fixture or icon defaults.
"""
import argparse
import hashlib
import importlib.util
import json
import re
import shutil
import subprocess
import unicodedata
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('report_pdf_reader', ROOT / 'scripts/extract-round4-reports.py')
READER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(READER)
KINDS = {'goal', 'penalty_goal', 'own_goal', 'yellow', 'second_yellow', 'red',
         'on', 'off', 'shootout_attempt', 'unresolved'}
DOCUMENT_ISSUE_CODES = {'SELECTION_NAME_REQUIRES_REVIEW', 'SOURCE_EVENT_CONFLICT'}
MONTHS = 'January February March April May June July August September October November December'.split()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def normalized(value):
    return ' '.join(unicodedata.normalize('NFKC', value).split()).upper()


def ordered_header_teams(head, kind, teams):
    expected = (' VS ' if kind == 'STARTING LIST' else ' ').join(teams)
    if normalized(head) == normalized(expected):
        return True
    # The supported Starting List layout wraps the HOME suffix below both
    # columns. Match the complete two-line shape, never unordered team tokens.
    lines = [normalized(line) for line in head.splitlines() if line.strip()]
    home, away = [normalized(team) for team in teams]
    return (kind == 'STARTING LIST' and home.endswith(' FC') and
            lines == [f'{home[:-3]} VS {away}', 'FC'])


def header(text, kind, context, teams):
    require(text.splitlines()[0] == kind, 'DOCUMENT_KIND_MISMATCH')
    numbers = re.findall(r'Match No\.\s*(\d+)', text)
    require(numbers == [str(context['sourceMatchNumber'])], 'PRINTED_MATCH_NUMBER_MISMATCH')
    dates = list(re.finditer(r'(?m)^(\d{1,2}) (' + '|'.join(MONTHS) +
                            r') (\d{4}) (\d{2}:\d{2})(?: ([^\n]+))?$', text))
    require(len(dates) == 1, 'PDF_DATE_HEADER_MISSING_OR_AMBIGUOUS')
    date = dates[0]
    stamp = datetime(int(date[3]), MONTHS.index(date[2]) + 1, int(date[1])).date().isoformat()
    datetime.strptime(date[4], '%H:%M')
    require(stamp == context['date'], 'PDF_DATE_CONTEXT_MISMATCH')
    number_end = re.search(r'Match No\.\s*\d+', text).end()
    head = text[number_end:date.start()]
    if kind == 'MATCH REPORT':
        head = re.sub(r'(?m)^\d+(?:\(\d+\))? - \d+(?:\(\d+\))?$', '', head)
    venue = date[5]
    if venue is None:
        # A long venue can straddle the date in extracted reading order. Only
        # accept the observed single prefix / date / Stadium layout, anchored
        # to the next metadata section. Unknown wrapping remains fail-closed.
        lines = [READER.clean(line) for line in head.splitlines() if line.strip()]
        following = [READER.clean(line) for line in text[date.end():].splitlines() if line.strip()]
        next_section = 'Referee:' if kind == 'STARTING LIST' else 'Audiences:'
        require(len(lines) >= 2 and len(following) >= 2 and
                following[0] == 'Stadium' and following[1].startswith(next_section),
                'PDF_WRAPPED_VENUE_LAYOUT_UNSUPPORTED')
        venue = f'{lines[-1]} {following[0]}'
        head = '\n'.join(lines[:-1])
    require(ordered_header_teams(head, kind, teams), 'PDF_HEADER_TEAM_MISMATCH')
    result = {'sourceMatchNumber': int(numbers[0]), 'date': stamp,
              'kickoffAsPrinted': date[4], 'venueAsPrinted': READER.clean(venue)}
    if kind == 'MATCH REPORT':
        scores = re.findall(r'(?m)^(\d+)(?:\((\d+)\))? - (\d+)(?:\((\d+)\))?$', text[:date.start()])
        require(len(scores) == 1, 'PDF_SCORE_HEADER_MISSING_OR_AMBIGUOUS')
        home, home_p, away, away_p = scores[0]
        require(bool(home_p) == bool(away_p), 'PARTIAL_SHOOTOUT_SCORE')
        result['score'] = {'home': int(home), 'away': int(away),
                           'shootout': {'home': int(home_p), 'away': int(away_p)} if home_p else None}
    return result


def classify_rows(rows, reviews, lineups, score):
    """Bind each manual icon decision to its exact source row, without time sorting."""
    require(isinstance(reviews, list) and len(reviews) == len(rows), 'ICON_REVIEW_COUNT_MISMATCH')
    events, shootout, unresolved, unsupported, issues = [], [], [], [], []
    players = {side: {p['number']: p for p in lineups[side]} for side in ('home', 'away')}
    active = {side: {p['number'] for p in lineups[side] if p['starter']} for side in players}
    appeared = {side: set(numbers) for side, numbers in active.items()}
    dismissed = {side: set() for side in players}
    pending = None
    for row, review in zip(rows, reviews):
        require(isinstance(review, dict), 'INVALID_ICON_REVIEW')
        expected = {key: row[key] for key in ('order', 'page', 'table', 'row', 'minuteRaw', 'side', 'player')}
        expected['rawTextSha256'] = sha(row['rawText'].encode('utf-8'))
        require(review.get('locator') == expected, 'ICON_REVIEW_ROW_MISMATCH')
        kind = review.get('kind')
        require(isinstance(kind, str) and kind in KINDS, 'UNREVIEWED_EVENT_KIND')
        require(isinstance(review.get('evidence'), str) and bool(review['evidence'].strip()), 'ICON_EVIDENCE_REQUIRED')
        player = players[row['side']].get(row['player'])
        require(player is not None, 'EVENT_PLAYER_NOT_IN_MATCH_SELECTION')
        if normalized(player['name']) != normalized(row['name']):
            issues.append({'code': 'EVENT_NAME_REQUIRES_REVIEW', 'order': row['order'],
                           'selectionName': player['name'], 'eventName': row['name']})
        event = {**row, 'type': kind, 'reviewEvidence': review['evidence']}
        if kind == 'on':
            require(pending is None, 'UNPAIRED_SUBSTITUTION_ON')
            pending = event
            continue
        if kind == 'off':
            require(pending is not None and pending['side'] == row['side'] and
                    pending['minuteRaw'] == row['minuteRaw'] and pending['player'] != row['player'],
                    'SUBSTITUTION_PAIR_MISMATCH')
            side = row['side']
            if (pending['player'] in appeared[side] or pending['player'] in dismissed[side]
                    or row['player'] not in active[side]):
                issues.append({'code': 'SUBSTITUTION_STATE_REQUIRES_REVIEW',
                               'orders': [pending['order'], row['order']]})
            else:
                active[side].remove(row['player'])
                active[side].add(pending['player'])
                appeared[side].add(pending['player'])
            events.append({'type': 'substitution', 'minuteRaw': row['minuteRaw'], 'side': row['side'],
                           'playerIn': pending['player'], 'playerOut': row['player'],
                           'sourceOrders': [pending['order'], row['order']],
                           'sourceRows': [pending, event]})
            pending = None
            continue
        require(pending is None, 'UNPAIRED_SUBSTITUTION_ON')
        if kind == 'shootout_attempt':
            require(score['shootout'] is not None, 'SHOOTOUT_WITHOUT_REVIEWED_SCORE_CONTEXT')
            # Neither 0 minutes, source row order nor a ball glyph establishes kick outcome/order.
            event.update(outcome=None, kickSequence=None)
            shootout.append(event)
        elif kind == 'unresolved':
            unresolved.append(event)
        elif kind == 'red':
            unsupported.append(event)
        else:
            events.append(event)
        if kind in {'goal', 'penalty_goal', 'own_goal'} and row['player'] not in active[row['side']]:
            issues.append({'code': 'SCORER_SELECTION_STATE_REQUIRES_REVIEW', 'order': row['order']})
        if kind in {'red', 'second_yellow'}:
            dismissed[row['side']].add(row['player'])
            active[row['side']].discard(row['player'])
    require(pending is None, 'UNPAIRED_SUBSTITUTION_ON')
    goals = {'home': 0, 'away': 0}
    for event in events:
        if event['type'] in {'goal', 'penalty_goal', 'own_goal'}:
            side = event['side']
            goals[('away' if side == 'home' else 'home') if event['type'] == 'own_goal' else side] += 1
    if goals != {side: score[side] for side in ('home', 'away')}:
        issues.append({'code': 'CONFIRMED_GOALS_SCORE_MISMATCH', 'confirmed': goals})
    if unresolved:
        issues.append({'code': 'UNRESOLVED_EVENT_SEMANTICS', 'orders': [r['order'] for r in unresolved]})
    if unsupported:
        issues.append({'code': 'RUNTIME_UNSUPPORTED_DIRECT_RED', 'orders': [r['order'] for r in unsupported]})
    if shootout:
        issues.append({'code': 'SHOOTOUT_SEPARATE_FROM_RUNTIME_EVENTS', 'count': len(shootout)})
    return {'inPlayCandidateEvents': events, 'shootoutObservations': shootout,
            'unresolvedObservations': unresolved, 'unsupportedEventObservations': unsupported,
            'confirmedGoalCount': goals, 'issues': issues}


def document_issues(observation, manual):
    """Retain manual cross-document conflicts without inferring roster or event facts."""
    issues = manual.get('documentIssues', [])
    require(isinstance(issues, list), 'INVALID_DOCUMENT_ISSUES')
    pages = {'starting_list': observation['startingPages'], 'match_report': observation['reportPages']}
    players = {side: {player['number'] for player in rows}
               for side, rows in observation['lineups'].items()}
    for issue in issues:
        require(isinstance(issue, dict) and set(issue) == {'code', 'evidence', 'references'},
                'INVALID_DOCUMENT_ISSUE')
        require(isinstance(issue['code'], str) and issue['code'] in DOCUMENT_ISSUE_CODES,
                'INVALID_DOCUMENT_ISSUE_CODE')
        require(isinstance(issue['evidence'], str) and bool(issue['evidence'].strip()),
                'DOCUMENT_ISSUE_EVIDENCE_REQUIRED')
        references = issue['references']
        require(isinstance(references, list) and bool(references), 'DOCUMENT_ISSUE_REFERENCES_REQUIRED')
        for reference in references:
            require(isinstance(reference, dict) and
                    set(reference) == {'kind', 'page', 'side', 'player', 'context'},
                    'INVALID_DOCUMENT_ISSUE_REFERENCE')
            require(isinstance(reference['kind'], str) and reference['kind'] in pages and
                    type(reference['page']) is int and 1 <= reference['page'] <= pages[reference['kind']],
                    'DOCUMENT_ISSUE_PAGE_MISMATCH')
            require(isinstance(reference['side'], str) and reference['side'] in players and
                    type(reference['player']) is int and reference['player'] in players[reference['side']],
                    'DOCUMENT_ISSUE_SELECTION_MISMATCH')
            require(isinstance(reference['context'], str) and bool(reference['context'].strip()),
                    'DOCUMENT_ISSUE_CONTEXT_REQUIRED')
    return issues


def review_pair(observation, context, manual):
    teams = [context['printedHomeTeam'], context['printedAwayTeam']]
    require([normalized(t) for t in observation['teams']] == [normalized(t) for t in teams], 'LINEUP_TEAMS_MISMATCH')
    require(manual.get('startingPagesInspected') == list(range(1, observation['startingPages'] + 1)) and
            manual.get('reportPagesInspected') == list(range(1, observation['reportPages'] + 1)), 'PAGE_REVIEW_INCOMPLETE')
    start = header(observation['startingText'], 'STARTING LIST', context, teams)
    report = header(observation['reportText'], 'MATCH REPORT', context, teams)
    require(all(start[key] == report[key] for key in start), 'PAIR_HEADER_MISMATCH')
    require(manual.get('score') == report['score'], 'REVIEWED_SCORE_MISMATCH')
    counts = {}
    for side, players in observation['lineups'].items():
        require(len({p['number'] for p in players}) == len(players), 'DUPLICATE_SELECTION_NUMBER')
        counts[side] = {'starters': sum(p['starter'] for p in players),
                        'bench': sum(not p['starter'] for p in players)}
        require(counts[side]['starters'] == 11, 'STARTING_XI_COUNT_MISMATCH')
        require(sum(p['captain'] for p in players) == 1, 'CAPTAIN_REVIEW_REQUIRED')
    require(counts == manual.get('selectionCounts'), 'SELECTION_REVIEW_COUNT_MISMATCH')
    source_issues = document_issues(observation, manual)
    reviewed = classify_rows(observation['eventRows'], manual.get('events'), observation['lineups'], report['score'])
    reviewed['issues'].extend(source_issues)
    return {'header': report, 'selectionCounts': counts, 'lineups': observation['lineups'],
            'rawEventRows': observation['eventRows'], **reviewed,
            'extractionChecksPassed': not reviewed['issues'], 'canImport': False,
            'identityBindings': [], 'assists': None, 'minutesPlayed': None,
            'formation': None, 'matchDuration': None}


def extract_review(ledger_path, inventory_path, review_path):
    ledger_path, inventory_path, review_path = [Path(p).resolve(strict=True) for p in (ledger_path, inventory_path, review_path)]
    ledger_bytes, inventory_bytes, review_bytes = [p.read_bytes() for p in (ledger_path, inventory_path, review_path)]
    ledger, manual = json.loads(ledger_bytes), json.loads(review_bytes)
    require(isinstance(manual, dict) and manual.get('schemaVersion') == 1 and
            manual.get('canImport') is False and manual.get('status') == 'OFFLINE_EXTRACTION_REVIEW', 'INVALID_REVIEW_SCOPE')
    require(manual.get('ledgerSha256') == sha(ledger_bytes) and
            manual.get('inventorySha256') == sha(inventory_bytes), 'REVIEW_SOURCE_BYTES_MISMATCH')
    require(manual.get('tournamentId') == ledger.get('tournamentId') and
            manual.get('seasonLabel') == ledger.get('seasonLabel'), 'REVIEW_EDITION_MISMATCH')
    # Use the existing complete inventory/availability audit, not a weaker duplicate gate.
    node = shutil.which('node')
    require(node is not None, 'NODE_REQUIRED_FOR_OFFLINE_INVENTORY_AUDIT')
    audit = subprocess.run([node, str(ROOT / 'scripts/audit-report-availability.mjs'),
                            str(ledger_path), str(inventory_path)], capture_output=True, text=True,
                           encoding='utf-8', timeout=60, check=False)
    require(audit.returncode == 0, 'AVAILABILITY_AUDIT_FAILED')
    require(json.loads(audit.stdout).get('integrityOk') is True, 'AVAILABILITY_AUDIT_FAILED')
    require(isinstance(manual.get('matches'), list) and len(manual['matches']) > 0, 'EMPTY_REVIEW')
    by_match, seen, results = {}, set(), []
    for entry in ledger['entries']:
        if entry['language'] == 'en' and entry['status'] == 'available':
            attempt = entry['attempts'][-1]
            if attempt['outcome'] == 'available' and attempt.get('archive'):
                by_match.setdefault(entry['providerMatchId'], {})[entry['kind']] = attempt
    for match in manual['matches']:
        require(isinstance(match, dict) and type(match.get('providerMatchId')) is int, 'INVALID_MATCH_REVIEW')
        provider_id = match['providerMatchId']
        require(provider_id not in seen, 'DUPLICATE_MATCH_REVIEW')
        seen.add(provider_id)
        pair = by_match.get(provider_id, {})
        require(set(pair) == {'starting_list', 'match_report'}, 'ARCHIVED_PAIR_REQUIRED')
        paths, documents = {}, []
        for kind, attempt in pair.items():
            archive = attempt['archive']
            path = (ledger_path.parent / archive['filename']).resolve(strict=True)
            require(path.is_relative_to(ledger_path.parent), 'ARCHIVE_PATH_OUTSIDE_LEDGER')
            raw = path.read_bytes()
            require(sha(raw) == archive['sha256'] and len(raw) == archive['bytes'], 'ARCHIVE_CHANGED')
            paths[kind] = path
            documents.append({'kind': kind, **archive})
        observation = READER.read_pdf_observations(paths['starting_list'], paths['match_report'])
        for kind, attempt in pair.items():
            require(sha(paths[kind].read_bytes()) == attempt['archive']['sha256'], 'ARCHIVE_CHANGED_DURING_EXTRACTION')
        require(observation['startingPages'] == pair['starting_list']['pageCount'] and
                observation['reportPages'] == pair['match_report']['pageCount'], 'ARCHIVED_PAGE_COUNT_MISMATCH')
        result = review_pair(observation, pair['match_report']['contextReview'], match)
        results.append({'providerMatchId': provider_id, 'tournamentId': ledger['tournamentId'],
                        'seasonLabel': ledger['seasonLabel'], 'documents': documents, **result})
    return {'schemaVersion': 1, 'status': 'OFFLINE_EXTRACTION_REVIEW', 'canImport': False,
            'allScopeComplete': False, 'reviewId': manual.get('reviewId'),
            'reviewSha256': sha(review_bytes), 'ledgerSha256': sha(ledger_bytes),
            'inventorySha256': sha(inventory_bytes), 'matches': results,
            'limitations': ['Match-local observations only; no canonical fixture/player bindings.',
                            'Manual icon review is mandatory and bound to each exact row and PDF bytes.',
                            'Source row order retained, not certified chronology or elapsed minutes.',
                            'Starting List cumulative competition statistics are not match statistics.',
                            'Checks do not establish registration completeness, assists, duration or publication readiness.']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ledger', required=True)
    parser.add_argument('--inventory', required=True)
    parser.add_argument('--review', required=True)
    args = parser.parse_args()
    try:
        # JSON escapes preserve Unicode even on Windows terminals with a legacy code page.
        print(json.dumps(extract_review(args.ledger, args.inventory, args.review), ensure_ascii=True, indent=2))
    except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError) as error:
        parser.exit(1, f'Extraction review failed: {error}\n')


if __name__ == '__main__':
    main()
