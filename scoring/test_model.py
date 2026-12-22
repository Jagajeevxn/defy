import os
import sys
import unittest
from datetime import date

sys.path.insert(0, os.path.dirname(__file__))
from model import check_estimate_file, check_estimate_text  # noqa: E402

HERE = os.path.join(os.path.dirname(__file__), "sample_estimates")
TODAY = date(2026, 12, 22)


class TestEstimateCheck(unittest.TestCase):
    def test_good_estimate_passes(self):
        c = check_estimate_file(os.path.join(HERE, "good.txt"), today=TODAY)
        self.assertTrue(c.ok)
        self.assertEqual(c.bill_number, "BILL-100")
        self.assertEqual(c.total, 55000.0)

    def test_altered_total_flagged(self):
        c = check_estimate_file(os.path.join(HERE, "altered_total.txt"), today=TODAY)
        self.assertFalse(c.ok)
        self.assertTrue(any("sum to" in f for f in c.flags))

    def test_missing_bill_number_flagged(self):
        c = check_estimate_file(os.path.join(HERE, "missing_fields.txt"), today=TODAY)
        self.assertFalse(c.ok)
        self.assertIn("missing bill number", c.flags)

    def test_cash_only_flagged(self):
        c = check_estimate_file(os.path.join(HERE, "cash_only.txt"), today=TODAY)
        self.assertFalse(c.ok)
        self.assertTrue(any("off-books" in f for f in c.flags))

    def test_future_date_flagged(self):
        c = check_estimate_text(
            "Hospital: X\nBill No: B-9\nDate: 01/01/2027\nTotal: ₹1,000\n", today=TODAY
        )
        self.assertFalse(c.ok)
        self.assertIn("bill date is in the future", c.flags)


if __name__ == "__main__":
    unittest.main()
