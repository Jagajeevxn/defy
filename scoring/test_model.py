import os
import sys
import unittest
from datetime import date

sys.path.insert(0, os.path.dirname(__file__))
from model import score_csv_file, score_csv_text, tier_for  # noqa: E402

HERE = os.path.join(os.path.dirname(__file__), "sample_data")
TODAY = date(2027, 1, 5)


class TestModel(unittest.TestCase):
    def test_stable_rider_is_top_tier(self):
        s = score_csv_file(os.path.join(HERE, "stable_rider.csv"), today=TODAY)
        self.assertGreaterEqual(s.iss, 700)
        self.assertEqual(s.max_multiple, 2.0)
        self.assertEqual(s.apr_pct, 12.0)
        self.assertTrue(s.eligible)
        self.assertGreater(s.loan_cap, 40000)

    def test_freelancer_is_mid_tier_and_cap_guarded(self):
        s = score_csv_file(os.path.join(HERE, "volatile_freelancer.csv"), today=TODAY)
        self.assertTrue(s.eligible)
        self.assertLess(s.iss, 700)
        # Smallest month was 9,000 -> cap must not exceed 2.5x that.
        self.assertLessEqual(s.loan_cap, 22500)

    def test_new_worker_penalised_for_short_history(self):
        s = score_csv_file(os.path.join(HERE, "new_worker.csv"), today=TODAY)
        self.assertEqual(s.months_observed, 1)
        self.assertLess(s.iss, 700)  # history penalty keeps them out of top tier

    def test_empty_and_garbage_inputs_score_zero(self):
        self.assertEqual(score_csv_text("").iss, 0)
        self.assertEqual(score_csv_text("date,amount,source\nbad,row\n").iss, 0)

    def test_tiers_match_contract(self):
        self.assertEqual(tier_for(720), (2.0, 12.0, True))
        self.assertEqual(tier_for(550), (1.5, 18.0, True))
        self.assertEqual(tier_for(450), (1.0, 24.0, True))
        self.assertEqual(tier_for(399), (0.0, 0.0, False))


if __name__ == "__main__":
    unittest.main()
