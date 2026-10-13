import copy
import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('corroboration', ROOT / 'scripts/extract-historical-corroboration.py')
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class HistoricalCorroborationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = MODULE.build()
        cls.doc = cls.result['documents'][0]
        with MODULE.pdfplumber.open(MODULE.BASE / cls.doc['filename']) as pdf:
            cls.tables = [p.extract_tables() for p in pdf.pages]

    def test_exact_regeneration(self):
        retained = json.loads(MODULE.OUTPUT.read_text(encoding='utf-8'))
        self.assertEqual(self.result, retained)
        self.assertEqual(self.result['summary'], {'documents': 5, 'pages': 10, 'selections': 219})

    def test_missing_continuation_fails(self):
        with self.assertRaisesRegex(ValueError, 'INCOMPLETE_TEAMS'):
            MODULE.parse_tables(self.tables[:1], self.doc)

    def test_invalid_dob_fails(self):
        tables = copy.deepcopy(self.tables)
        tables[0][0][3][4] = '31-02-2000'
        with self.assertRaises(ValueError):
            MODULE.parse_tables(tables, self.doc)

    def test_duplicate_shirt_fails(self):
        tables = copy.deepcopy(self.tables)
        tables[0][0][4][0] = tables[0][0][3][0]
        with self.assertRaisesRegex(ValueError, 'DUPLICATE_SHIRT'):
            MODULE.parse_tables(tables, self.doc)

    def test_statistics_header_drift_fails(self):
        tables = copy.deepcopy(self.tables)
        tables[0][0][2][6] = 'Assists'
        with self.assertRaisesRegex(ValueError, 'STATS_HEADER_DRIFT'):
            MODULE.parse_tables(tables, self.doc)

    def test_team_order_drift_fails(self):
        context = copy.deepcopy(self.doc)
        context['teams'].reverse()
        with self.assertRaisesRegex(ValueError, 'TEAM_ORDER_DRIFT'):
            MODULE.parse_tables(self.tables, context)


if __name__ == '__main__':
    unittest.main()
