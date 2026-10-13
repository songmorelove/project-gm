"""Offline candidate/review checks; never identity approval or publication."""
import copy
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[3]
SPEC = importlib.util.spec_from_file_location(
    'report_compatibility', ROOT / 'scripts/extract-report-compatibility.py')
API = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(API)
BASE = ROOT / 'data-staging/thai-league-2/2025-26'
REVIEW_PATH = BASE / 'edition-208-extraction-review.json'
CONTEXT = dict(sourceMatchNumber=312, date='2026-05-23',
               printedHomeTeam='HOME FC', printedAwayTeam='AWAY FC')


def lineups():
    return {side: [dict(number=number, name=f'{side} player {number}',
                        starter=number <= 11, captain=number == 1, position='MF')
                   for number in range(1, 14)] for side in ('home', 'away')}


def row(order=1, minute='12', side='home', player=1, page=1, table=1, source_row=None):
    name = f'{side} player {player}'
    raw = f"{name} [{player}] (SHIRT) {minute}'" if side == 'home' else f"{minute}' {name} [{player}] (SHIRT)"
    return dict(order=order, page=page, table=table, row=source_row or order,
                minuteRaw=minute, side=side, player=player, name=name, rawText=raw)


def decision(event_row, kind='yellow'):
    locator = {key: event_row[key] for key in
               ('order', 'page', 'table', 'row', 'minuteRaw', 'side', 'player')}
    locator['rawTextSha256'] = hashlib.sha256(event_row['rawText'].encode()).hexdigest()
    return dict(locator=locator, kind=kind, evidence='Synthetic visual decision, not a football fact.')


def text(kind='MATCH REPORT', score='0 - 0', date='23 May 2026', kickoff='18:00', venue='STADIUM'):
    body = f'{kind}\nMatch No. 312\nHOME FC\n'
    body += f'{score}\n' if kind == 'MATCH REPORT' else 'VS\n'
    return body + f'AWAY FC\n{date} {kickoff} {venue}\nBODY'


def wrapped_venue_text(kind='MATCH REPORT', prefix='LONG VENUE NAME'):
    metadata = 'Referee: REVIEWED NAME' if kind == 'STARTING LIST' else 'Audiences: 123'
    return text(kind).replace('23 May 2026 18:00 STADIUM\nBODY',
        f'{prefix}\n23 May 2026 18:00\nStadium\n{metadata}\nBODY')


def pair():
    observation = dict(teams=['HOME FC', 'AWAY FC'], startingPages=2, reportPages=2,
        startingText=text('STARTING LIST'), reportText=text(), lineups=lineups(), eventRows=[])
    manual = dict(startingPagesInspected=[1, 2], reportPagesInspected=[1, 2],
        score=dict(home=0, away=0, shootout=None),
        selectionCounts={side: dict(starters=11, bench=2) for side in ('home', 'away')}, events=[])
    return observation, copy.deepcopy(CONTEXT), manual


