import io
from datetime import date,timedelta
from unittest import TestCase
from openpyxl import Workbook
from fastapi.testclient import TestClient
from test_api import register_fixture
from app import app


class WorkbookWindows(TestCase):
    def test_all_periods_only_save_selected_dates(self):
        start=date(2027,1,3)
        length=(date(2027,4,30)-start).days+1
        book=Workbook()
        book.active.append(['Date','Task'])
        for i in range(length):
            book.active.append([start+timedelta(days=i),f'Study session {i+1}'])
        stream=io.BytesIO()
        book.save(stream)
        for period,count in [('three',3),('half',4),('week',7),('biweekly',14),('monthly',31),('all',length)]:
            with self.subTest(period=period):
                client=TestClient(app)
                register_fixture(client)
                result=client.post('/api/agent/document?filename=study.xlsx&start=2026-12-28',content=stream.getvalue())
                result.raise_for_status()
                preview=result.json()
                url='/api/agent/apply/'+preview['proposal_id']+'?period='+period
                self.assertEqual(client.get('/api/entries').json(),[])
                if period=='half':
                    self.assertEqual(client.post(url,json=preview['actions']).status_code,422)
                    edits=preview['actions'][:4]
                    edits[-1]['day']='2027-04-30'
                    self.assertEqual(client.post(url,json=edits).status_code,422)
                client.post(url).raise_for_status()
                days=sorted(row['day'] for row in client.get('/api/entries').json())
                self.assertEqual(days,[(start+timedelta(days=i)).isoformat() for i in range(count)])
