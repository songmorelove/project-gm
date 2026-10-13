"""Focused extraction regressions; archived inputs remain unchanged."""
import copy
import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[3]
SPEC = importlib.util.spec_from_file_location('reviewed_dob_supplement',
                                            ROOT / 'scripts/extract-reviewed-selection-dob-supplement.py')
API = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(API)


class ReviewedDobSupplementTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = API.build_supplement(ROOT)
        cls.review = json.loads((ROOT / API.REVIEW_PATH).read_text(encoding='utf8'))
        cls.entry = cls.review['entries'][0]
        cls.report = json.loads((ROOT / cls.entry['reportPath']).read_text(encoding='utf8'))
        cls.pages = [p.extract_text() for p in PdfReader(ROOT / cls.entry['documentPath']).pages]

    def test_saved_complete_supplement_retains_visual_and_identity_boundaries(self):
        saved = json.loads((ROOT / API.OUTPUT_PATH).read_text(encoding='utf8'))
        self.assertEqual(saved, self.result)
        self.assertEqual(saved['summary'], {
            'previouslyFailedFolders': 5, 'fullyExtractedFolders': 5, 'extractedSelections': 218,
            'originalStrictPatternRows': 212, 'reviewedExactConditionRows': 6,
            'visuallyReviewedRows': 6, 'textExtractionOnlyRows': 212, 'remainingFailedFolders': 0,
        })
        self.assertEqual([len(e['rows']) for e in saved['entries']], [45, 44, 46, 40, 43])
        self.assertFalse(saved['canImport'])
        self.assertFalse(saved['canPublish'])
        self.assertFalse(saved['allRowsVisuallyReviewed'])
        self.assertFalse(saved['originalArtifactsChanged'])
        self.assertEqual(saved['canonicalBindings'], [])
        for entry in saved['entries']:
            self.assertEqual(len({(r['side'], r['shirtNumber']) for r in entry['rows']}), len(entry['rows']))
            for row in entry['rows']:
                self.assertIsNone(row['canonicalPlayerId'])
                self.assertFalse(row['identityApproved'])
                self.assertFalse(row['membershipVerified'])
                self.assertEqual(row['visualReviewPerformed'], row['reviewedRowId'] is not None)

    def test_all_six_conditions_preserve_retained_and_document_names(self):
        rows = [r for e in self.result['entries'] for r in e['rows'] if r['reviewedRowId']]
        self.assertEqual([(r['reportName'], r['documentName']) for r in rows[:2]], [
            ('SURACHET KHUNNU', 'SURACHETT KHUNNU'), ('Sirawut Kengnok', 'SIRAWUT KENGNOK'),
        ])
        self.assertTrue(all(r['reportName'] == r['documentName'] == 'ชาติเวท สิงห์โต' for r in rows[2:]))
        self.assertTrue(all(r['dateOfBirth'] == '1996-09-22' for r in rows[2:]))

    def test_pinned_review_and_pdf_bytes_fail_before_extraction(self):
        with patch.object(API, 'REVIEW_SHA256', '0' * 64):
            with self.assertRaisesRegex(ValueError, 'PINNED_SOURCE_BYTES_CHANGED'):
                API.build_supplement(ROOT)
        read_bytes = Path.read_bytes
        target = ROOT / self.entry['documentPath']

        def changed(path):
            data = read_bytes(path)
            return data + b'changed' if path == target else data

        with patch.object(Path, 'read_bytes', changed):
            with self.assertRaisesRegex(ValueError, 'PINNED_SOURCE_BYTES_CHANGED'):
                API.build_supplement(ROOT)

    def test_unreviewed_conditions_and_report_spelling_drift_are_rejected(self):
        entry = copy.deepcopy(self.entry)
        entry['rows'][0]['condition'] = 'FUZZY_NAME_REPAIR'
        with self.assertRaisesRegex(ValueError, 'UNREVIEWED_EXTRACTION_CONDITION'):
            API.extract_entry(entry, self.report, self.pages)
        report = copy.deepcopy(self.report)
        next(r for r in report['lineups']['home'] if r['number'] == 26)['name'] = 'SURACHETT KHUNNU'
        with self.assertRaisesRegex(ValueError, 'REVIEWED_REPORT_ROW_DRIFT'):
            API.extract_entry(self.entry, report, self.pages)

    def test_missing_duplicate_or_changed_reviewed_rows_cannot_supply_partial_results(self):
        with self.assertRaisesRegex(ValueError, 'UNIQUE_EXACT_DOB_ROW_REQUIRED'):
            API.extract_entry(self.entry, self.report, ['', ''])
        with self.assertRaisesRegex(ValueError, 'UNIQUE_EXACT_DOB_ROW_REQUIRED'):
            API.extract_entry(self.entry, self.report, self.pages + self.pages)
        pages = [p.replace('29-06-1995', '30-06-1995') for p in self.pages]
        with self.assertRaisesRegex(ValueError, 'REVIEWED_DOB_OR_PAGE_DRIFT'):
            API.extract_entry(self.entry, self.report, pages)

    def test_original_failed_observation_and_extractor_hashes_remain_pinned(self):
        for item in (self.review['input'], self.review['originalExtractor']):
            self.assertEqual(API.sha((ROOT / item['path']).read_bytes()), item['sha256'])
        original = json.loads((ROOT / self.review['input']['path']).read_text(encoding='utf8'))
        failed = [e for e in original['entries'] if e['status'] == 'STRICT_EXTRACTION_FAILED']
        self.assertEqual(len(failed), 5)
        self.assertTrue(all(e['rows'] == [] for e in failed))


if __name__ == '__main__':
    unittest.main()