class HeaderTests(unittest.TestCase):
    def test_prior_edition_printed_header_is_read_without_current_season_default(self):
        result = API.header(text(score='2(5) - 1(4)'), 'MATCH REPORT', CONTEXT, ['HOME FC', 'AWAY FC'])
        self.assertEqual(result, dict(sourceMatchNumber=312, date='2026-05-23',
            kickoffAsPrinted='18:00', venueAsPrinted='STADIUM',
            score=dict(home=2, away=1, shootout=dict(home=5, away=4))))
        self.assertNotIn('season', result)
        self.assertNotIn('tournament', result)

    def test_wrong_kind_match_number_date_and_order_are_rejected(self):
        cases = [('DOCUMENT_KIND_MISMATCH', text().replace('MATCH REPORT', 'STARTING LIST')),
                 ('PRINTED_MATCH_NUMBER_MISMATCH', text().replace('312', '37385')),
                 ('PRINTED_MATCH_NUMBER_MISMATCH', text() + '\nMatch No. 312'),
                 ('PDF_DATE_CONTEXT_MISMATCH', text(date='24 May 2026')),
                 ('PDF_HEADER_TEAM_MISMATCH', text().replace('HOME FC', 'HOME FC B')),
                 ('PDF_HEADER_TEAM_MISMATCH', text().replace('AWAY FC', 'AWAY FC ACADEMY')),
                 ('PDF_HEADER_TEAM_MISMATCH', text().replace('HOME FC', 'TEMP').replace('AWAY FC', 'HOME FC').replace('TEMP', 'AWAY FC')),
                 ('PDF_HEADER_TEAM_MISMATCH', text().replace('HOME FC', 'OTHER FC'))]
        for code, value in cases:
            with self.subTest(code=code), self.assertRaisesRegex(ValueError, code):
                API.header(value, 'MATCH REPORT', CONTEXT, ['HOME FC', 'AWAY FC'])

    def test_missing_ambiguous_and_impossible_dates_fail(self):
        for value in (text().replace('23 May', 'May 23'), text() + '\n23 May 2026 18:00 STADIUM',
                      text(date='31 February 2026'), text(kickoff='25:00')):
            with self.subTest(value=value), self.assertRaises(ValueError):
                API.header(value, 'MATCH REPORT', CONTEXT, ['HOME FC', 'AWAY FC'])

    def test_scores_require_one_complete_regular_and_optional_shootout_pair(self):
        for value in ('0 - 0\n0 - 0', '2(5) - 1', '2 - 1(4)', 'unknown'):
            with self.subTest(score=value), self.assertRaises(ValueError):
                API.header(text(score=value), 'MATCH REPORT', CONTEXT, ['HOME FC', 'AWAY FC'])


    def test_home_fc_wrap_requires_the_complete_ordered_two_line_shape(self):
        value = text('STARTING LIST').replace('HOME FC\nVS\nAWAY FC', 'HOME VS AWAY FC\nFC')
        result = API.header(value, 'STARTING LIST', CONTEXT, ['HOME FC', 'AWAY FC'])
        self.assertEqual(result['venueAsPrinted'], 'STADIUM')
        self.assertEqual(result['sourceMatchNumber'], 312)
        self.assertFalse(API.ordered_header_teams('HOME VS AWAY FC\nFC', 'MATCH REPORT', ['HOME FC', 'AWAY FC']))

    def test_home_fc_wrap_does_not_ignore_wrong_order_suffix_or_extra_text(self):
        for team_head in ('OTHER VS AWAY FC\nFC', 'AWAY VS HOME FC\nFC',
                          'HOME VS AWAY FC\nF.C.', 'HOME VS AWAY FC\nFC B',
                          'HOME VS AWAY FC B\nFC', 'HOME VS AWAY FC',
                          'HOME VS AWAY FC\nFC\nFC', 'HOME VS AWAY FC\nEXTRA\nFC'):
            value = text('STARTING LIST').replace('HOME FC\nVS\nAWAY FC', team_head)
            with self.subTest(head=team_head), self.assertRaisesRegex(ValueError, 'PDF_HEADER_TEAM_MISMATCH'):
                API.header(value, 'STARTING LIST', CONTEXT, ['HOME FC', 'AWAY FC'])
        value = text('STARTING LIST').replace('HOME FC\nVS\nAWAY FC', 'HOME VS AWAY FC\nFC')
        with self.assertRaisesRegex(ValueError, 'PDF_HEADER_TEAM_MISMATCH'):
            API.header(value, 'STARTING LIST', CONTEXT, ['HOME FC B', 'AWAY FC'])

    def test_venue_split_around_date_preserves_both_parts_and_date_checks(self):
        for kind in ('STARTING LIST', 'MATCH REPORT'):
            with self.subTest(kind=kind):
                result = API.header(wrapped_venue_text(kind), kind, CONTEXT, ['HOME FC', 'AWAY FC'])
                self.assertEqual(result['venueAsPrinted'], 'LONG VENUE NAME Stadium')
                self.assertEqual(result['date'], '2026-05-23')
                self.assertEqual(result['kickoffAsPrinted'], '18:00')
                with self.assertRaisesRegex(ValueError, 'PDF_DATE_CONTEXT_MISMATCH'):
                    API.header(wrapped_venue_text(kind).replace('23 May', '24 May'),
                               kind, CONTEXT, ['HOME FC', 'AWAY FC'])

    def test_venue_wrap_rejects_unknown_suffix_missing_boundary_or_extra_header_lines(self):
        for kind in ('STARTING LIST', 'MATCH REPORT'):
            original = wrapped_venue_text(kind)
            next_section = 'Referee:' if kind == 'STARTING LIST' else 'Audiences:'
            cases = [original.replace('\nStadium\n', '\nArena\n'),
                     original.replace('\nStadium\n', '\nStadium Annex\n'),
                     original.replace('\nStadium\n', '\nEXTRA\nStadium\n'),
                     original.replace(next_section, 'EXTRA\n' + next_section),
                     original.replace(next_section, 'Unknown:'),
                     original.replace('LONG VENUE NAME\n', ''),
                     original.replace('LONG VENUE NAME\n', 'EXTRA\nLONG VENUE NAME\n')]
            for value in cases:
                with self.subTest(kind=kind, value=value), self.assertRaises(ValueError):
                    API.header(value, kind, CONTEXT, ['HOME FC', 'AWAY FC'])

    def test_venue_wrap_keeps_ordered_team_match_number_and_score_guards(self):
        original = wrapped_venue_text()
        cases = [original.replace('HOME FC', 'OTHER FC'),
                 original.replace('HOME FC', 'TEMP').replace('AWAY FC', 'HOME FC').replace('TEMP', 'AWAY FC'),
                 original.replace('AWAY FC', 'AWAY FC B'), original.replace('312', '999'),
                 original.replace('0 - 0', '0 - 0\n1 - 1'),
                 original.replace('0 - 0', '2(5) - 1'),
                 original + '\n23 May 2026 18:00 OTHER STADIUM']
        for value in cases:
            with self.subTest(value=value), self.assertRaises(ValueError):
                API.header(value, 'MATCH REPORT', CONTEXT, ['HOME FC', 'AWAY FC'])


