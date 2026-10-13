"""Archived batch 02 review regressions; no identity approval or publication."""
import hashlib
import importlib.util
import json
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[3]
BASE = ROOT / 'data-staging/thai-league-2/2025-26'
SPEC = importlib.util.spec_from_file_location(
    'batch02_report_compatibility', ROOT / 'scripts/extract-report-compatibility.py')
API = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(API)


class ArchivedBatch02CandidateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = API.extract_review(BASE / 'edition-208-report-availability-batch02.json',
                                       BASE / 'edition-208-inventory-observation.json',
                                       BASE / 'edition-208-extraction-review-batch02.json')
        cls.by_match = {report['providerMatchId']: report for report in cls.result['matches']}

    def event(self, provider_id, order):
        events = [source for event in self.by_match[provider_id]['inPlayCandidateEvents']
                  for source in (event['sourceRows'] if event['type'] == 'substitution' else [event])]
        return next(event for event in events if event['order'] == order)

    def test_persisted_candidate_matches_fresh_byte_checked_extraction(self):
        candidate = json.loads((BASE / 'edition-208-extraction-candidate-batch02.json').read_text(encoding='utf-8'))
        self.assertEqual(candidate, self.result)

    def test_batch_scope_and_observed_counts_remain_exact(self):
        self.assertEqual(set(self.by_match), {37045, 37041, 37039, 37038, 37037, 37032, 37031})
        self.assertEqual(len(self.result['matches']), 7)
        selections = [player for report in self.by_match.values()
                      for side in ('home', 'away') for player in report['lineups'][side]]
        self.assertEqual(len(selections), 312)
        self.assertEqual(sum(player['starter'] for player in selections), 154)
        self.assertEqual(sum(not player['starter'] for player in selections), 158)
        self.assertEqual(sum(len(report['rawEventRows']) for report in self.by_match.values()), 182)
        substitutions = {mid: sum(event['type'] == 'substitution' for event in report['inPlayCandidateEvents'])
                         for mid, report in self.by_match.items()}
        self.assertEqual(substitutions, {37045: 10, 37041: 8, 37039: 9, 37038: 10,
                                        37037: 10, 37032: 5, 37031: 9})
        self.assertEqual(sum(substitutions.values()), 61)
        self.assertEqual(sum(len(report['inPlayCandidateEvents']) for report in self.by_match.values()), 119)
        self.assertEqual(sum(len(report['unsupportedEventObservations']) for report in self.by_match.values()), 1)
        self.assertEqual(sum(len(report['unresolvedObservations']) for report in self.by_match.values()), 1)
        self.assertEqual(sum(len(report['shootoutObservations']) for report in self.by_match.values()), 0)

    def test_only_three_matches_pass_extraction_checks_and_none_gain_import_authority(self):
        passed = {mid for mid, report in self.by_match.items() if report['extractionChecksPassed']}
        self.assertEqual(passed, {37039, 37038, 37037})
        self.assertEqual(set(self.by_match) - passed, {37045, 37041, 37032, 37031})
        self.assertEqual(self.result['status'], 'OFFLINE_EXTRACTION_REVIEW')
        self.assertFalse(self.result['canImport'])
        self.assertFalse(self.result['allScopeComplete'])
        for report in self.by_match.values():
            with self.subTest(provider_id=report['providerMatchId']):
                self.assertEqual((report['tournamentId'], report['seasonLabel']), (208, '2025/26'))
                self.assertFalse(report['canImport'])
                self.assertEqual(report['identityBindings'], [])
                for field in ('assists', 'minutesPlayed', 'formation', 'matchDuration'):
                    self.assertIsNone(report[field])
                for side in ('home', 'away'):
                    self.assertTrue(all('canonicalPlayerId' not in player for player in report['lineups'][side]))

    def test_every_source_row_is_preserved_exactly_once_in_reviewed_observations(self):
        for mid, report in self.by_match.items():
            expanded = []
            for event in report['inPlayCandidateEvents']:
                expanded.extend(event['sourceRows'] if event['type'] == 'substitution' else [event])
            for field in ('shootoutObservations', 'unresolvedObservations', 'unsupportedEventObservations'):
                expanded.extend(report[field])
            raw_keys = tuple(report['rawEventRows'][0])
            projected = [{key: event[key] for key in raw_keys} for event in sorted(expanded, key=lambda row: row['order'])]
            with self.subTest(provider_id=mid):
                self.assertEqual(projected, report['rawEventRows'])
                self.assertEqual(len({row['order'] for row in expanded}), len(expanded))

    def test_own_goals_retain_attribution_and_credit_the_opponent(self):
        for mid, order, side, number, expected in (
                (37038, 17, 'home', 14, {'home': 1, 'away': 1}),
                (37032, 4, 'away', 3, {'home': 3, 'away': 3})):
            with self.subTest(provider_id=mid):
                event = self.event(mid, order)
                self.assertEqual((event['type'], event['side'], event['player']), ('own_goal', side, number))
                self.assertIn('(OG)', event['reviewEvidence'])
                self.assertEqual(self.by_match[mid]['confirmedGoalCount'], expected)
                raw = next(row for row in self.by_match[mid]['rawEventRows'] if row['order'] == order)
                self.assertEqual({key: event[key] for key in raw}, raw)

    def test_penalty_annotations_produce_one_goal_each(self):
        for mid, order, number, minute, expected in (
                (37045, 2, 9, '29', {'home': 1, 'away': 1}),
                (37031, 19, 21, '85', {'home': 0, 'away': 1})):
            with self.subTest(provider_id=mid):
                event = self.event(mid, order)
                self.assertEqual((event['type'], event['side'], event['player'], event['minuteRaw']),
                                 ('penalty_goal', 'away', number, minute))
                self.assertIn(f"{minute}' (P)", event['reviewEvidence'])
                self.assertEqual(self.by_match[mid]['confirmedGoalCount'], expected)
                self.assertEqual(sum(e.get('order') == order for e in self.by_match[mid]['inPlayCandidateEvents']), 1)

    def test_direct_red_is_preserved_separately_and_holds_the_match(self):
        report = self.by_match[37031]
        self.assertFalse(report['extractionChecksPassed'])
        self.assertEqual(report['issues'], [{'code': 'RUNTIME_UNSUPPORTED_DIRECT_RED', 'orders': [5]}])
        self.assertEqual(len(report['unsupportedEventObservations']), 1)
        red = report['unsupportedEventObservations'][0]
        self.assertEqual((red['order'], red['type'], red['side'], red['player'], red['minuteRaw']),
                         (5, 'red', 'away', 24, '45+3'))
        self.assertEqual(red['rawText'], "45+3' NIRAS BU-NGA [24] (NIRAS)")
        self.assertTrue(all(e.get('order') != 5 and e['type'] != 'red' for e in report['inPlayCandidateEvents']))

    def test_unresolved_goal_like_row_and_source_conflict_are_retained(self):
        report = self.by_match[37032]
        self.assertFalse(report['extractionChecksPassed'])
        self.assertEqual(len(report['unresolvedObservations']), 1)
        unresolved = report['unresolvedObservations'][0]
        self.assertEqual((unresolved['order'], unresolved['minuteRaw'], unresolved['type']), (1, '6', 'unresolved'))
        self.assertEqual(unresolved['rawText'], "GREGORY ROCHA MENDES DA SILVA [9] (GREGORY R.) 6'")
        self.assertEqual({key: unresolved[key] for key in report['rawEventRows'][0]}, report['rawEventRows'][0])
        self.assertTrue(all(e.get('order') != 1 for e in report['inPlayCandidateEvents']))
        self.assertEqual([issue['code'] for issue in report['issues']],
                         ['UNRESOLVED_EVENT_SEMANTICS', 'SOURCE_EVENT_CONFLICT'])
        conflict = report['issues'][1]
        self.assertEqual(len(conflict['references']), 2)
        self.assertTrue(all((ref['kind'], ref['page'], ref['side'], ref['player']) ==
                            ('match_report', 1, 'home', 9) for ref in conflict['references']))
        self.assertEqual(report['confirmedGoalCount'], {'home': 3, 'away': 3})

    def test_identical_player_minute_text_keeps_distinct_goal_and_yellow_rows(self):
        report = self.by_match[37032]
        for first, second, player, minute in ((13, 14, 10, '71'), (15, 16, 9, '75')):
            with self.subTest(orders=(first, second)):
                goal, yellow = self.event(37032, first), self.event(37032, second)
                self.assertEqual((goal['type'], yellow['type']), ('goal', 'yellow'))
                self.assertEqual(goal['rawText'], yellow['rawText'])
                self.assertEqual((goal['player'], yellow['player']), (player, player))
                self.assertEqual((goal['minuteRaw'], yellow['minuteRaw']), (minute, minute))
                self.assertNotEqual(goal['row'], yellow['row'])
                self.assertEqual(sum(row['rawText'] == goal['rawText'] for row in report['rawEventRows']), 2)

    def test_selection_and_event_name_conflicts_are_preserved_without_alias_binding(self):
        report = self.by_match[37045]
        selected = next(player for player in report['lineups']['home'] if player['number'] == 98)
        self.assertEqual(selected['name'], 'TIRAPON THANACHARTKUN')
        self.assertFalse(any(row['side'] == 'home' and row['player'] == 98 for row in report['rawEventRows']))
        self.assertEqual(report['issues'][0]['code'], 'SELECTION_NAME_REQUIRES_REVIEW')
        self.assertEqual([ref['context'] for ref in report['issues'][0]['references']],
                         ['Selection name: TIRAPON THANACHARTKUN',
                          'Player summary: THINNANAT KEERATIVACHARAWIT (TIRAPON)'])
        report = self.by_match[37041]
        selected = next(player for player in report['lineups']['away'] if player['number'] == 5)
        event = self.event(37041, 24)
        self.assertEqual(selected['name'], 'NETIPONG SANMAHUNG')
        self.assertEqual(event['name'], 'NETIPHONG SANMAHUNG')
        self.assertEqual(event['rawText'], "90' NETIPHONG SANMAHUNG [5] (NETIPHONG.S)")
        self.assertEqual(report['issues'], [{'code': 'EVENT_NAME_REQUIRES_REVIEW', 'order': 24,
                                           'selectionName': 'NETIPONG SANMAHUNG',
                                           'eventName': 'NETIPHONG SANMAHUNG'}])

    def test_original_review_candidate_and_source_ledgers_remain_unchanged(self):
        expected_hashes = {
            'edition-208-extraction-review.json': '3eeb3e4352db00792e0bc5e09dd2dd71761c7e03c8b94d8306f11d013d91b1a1',
            'edition-208-extraction-candidate.json': 'fc9fbf1600f434fba82825e048eace6465025b49b6b09e57ad80fd36d203c7be',
            'edition-208-report-availability-observation.json': 'e70f5509fbb638bbaaa22efcbfd9cff59b74faa6b8532dba3df5347f2ba7d907',
            'edition-208-inventory-observation.json': '1a35a96aee1502854d776f3642e27a16ab654ab1134f3a427492ea75d0ca15a0',
        }
        for filename, expected in expected_hashes.items():
            with self.subTest(filename=filename):
                self.assertEqual(hashlib.sha256((BASE / filename).read_bytes()).hexdigest(), expected)


if __name__ == '__main__':
    unittest.main()
