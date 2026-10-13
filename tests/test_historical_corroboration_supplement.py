import copy
import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('supplement', ROOT / 'scripts/extract-historical-corroboration-supplement.py')
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class SupplementTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = MODULE.build()
        cls.doc = cls.result['documents'][0]
        with MODULE.READER.pdfplumber.open(MODULE.READER.BASE / cls.doc['filename']) as pdf:
            cls.tables = [p.extract_tables() for p in pdf.pages]

    def test_exact_regeneration(self):
        saved = json.loads((MODULE.READER.BASE / 'edition-208-corroboration-supplement-extraction-20261012.json').read_text(encoding='utf-8'))
        self.assertEqual(self.result, saved)
        self.assertEqual(self.result['summary'], {'documents': 4, 'pages': 8, 'selections': 175})
        self.assertEqual(sum(r['starter'] for d in self.result['documents'] for r in d['rows']), 88)

    def test_footer_only_continuation_required(self):
        with self.assertRaisesRegex(ValueError, 'INCOMPLETE_TEAMS'):
            MODULE.READER.parse_tables(self.tables[:1], self.doc)

    def test_duplicate_shirt_rejected(self):
        tables = copy.deepcopy(self.tables)
        tables[0][0][4][0] = tables[0][0][3][0]
        with self.assertRaisesRegex(ValueError, 'DUPLICATE_SHIRT'):
            MODULE.READER.parse_tables(tables, self.doc)

    def test_invalid_dob_rejected(self):
        tables = copy.deepcopy(self.tables)
        tables[0][0][3][4] = '31-02-2000'
        with self.assertRaises(ValueError):
            MODULE.READER.parse_tables(tables, self.doc)

    def test_statistics_not_treated_as_match_facts(self):
        rows = [r for d in self.result['documents'] for r in d['rows']]
        self.assertTrue(all('minutes' not in r and 'goals' not in r and 'assists' not in r for r in rows))
        tables = copy.deepcopy(self.tables)
        tables[0][0][2][6] = 'Assists'
        with self.assertRaisesRegex(ValueError, 'STATS_HEADER_DRIFT'):
            MODULE.READER.parse_tables(tables, self.doc)

    def test_wrong_team_order_rejected(self):
        context = copy.deepcopy(self.doc)
        context['teams'].reverse()
        with self.assertRaisesRegex(ValueError, 'TEAM_ORDER_DRIFT'):
            MODULE.READER.parse_tables(self.tables, context)


if __name__ == '__main__':
    unittest.main()
