"""Offline observation-layout checks; no icon classification or publication."""
import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[3]
SPEC = importlib.util.spec_from_file_location(
    'report_pdf_reader', ROOT / 'scripts/extract-round4-reports.py')
READER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(READER)
SAMPLES = ROOT / 'data-staging/thai-league-2/2025-26/report-samples-20261009'


def player(number, name='PUBLISHED Name (C)', position='MF'):
    return [str(number), name, position, 'SHIRT NAME', '01-02-2000'] + [''] * 7


def table(team, rows=None, close=True):
    header = [team] + [None] * 4 + ['RED, RED, RED'] + [None] * 6
    columns = ['#', 'Name', 'Pos', 'Jersey Name', 'DOB', 'Competition Statistic'] + [None] * 6
    stats = [None] * 5 + ['MP', 'Min', 'GF', 'GA', 'Y', '2Y', 'R']
    if rows is None:
        rows = [player(1), ['Substitutes'] + [None] * 11, player(2, 'Reserve GK')]
    result = [header, columns, stats] + rows
    if close:
        result.append(['Head Coach: COACH', None, 'Team Manager: MANAGER'] + [None] * 9)
    return result


class Page:
    def __init__(self, text, tables):
        self.text, self.tables = text, tables

    def extract_text(self):
        return self.text

    def extract_tables(self):
        return self.tables


class Pdf:
    def __init__(self, pages):
        self.pages = pages

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass


def documents():
    return [Pdf([Page('STARTING LIST\nMatch No. 1\nHOME VS AWAY', [table('HOME'), table('AWAY')])]),
            Pdf([Page('MATCH REPORT\nMatch No. 1', [
                [['Match Events'], ["PUBLISHED Name [1] (SHIRT) 45+5'"],
                 ["46' Reserve [2] (RESERVE)"]]])])]


def read(documents_to_read):
    with patch.object(READER.pdfplumber, 'open', side_effect=documents_to_read):
        return READER.read_pdf_observations('starting.pdf', 'report.pdf')