class PairTests(unittest.TestCase):
    def test_candidate_has_no_identity_minutes_assists_duration_or_import_authority(self):
        result = API.review_pair(*pair())
        self.assertTrue(result['extractionChecksPassed'])
        self.assertFalse(result['canImport'])
        self.assertEqual(result['identityBindings'], [])
        for field in ('assists', 'minutesPlayed', 'formation', 'matchDuration'):
            self.assertIsNone(result[field])

    def test_mismatched_ordered_teams_headers_pages_or_score_fail(self):
        cases = [
            ('LINEUP_TEAMS_MISMATCH', lambda o, m: o.update(teams=['AWAY FC', 'HOME FC'])),
            ('PAGE_REVIEW_INCOMPLETE', lambda o, m: m.update(reportPagesInspected=[1])),
            ('PAGE_REVIEW_INCOMPLETE', lambda o, m: m.update(startingPagesInspected=[2, 1])),
            ('PAIR_HEADER_MISMATCH', lambda o, m: o.update(startingText=text('STARTING LIST', kickoff='19:00'))),
            ('PAIR_HEADER_MISMATCH', lambda o, m: o.update(startingText=text('STARTING LIST', venue='OTHER'))),
            ('REVIEWED_SCORE_MISMATCH', lambda o, m: m['score'].update(home=1)),
            ('SELECTION_REVIEW_COUNT_MISMATCH', lambda o, m: m['selectionCounts']['away'].update(bench=9)),
        ]
        for code, change in cases:
            observation, context, manual = pair()
            change(observation, manual)
            with self.subTest(code=code), self.assertRaisesRegex(ValueError, code):
                API.review_pair(observation, context, manual)

    def test_duplicate_selection_missing_xi_and_captain_fail(self):
        cases = [
            ('DUPLICATE_SELECTION_NUMBER', lambda ps: ps.append(copy.deepcopy(ps[0]))),
            ('STARTING_XI_COUNT_MISMATCH', lambda ps: ps[0].update(starter=False)),
            ('CAPTAIN_REVIEW_REQUIRED', lambda ps: ps[0].update(captain=False)),
            ('CAPTAIN_REVIEW_REQUIRED', lambda ps: ps[1].update(captain=True)),
        ]
        for code, change in cases:
            observation, context, manual = pair()
            change(observation['lineups']['home'])
            with self.subTest(code=code), self.assertRaisesRegex(ValueError, code):
                API.review_pair(observation, context, manual)


    def test_wrapped_venue_must_match_between_documents_without_guessing(self):
        observation, context, manual = pair()
        observation.update(startingText=wrapped_venue_text('STARTING LIST'), reportText=wrapped_venue_text())
        result = API.review_pair(observation, context, manual)
        self.assertEqual(result['header']['venueAsPrinted'], 'LONG VENUE NAME Stadium')
        self.assertTrue(result['extractionChecksPassed'])
        for prefix in ('WRONG VENUE', 'LONG VENUE NAME ANNEX'):
            observation['startingText'] = wrapped_venue_text('STARTING LIST', prefix)
            with self.subTest(prefix=prefix), self.assertRaisesRegex(ValueError, 'PAIR_HEADER_MISMATCH'):
                API.review_pair(observation, context, manual)

    def test_wrapped_starting_venue_can_match_unwrapped_report_exactly(self):
        observation, context, manual = pair()
        observation.update(startingText=wrapped_venue_text('STARTING LIST'),
                           reportText=text(venue='LONG VENUE NAME Stadium'))
        self.assertEqual(API.review_pair(observation, context, manual)['header']['venueAsPrinted'],
                         'LONG VENUE NAME Stadium')


