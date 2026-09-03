import unittest

from worker_core import RunRecord, execute_validation


class MemoryRunStore:
    def __init__(self):
        self.records = {}

    def get(self, run_key):
        return self.records.get(run_key)

    def write(self, **values):
        record = RunRecord(
            run_key=values["run_key"],
            attempt_count=values["attempt_count"],
            state=values["state"],
            terminal_failure=values["terminal_failure"],
        )
        self.records[record.run_key] = record
        return record


class WorkerCoreTest(unittest.TestCase):
    def test_success_records_one_attempt(self):
        store = MemoryRunStore()
        result = execute_validation(
            store,
            owner_user_id="validation-user",
            run_key="success",
        )
        self.assertEqual(result.state, "succeeded")
        self.assertEqual(result.attempt_count, 1)

    def test_failure_retries_then_succeeds(self):
        store = MemoryRunStore()
        for _ in range(2):
            with self.assertRaisesRegex(RuntimeError, "intentional ENG-005 failure"):
                execute_validation(
                    store,
                    owner_user_id="validation-user",
                    run_key="retry",
                    fail_until_attempt=2,
                )
        result = execute_validation(
            store,
            owner_user_id="validation-user",
            run_key="retry",
            fail_until_attempt=2,
        )
        self.assertEqual(result.state, "succeeded")
        self.assertEqual(result.attempt_count, 3)

    def test_third_failure_is_terminal(self):
        store = MemoryRunStore()
        for _ in range(3):
            with self.assertRaisesRegex(RuntimeError, "intentional ENG-005 failure"):
                execute_validation(
                    store,
                    owner_user_id="validation-user",
                    run_key="terminal",
                    fail_until_attempt=99,
                )
        result = store.get("terminal")
        self.assertEqual(result.state, "failed_terminal")
        self.assertTrue(result.terminal_failure)
        self.assertEqual(result.attempt_count, 3)


if __name__ == "__main__":
    unittest.main()