class SyntheticLayoutTests(unittest.TestCase):
    def test_contract_preserves_case_text_and_one_based_coordinates(self):
        result = read(documents())
        self.assertEqual(set(result), {'startingText', 'reportText', 'startingPages',
                                      'reportPages', 'teams', 'lineups', 'eventRows'})
        self.assertEqual(result['teams'], ['HOME', 'AWAY'])
        first = result['lineups']['home'][0]
        self.assertEqual(first, dict(number=1, name='PUBLISHED Name', position='MF',
            starter=True, captain=True, page=1, table=1, row=4,
            rawName='PUBLISHED Name (C)', jerseyName='SHIRT NAME', dobRaw='01-02-2000'))
        self.assertEqual(result['eventRows'][0], dict(order=1, page=1, table=1, row=2,
            rawText="PUBLISHED Name [1] (SHIRT) 45+5'", minuteRaw='45+5',
            side='home', player=1, name='PUBLISHED Name'))
        self.assertEqual(result['eventRows'][1]['side'], 'away')
        self.assertNotIn('type', result['eventRows'][0])

    def test_substitute_state_survives_page_continuation(self):
        docs = documents()
        docs[0].pages[0].tables[1] = table('AWAY', close=False)
        docs[0].pages.append(Page('AWAY continued', [table('AWAY', [player(3, 'THIRD F U23')])]))
        third = read(docs)['lineups']['away'][-1]
        self.assertFalse(third['starter'])
        self.assertEqual((third['page'], third['table'], third['row']), (2, 1, 4))
        self.assertEqual(third['name'], 'THIRD')
        self.assertEqual(third['rawName'], 'THIRD F U23')

    def test_duplicate_number_on_continuation_fails(self):
        docs = documents()
        docs[0].pages[0].tables[1] = table('AWAY', close=False)
        docs[0].pages.append(Page('continued', [table('AWAY', [player(2)])]))
        with self.assertRaisesRegex(ValueError, 'duplicate player number'):
            read(docs)

    def test_unknown_third_team_fails(self):
        docs = documents()
        docs[0].pages.append(Page('continued', [table('THIRD')]))
        with self.assertRaisesRegex(ValueError, 'third team'):
            read(docs)

    def test_malformed_headers_fail_without_silent_omission(self):
        mutations = [
            lambda rows: rows[0].__setitem__(0, ''),
            lambda rows: rows[0].__setitem__(1, 'unexpected'),
            lambda rows: rows[1].__setitem__(1, 'Changed name heading'),
            lambda rows: rows[2].__setitem__(7, 'Assists'),
            lambda rows: rows.__setitem__(0, rows[0][:-1]),
        ]
        for change in mutations:
            with self.subTest(change=change):
                docs = documents()
                change(docs[0].pages[0].tables[0])
                with self.assertRaises(ValueError):
                    read(docs)

    def test_malformed_player_rows_fail_without_skipping(self):
        for row in [player('bad'), player(1, ''), player(1, 'NAME', ''),
                    player(1)[:-1], [None] * 12, [3] + player(1)[1:]]:
            with self.subTest(row=row):
                docs = documents()
                docs[0].pages[0].tables[0][3] = row
                with self.assertRaises(ValueError):
                    read(docs)

    def test_substitutes_and_footer_cannot_silently_disappear(self):
        for remove in (4, 6):
            docs = documents()
            del docs[0].pages[0].tables[0][remove]
            with self.subTest(remove=remove), self.assertRaises(ValueError):
                read(docs)

    def test_repeated_substitutes_marker_fails(self):
        docs = documents()
        docs[0].pages[0].tables[0].insert(5, ['Substitutes'] + [None] * 11)
        with self.assertRaisesRegex(ValueError, 'Substitutes row'):
            read(docs)

    def test_extra_cells_in_markers_or_footer_fail(self):
        for row, col in ((4, 1), (6, 1)):
            docs = documents()
            docs[0].pages[0].tables[0][row][col] = 'unexpected'
            with self.subTest(row=row), self.assertRaises(ValueError):
                read(docs)

    def test_rows_and_tables_after_footer_fail(self):
        docs = documents()
        docs[0].pages[0].tables[0].append(player(3))
        with self.assertRaisesRegex(ValueError, 'after team staff footer'):
            read(docs)
        docs = documents()
        docs[0].pages.append(Page('continued', [table('AWAY', [player(3)])]))
        with self.assertRaisesRegex(ValueError, 'after team staff footer'):
            read(docs)

    def test_missing_team_or_table_fails(self):
        for tables in ([], [table('HOME')], [[]], [[[]]]):
            docs = documents()
            docs[0].pages[0].tables = tables
            with self.subTest(tables=tables), self.assertRaises(ValueError):
                read(docs)

    def test_missing_document_text_and_wrong_kind_fail(self):
        for index in (0, 1):
            for text in (None, '', 'OTHER DOCUMENT\nMatch No. 1',
                         ['STARTING LIST', 'MATCH REPORT'][index] + '\nNo match number'):
                docs = documents()
                docs[index].pages[0].text = text
                with self.subTest(index=index, text=text), self.assertRaises(ValueError):
                    read(docs)

    def test_conflicting_or_missing_match_number_fails(self):
        for text in ('MATCH REPORT\nMatch No. 2', 'MATCH REPORT\nMatch No. 1\nMatch No. 2'):
            docs = documents()
            docs[1].pages[0].text = text
            with self.subTest(text=text), self.assertRaises(ValueError):
                read(docs)

    def test_empty_document_fails(self):
        for index in (0, 1):
            docs = documents()
            docs[index].pages = []
            with self.subTest(index=index), self.assertRaisesRegex(ValueError, 'no pages'):
                read(docs)

    def test_event_order_is_not_sorted_or_merged(self):
        docs = documents()
        rows = [['Match Events'], ["0' NAME [1] (SHIRT)"],
                ["46' NAME [1] (SHIRT)"], ["NAME [1] (SHIRT) 45+5'"],
                ["NAME [1] (SHIRT) 0'"]]
        docs[1].pages[0].tables = [rows]
        events = read(docs)['eventRows']
        self.assertEqual([row['minuteRaw'] for row in events], ['0', '46', '45+5', '0'])
        self.assertEqual([row['order'] for row in events], [1, 2, 3, 4])

    def test_bad_event_rows_fail_without_silent_omission(self):
        bad_rows = ['', 'COMMENT', "NAME [1]", "NAME 1 45'", "NAME [1] [2] 45'",
                    "45' NAME [1] 46'", "NAME 45' [1]", "NAME [1] unknown 45'",
                    "45' [1]", "NAME [-1] 45'", "NAME [1] 45++5'"]
        for raw in bad_rows:
            docs = documents()
            docs[1].pages[0].tables[0][1] = [raw]
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                read(docs)

    def test_event_table_width_or_header_changes_fail(self):
        bad_tables = [[], [[]], [[None]], [['Match Events'], ['NAME', 'EXTRA']],
                      [["NAME [1] 45'"]], [['Unknown header'], ["NAME [1] 45'"]],
                      [['Match Events'], ['Match Events']]]
        for rows in bad_tables:
            docs = documents()
            docs[1].pages[0].tables = [rows]
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                read(docs)

    def test_missing_event_table_fails(self):
        docs = documents()
        docs[1].pages[0].tables = []
        with self.assertRaisesRegex(ValueError, 'no event tables'):
            read(docs)


class ArchivedPdfTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.observations = {mid: READER.read_pdf_observations(
            SAMPLES / f'{mid}-starting-list-en.pdf', SAMPLES / f'{mid}-match-report-en.pdf')
            for mid in (37042, 37386, 37385)}

    def test_real_sample_counts_and_page_continuations(self):
        for mid, home, away, away_page2, events in (
                (37042, 23, 23, 8, 21), (37386, 23, 20, 7, 28), (37385, 23, 19, 4, 45)):
            with self.subTest(match=mid):
                result = self.observations[mid]
                self.assertEqual((result['startingPages'], result['reportPages']), (2, 2))
                self.assertEqual([len(result['lineups'][side]) for side in ('home', 'away')], [home, away])
                self.assertEqual(len(result['eventRows']), events)
                for side in ('home', 'away'):
                    self.assertEqual(sum(row['starter'] for row in result['lineups'][side]), 11)
                continued = [row for row in result['lineups']['away'] if row['page'] == 2]
                self.assertEqual(len(continued), away_page2)
                self.assertTrue(all(not row['starter'] for row in continued))
                self.assertTrue(any(row['page'] == 2 for row in result['eventRows']))
                self.assertEqual([row['order'] for row in result['eventRows']], list(range(1, events + 1)))

    def test_final_preserves_zero_rows_and_out_of_order_stoppage_time(self):
        result = self.observations[37385]
        rows = result['eventRows']
        self.assertEqual([row['minuteRaw'] for row in rows[:10]], ['0'] * 10)
        self.assertEqual([row['minuteRaw'] for row in rows[12:17]], ['46', '46', '46', '46', '45+5'])
        self.assertEqual(rows[10]['page'], 2)
        self.assertEqual(rows[10]['row'], 1)
        self.assertEqual(rows[-1]['minuteRaw'], '111')
        self.assertEqual(rows[-1]['name'], 'KIRATI KAEWNONGDANG')
        self.assertEqual(result['teams'], ['PATTANI FC', 'NONGBUA PITCHAYA FC'])
        captain = next(row for row in result['lineups']['home'] if row['number'] == 26)
        self.assertEqual(captain['rawName'], 'MARLON HENRIQUE BRANDAO DA SILVA F (C)')
        self.assertEqual(captain['dobRaw'], '19-08-1991')
        self.assertTrue(captain['captain'])

    def test_all_legacy_round4_reports_are_unchanged(self):
        manifest = json.loads((READER.BASE / 'round-4-documents.json').read_text(encoding='utf-8'))
        fixtures = json.loads((READER.BASE / 'matches-normalized.json').read_text(encoding='utf-8'))['matches']
        self.assertEqual(len(manifest['documents']), 7)
        for item in manifest['documents']:
            card = item['cardIndex']
            with self.subTest(card=card):
                expected = json.loads((READER.BASE / f'round4-card-{card}/report.json').read_text(encoding='utf-8'))
                # The archived batch used "All four PDF pages"; the pre-refactor
                # script already used "All PDF pages". Keep that known metadata
                # difference explicit while asserting every other output field.
                archived_review = ('All four PDF pages visually reviewed. Starting List supplies names, '
                    'positions, selection and captains; Match Report supplies events. Event icons manually '
                    'classified. First-half stoppage events ordered before second half.')
                self.assertEqual(expected['lineage']['review'], archived_review)
                expected['lineage']['review'] = archived_review.replace('All four PDF pages', 'All PDF pages', 1)
                self.assertEqual(READER.extract(card, item['files'], fixtures[card]), expected)


if __name__ == '__main__':
    unittest.main()