class DocumentIssueTests(unittest.TestCase):
    def issue(self, code='SELECTION_NAME_REQUIRES_REVIEW'):
        return dict(code=code, evidence='Synthetic unresolved source conflict.', references=[
            dict(kind='starting_list', page=1, side='home', player=12, context='Selection name A.'),
            dict(kind='match_report', page=2, side='home', player=12, context='Player summary name B.')])

    def test_unresolved_document_conflict_blocks_checks_without_rewriting_events_or_selection(self):
        for code in ('SELECTION_NAME_REQUIRES_REVIEW', 'SOURCE_EVENT_CONFLICT'):
            observation, context, manual = pair()
            source = row()
            observation['eventRows'] = [source]
            manual['events'] = [decision(source)]
            manual['documentIssues'] = [self.issue(code)]
            with self.subTest(code=code):
                result = API.review_pair(observation, context, manual)
                self.assertFalse(result['extractionChecksPassed'])
                self.assertFalse(result['canImport'])
                self.assertEqual(result['issues'], manual['documentIssues'])
                self.assertEqual(result['lineups'], observation['lineups'])
                self.assertEqual(result['inPlayCandidateEvents'][0]['type'], 'yellow')
                self.assertEqual(result['rawEventRows'], [source])
                self.assertEqual(result['identityBindings'], [])

    def test_optional_empty_document_issues_preserve_original_candidate_shape(self):
        observation, context, manual = pair()
        original = API.review_pair(observation, context, manual)
        manual['documentIssues'] = []
        self.assertEqual(API.review_pair(observation, context, manual), original)

    def test_invalid_document_issue_container_code_and_evidence_are_rejected(self):
        cases = [None, {}, '', [None], [{}],
                 [{**self.issue(), 'code': 'APPROVED_NAME_ALIAS'}],
                 [{**self.issue(), 'code': []}],
                 [{**self.issue(), 'evidence': '  '}],
                 [{**self.issue(), 'evidence': None}],
                 [{**self.issue(), 'references': None}],
                 [{**self.issue(), 'references': []}],
                 [{**self.issue(), 'ignoredIssue': 'must not be silently dropped'}]]
        for value in cases:
            observation, context, manual = pair()
            manual['documentIssues'] = value
            with self.subTest(value=value), self.assertRaises(ValueError):
                API.review_pair(observation, context, manual)

    def test_document_issue_references_require_valid_document_page_selection_and_context(self):
        reference = self.issue()['references'][0]
        changes = [('kind', 'other_pdf'), ('kind', []), ('page', 0), ('page', 3), ('page', True),
                   ('side', 'other'), ('side', []), ('player', 99), ('player', True),
                   ('context', ''), ('context', None), ('unvalidated', 'extra')]
        references = [None, {}, *[{**reference, key: value} for key, value in changes]]
        for value in references:
            observation, context, manual = pair()
            manual['documentIssues'] = [{**self.issue(), 'references': [value]}]
            with self.subTest(value=value), self.assertRaises(ValueError):
                API.review_pair(observation, context, manual)


