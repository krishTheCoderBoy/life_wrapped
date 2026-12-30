import io
import unittest
from datetime import date
from openpyxl import Workbook
from backend.document_plan import propose

class ImportDates(unittest.TestCase):
    def workbook(self, rows, meta=None):
        book=Workbook()
        for row in rows:
            book.active.append(row)
        if meta:
            book.create_sheet("Overview").append(meta)
        stream=io.BytesIO()
        book.save(stream)
        return propose(stream.getvalue(),".xlsx",date(2026,12,28))

    def test_start_from_other_sheet_and_new_year(self):
        rows=self.workbook([["Week","Task"],[1,"Study"],[2,"Review"]],["Start date","3rd January"])
        self.assertEqual([r["day"] for r in rows],["2027-01-03","2027-01-10"])

    def test_native_and_text_dates_override_upload(self):
        for cell in [date(2027,1,3),"January 3, 2027","03/01/2027","2027-01-03"]:
            with self.subTest(cell=cell):
                rows=self.workbook([["Topic","Date"],["Study",cell],["Review",None]])
                self.assertEqual([r["day"] for r in rows],["2027-01-03","2027-01-04"])

    def test_conflicting_row_requires_correction(self):
        with self.assertRaisesRegex(ValueError,"predates"):
            self.workbook([["Task","Date"],["Study","2026-12-28"]],["Start date","2027-01-03"])

    def test_python_sessions_preserve_clocks_concepts_counts_and_deadlines(self):
        from datetime import time
        for duration,expected in [('2 hours',120),('3-hour session',180),('4 hrs',240)]:
            with self.subTest(duration=duration):
                rows=self.workbook([
                    ['Date','Subject','Session number','Total sessions','Concepts','Start time','Duration','End date'],
                    [date(2027,1,3),'Python',1,3,'Lists and tuples',time(9,32),duration,date(2027,1,3)],
                    [date(2027,1,4),'Python',2,3,'Dictionaries',time(13,5),'90 minutes',date(2027,1,4)],
                ])
                self.assertEqual(len(rows),2)
                first=rows[0]
                self.assertEqual(first['kind'],'event')
                self.assertIn('Lists and tuples',first['title'])
                self.assertEqual(first['details']['sessions'],'3')
                self.assertEqual(first['details']['duration'],expected)
                self.assertEqual(first['details']['time'],'09:32')
                self.assertEqual(first['details']['end_time'],f'{9+expected//60:02}:32')
                self.assertEqual(first['details']['deadline'],'2027-01-03')

    def test_session_time_range_and_conflict(self):
        rows=self.workbook([['Date','Session','Time'],['2027-01-03',1,'9:32 AM to 12:02 PM']])
        self.assertEqual(rows[0]['details']['duration'],150)
        with self.assertRaisesRegex(ValueError,'conflicts'):
            self.workbook([['Date','Session','Time','Duration'],['2027-01-03',1,'09:32-12:02','2 hours']])