class IconReviewTests(unittest.TestCase):
    def classify(self, rows, kinds=None, score=None):
        return API.classify_rows(rows, [decision(r, k) for r, k in zip(rows, kinds or ['yellow'] * len(rows))],
                                 lineups(), score or dict(home=0, away=0, shootout=None))

    def test_manual_review_requires_exact_count_kind_and_nonempty_evidence(self):
        source = row()
        for reviews in (None, [], [decision(source), decision(source)], [None],
                        [{**decision(source), 'kind': 'inferred_yellow'}],
                        [{**decision(source), 'evidence': ''}], [{**decision(source), 'evidence': '  '}]):
            with self.subTest(reviews=reviews), self.assertRaises(ValueError):
                API.classify_rows([source], reviews, lineups(), dict(home=0, away=0, shootout=None))

    def test_each_coordinate_side_player_minute_and_raw_text_is_byte_bound(self):
        source = row()
        for key, value in [('order', 2), ('page', 2), ('table', 2), ('row', 2),
                           ('side', 'away'), ('player', 2), ('minuteRaw', '13'),
                           ('rawText', source['rawText'] + ' changed')]:
            changed = {**source, key: value}
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, 'ICON_REVIEW_ROW_MISMATCH'):
                API.classify_rows([changed], [decision(source)], lineups(), dict(home=0, away=0, shootout=None))

    def test_player_must_be_in_same_side_selection(self):
        source = row(player=99)
        with self.assertRaisesRegex(ValueError, 'EVENT_PLAYER_NOT_IN_MATCH_SELECTION'):
            self.classify([source])

    def test_name_mismatch_remains_visible_and_blocks_extraction_check(self):
        observation, context, manual = pair()
        source = row()
        source['name'] = 'OTHER NAME'
        source['rawText'] = source['rawText'].replace('home player 1', 'OTHER NAME')
        observation['eventRows'] = [source]
        manual['events'] = [decision(source)]
        result = API.review_pair(observation, context, manual)
        self.assertFalse(result['extractionChecksPassed'])
        self.assertEqual(result['issues'][0]['code'], 'EVENT_NAME_REQUIRES_REVIEW')
        self.assertEqual(result['rawEventRows'][0], source)

    def test_whitespace_case_and_unicode_name_equivalence_does_not_infer_identity(self):
        source = row()
        source['name'] = ' HOME   PLAYER １ '
        result = self.classify([source])
        self.assertEqual(result['issues'], [])
        self.assertNotIn('canonicalPlayerId', result['inPlayCandidateEvents'][0])

    def test_shootout_is_separate_without_inferred_kick_result_sequence_or_elapsed_time(self):
        rows = [row(1, '0'), row(2, '0', 'away'), row(3, '81')]
        result = self.classify(rows, ['shootout_attempt', 'shootout_attempt', 'goal'],
                               dict(home=1, away=0, shootout=dict(home=5, away=4)))
        self.assertEqual(result['confirmedGoalCount'], {'home': 1, 'away': 0})
        self.assertEqual(len(result['inPlayCandidateEvents']), 1)
        self.assertEqual(len(result['shootoutObservations']), 2)
        for event in result['shootoutObservations']:
            self.assertEqual(event['minuteRaw'], '0')
            self.assertIsNone(event['outcome'])
            self.assertIsNone(event['kickSequence'])
        self.assertEqual([i['code'] for i in result['issues']], ['SHOOTOUT_SEPARATE_FROM_RUNTIME_EVENTS'])

    def test_shootout_requires_explicit_score_context(self):
        with self.assertRaisesRegex(ValueError, 'SHOOTOUT_WITHOUT_REVIEWED_SCORE_CONTEXT'):
            self.classify([row(minute='0')], ['shootout_attempt'])

    def test_unresolved_and_direct_red_are_retained_not_coerced_or_discarded(self):
        rows = [row(1, '81'), row(2, '90+11', 'away')]
        result = self.classify(rows, ['unresolved', 'red'])
        self.assertEqual(result['inPlayCandidateEvents'], [])
        self.assertEqual(result['unresolvedObservations'][0]['rawText'], rows[0]['rawText'])
        self.assertEqual(result['unsupportedEventObservations'][0]['type'], 'red')
        self.assertEqual([issue['code'] for issue in result['issues']],
                         ['UNRESOLVED_EVENT_SEMANTICS', 'RUNTIME_UNSUPPORTED_DIRECT_RED'])

    def test_own_goal_credits_opponent_without_changing_attributed_player(self):
        result = self.classify([row()], ['own_goal'], dict(home=0, away=1, shootout=None))
        self.assertEqual(result['confirmedGoalCount'], {'home': 0, 'away': 1})
        self.assertEqual(result['inPlayCandidateEvents'][0]['side'], 'home')
        self.assertEqual(result['inPlayCandidateEvents'][0]['player'], 1)
        self.assertEqual(result['issues'], [])

    def test_score_mismatch_is_an_issue_not_an_invented_goal(self):
        result = self.classify([row()], ['goal'], dict(home=2, away=0, shootout=None))
        self.assertEqual(len(result['inPlayCandidateEvents']), 1)
        self.assertEqual(result['issues'], [{'code': 'CONFIRMED_GOALS_SCORE_MISMATCH',
                                            'confirmed': {'home': 1, 'away': 0}}])

    def test_adjacent_substitution_pair_across_pages_keeps_both_source_coordinates(self):
        rows = [row(1, '90+7', player=12, page=1, source_row=20),
                row(2, '90+7', player=3, page=2, source_row=1)]
        result = self.classify(rows, ['on', 'off'])
        event = result['inPlayCandidateEvents'][0]
        self.assertEqual((event['type'], event['playerIn'], event['playerOut']), ('substitution', 12, 3))
        self.assertEqual(event['sourceOrders'], [1, 2])
        self.assertEqual([r['page'] for r in event['sourceRows']], [1, 2])
        self.assertEqual(event['minuteRaw'], '90+7')

    def test_substitution_requires_adjacent_same_side_same_minute_distinct_players(self):
        cases = [([row(player=12)], ['on']), ([row()], ['off']),
                 ([row(1, player=12), row(2, side='away')], ['on', 'off']),
                 ([row(1, player=12), row(2, minute='13')], ['on', 'off']),
                 ([row(1, player=12), row(2, player=12)], ['on', 'off']),
                 ([row(1, player=12), row(2), row(3)], ['on', 'yellow', 'off']),
                 ([row(1, player=12), row(2, player=13)], ['on', 'on'])]
        for rows, kinds in cases:
            with self.subTest(kinds=kinds), self.assertRaises(ValueError):
                self.classify(rows, kinds)

    def test_source_order_and_stoppage_notation_are_not_rewritten_to_elapsed_minutes(self):
        rows = [row(1, '46'), row(2, '45+5'), row(3, '91'), row(4, '90+11'), row(5, '111')]
        result = self.classify(rows)
        self.assertEqual([e['minuteRaw'] for e in result['inPlayCandidateEvents']],
                         ['46', '45+5', '91', '90+11', '111'])
        self.assertTrue(all('minute' not in e for e in result['inPlayCandidateEvents']))

    def test_impossible_substitutions_and_reentry_are_preserved_but_require_review(self):
        cases = [([row(1, player=1), row(2, player=2)], ['on', 'off']),
                 ([row(1, player=12), row(2, player=13)], ['on', 'off']),
                 ([row(1, player=12), row(2, player=1), row(3, minute='13', player=1),
                   row(4, minute='13', player=2)], ['on', 'off', 'on', 'off'])]
        for rows, kinds in cases:
            with self.subTest(kinds=kinds):
                result = self.classify(rows, kinds)
                self.assertIn('SUBSTITUTION_STATE_REQUIRES_REVIEW', [i['code'] for i in result['issues']])
                self.assertEqual(len(result['inPlayCandidateEvents']), len(rows) // 2)

    def test_inactive_scorer_is_flagged_and_bench_booking_is_not_a_false_error(self):
        for kind in ('goal', 'penalty_goal', 'own_goal'):
            score = dict(home=0 if kind == 'own_goal' else 1,
                         away=1 if kind == 'own_goal' else 0, shootout=None)
            with self.subTest(kind=kind):
                result = self.classify([row(player=12)], [kind], score)
                self.assertEqual(result['issues'], [{'code': 'SCORER_SELECTION_STATE_REQUIRES_REVIEW', 'order': 1}])
        result = self.classify([row(player=12)], ['yellow'])
        self.assertEqual(result['issues'], [])

    def test_sent_off_player_cannot_later_score_without_state_review(self):
        for dismissal in ('red', 'second_yellow'):
            rows = [row(1), row(2, minute='13')]
            with self.subTest(dismissal=dismissal):
                result = self.classify(rows, [dismissal, 'goal'], dict(home=1, away=0, shootout=None))
                self.assertIn('SCORER_SELECTION_STATE_REQUIRES_REVIEW', [i['code'] for i in result['issues']])


    def test_dismissed_unused_substitute_cannot_enter_and_become_an_active_scorer(self):
        rows = [row(1, player=12), row(2, minute='13', player=12),
                row(3, minute='13', player=1), row(4, minute='14', player=12)]
        for dismissal in ('red', 'second_yellow'):
            with self.subTest(dismissal=dismissal):
                result = self.classify(rows, [dismissal, 'on', 'off', 'goal'],
                                       dict(home=1, away=0, shootout=None))
                codes = [issue['code'] for issue in result['issues']]
                self.assertIn('SUBSTITUTION_STATE_REQUIRES_REVIEW', codes)
                self.assertIn('SCORER_SELECTION_STATE_REQUIRES_REVIEW', codes)
                substitution = next(e for e in result['inPlayCandidateEvents'] if e['type'] == 'substitution')
                self.assertEqual(substitution['sourceOrders'], [2, 3])
                self.assertEqual(result['confirmedGoalCount'], {'home': 1, 'away': 0})
                if dismissal == 'red':
                    self.assertIn('RUNTIME_UNSUPPORTED_DIRECT_RED', codes)
                    self.assertEqual(result['unsupportedEventObservations'][0]['order'], 1)


class ReviewSourceGateTests(unittest.TestCase):
    def test_manual_scope_and_source_byte_changes_fail_before_extraction_or_external_process(self):
        ledger = dict(tournamentId=208, seasonLabel='2025/26')
        with tempfile.TemporaryDirectory() as temporary:
            folder = Path(temporary)
            ledger_path, inventory_path, review_path = [folder / name for name in ('ledger.json', 'inventory.json', 'review.json')]
            ledger_path.write_text(json.dumps(ledger), encoding='utf-8')
            inventory_path.write_text('{}', encoding='utf-8')
            manual = dict(schemaVersion=1, canImport=False, status='OFFLINE_EXTRACTION_REVIEW',
                          tournamentId=208, seasonLabel='2025/26',
                          ledgerSha256=API.sha(ledger_path.read_bytes()),
                          inventorySha256=API.sha(inventory_path.read_bytes()))
            cases = [('canImport', True, 'INVALID_REVIEW_SCOPE'),
                     ('status', 'APPROVED', 'INVALID_REVIEW_SCOPE'),
                     ('ledgerSha256', '0' * 64, 'REVIEW_SOURCE_BYTES_MISMATCH'),
                     ('inventorySha256', '0' * 64, 'REVIEW_SOURCE_BYTES_MISMATCH'),
                     ('tournamentId', 226, 'REVIEW_EDITION_MISMATCH'),
                     ('seasonLabel', '2026/27', 'REVIEW_EDITION_MISMATCH')]
            for key, value, code in cases:
                review_path.write_text(json.dumps({**manual, key: value}), encoding='utf-8')
                with self.subTest(key=key), patch.object(API.subprocess, 'run') as run:
                    with self.assertRaisesRegex(ValueError, code):
                        API.extract_review(ledger_path, inventory_path, review_path)
                    run.assert_not_called()


class ArchivedReviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = API.extract_review(BASE / 'edition-208-report-availability-observation.json',
                                       BASE / 'edition-208-inventory-observation.json', REVIEW_PATH)

    def test_real_samples_are_three_prior_season_candidates_not_import_payloads(self):
        result = self.result
        self.assertFalse(result['canImport'])
        self.assertFalse(result['allScopeComplete'])
        self.assertEqual(result['status'], 'OFFLINE_EXTRACTION_REVIEW')
        self.assertEqual({r['providerMatchId'] for r in result['matches']}, {37042, 37386, 37385})
        self.assertEqual({r['header']['sourceMatchNumber'] for r in result['matches']}, {301, 307, 312})
        self.assertEqual(sum(len(r['lineups'][side]) for r in result['matches'] for side in ('home', 'away')), 131)
        self.assertEqual(sum(len(r['rawEventRows']) for r in result['matches']), 94)
        self.assertEqual(sum(e['type'] == 'substitution' for r in result['matches']
                             for e in r['inPlayCandidateEvents']), 30)
        self.assertEqual(sum(len(r['shootoutObservations']) for r in result['matches']), 10)
        self.assertEqual(sum(len(r['unresolvedObservations']) for r in result['matches']), 1)
        for report in result['matches']:
            self.assertEqual((report['tournamentId'], report['seasonLabel']), (208, '2025/26'))
            self.assertFalse(report['canImport'])
            self.assertEqual(report['identityBindings'], [])
            self.assertIsNone(report['minutesPlayed'])
            self.assertIsNone(report['assists'])
            self.assertEqual(len(report['documents']), 2)

    def test_final_shootout_and_unresolved_row_stay_outside_runtime_events(self):
        final = next(r for r in self.result['matches'] if r['providerMatchId'] == 37385)
        self.assertFalse(final['extractionChecksPassed'])
        self.assertEqual(final['header']['score'], {'home': 2, 'away': 1, 'shootout': {'home': 5, 'away': 4}})
        self.assertEqual(final['confirmedGoalCount'], {'home': 2, 'away': 1})
        self.assertEqual(len(final['shootoutObservations']), 10)
        for event in final['shootoutObservations']:
            self.assertIsNone(event['outcome'])
            self.assertIsNone(event['kickSequence'])
        self.assertEqual(len(final['unresolvedObservations']), 1)
        self.assertTrue(all(e['type'] not in ('shootout_attempt', 'unresolved')
                            for e in final['inPlayCandidateEvents']))

    def test_persisted_candidate_exactly_matches_fresh_offline_extraction(self):
        retained = json.loads((BASE / 'edition-208-extraction-candidate.json').read_text(encoding='utf-8'))
        self.assertEqual(retained, self.result)

    def test_optimized_cli_round_trips_unicode_under_windows_legacy_output_codec(self):
        environment = {**os.environ, 'PYTHONIOENCODING': 'cp1252'}
        process = subprocess.run([
            sys.executable, '-O', str(ROOT / 'scripts/extract-report-compatibility.py'),
            '--ledger', str(BASE / 'edition-208-report-availability-observation.json'),
            '--inventory', str(BASE / 'edition-208-inventory-observation.json'),
            '--review', str(REVIEW_PATH)],
            capture_output=True, timeout=60, check=False, env=environment)
        self.assertEqual(process.returncode, 0, process.stderr.decode('cp1252', errors='replace'))
        self.assertEqual(process.stderr, b'')
        self.assertTrue(process.stdout.isascii())
        self.assertEqual(json.loads(process.stdout.decode('ascii')), self.result)
        self.assertTrue(any(ord(char) > 127 for char in json.dumps(self.result, ensure_ascii=False)))


class ArchivedWrappedHeaderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = BASE / 'report-batch02-20261009'
        cls.observations = {mid: API.READER.read_pdf_observations(
            folder / f'{mid}-starting-list-en.pdf', folder / f'{mid}-match-report-en.pdf')
            for mid in (37037, 37038)}

    def test_archived_home_fc_wrap_retains_ordered_teams_and_paired_header(self):
        observation = self.observations[37037]
        self.assertIn('NONGBUA PITCHAYA VS RASISALAI UNITED\nFC\n', observation['startingText'])
        context = {'sourceMatchNumber': 306, 'date': '2026-04-25'}
        teams = ['NONGBUA PITCHAYA FC', 'RASISALAI UNITED']
        self.assertEqual(observation['teams'], teams)
        starting = API.header(observation['startingText'], 'STARTING LIST', context, teams)
        report = API.header(observation['reportText'], 'MATCH REPORT', context, teams)
        self.assertEqual(starting, {k: report[k] for k in starting})
        self.assertEqual(starting['venueAsPrinted'], 'Pitchaya Stadium')
        self.assertEqual(report['score'], {'home': 3, 'away': 3, 'shootout': None})
        with self.assertRaisesRegex(ValueError, 'PDF_HEADER_TEAM_MISMATCH'):
            API.header(observation['startingText'], 'STARTING LIST', context, list(reversed(teams)))

    def test_archived_venue_wrap_matches_both_documents_without_event_classification(self):
        observation = self.observations[37038]
        context = {'sourceMatchNumber': 305, 'date': '2026-04-25'}
        teams = ['BANGKOK FC', 'TRAT FC']
        self.assertEqual(observation['teams'], teams)
        headers = []
        for key, kind in (('startingText', 'STARTING LIST'), ('reportText', 'MATCH REPORT')):
            self.assertIn('Chalerm Phrakiat Bang Mod\n25 April 2026 18:00\nStadium\n', observation[key])
            headers.append(API.header(observation[key], kind, context, teams))
        self.assertEqual(headers[0], {k: headers[1][k] for k in headers[0]})
        self.assertEqual(headers[0]['venueAsPrinted'], 'Chalerm Phrakiat Bang Mod Stadium')
        self.assertEqual(headers[1]['score'], {'home': 1, 'away': 1, 'shootout': None})
        self.assertEqual(len(observation['eventRows']), 24)
        self.assertTrue(all('type' not in row for row in observation['eventRows']))


if __name__ == '__main__':
    unittest.main()
