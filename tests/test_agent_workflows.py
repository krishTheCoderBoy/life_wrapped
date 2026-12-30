import os
from datetime import datetime, timezone
from unittest import TestCase
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, patch

from test_api import register_fixture
from app import app


class TestAgentWorkflows(TestCase):
    def setUp(self):
        self.client=TestClient(app)

    def test_chat_is_read_only_and_history_is_separate(self):
        register_fixture(self.client)
        reply=self.client.post('/api/chat',json={'message':'Hey, how are you?'}).json()
        self.assertIn('Hey',reply['reply'])
        model=AsyncMock(return_value=({'reply':'Try spaced repetition.','actions':[{'op':'create'}]},'groq'))
        with patch.dict(os.environ,{'GROQ_API_KEY':'fixture','GROQ_MODEL':'fixture'}),patch('app.complete',model):
            response=self.client.post('/api/chat',json={'message':'How do I retain what I learn?'})
        self.assertEqual(response.json()['reply'],'Try spaced repetition.')
        self.assertEqual(self.client.get('/api/entries').json(),[])
        self.assertEqual(len(self.client.get('/api/chat/history').json()),4)
        self.assertEqual(self.client.get('/api/agent/history').json(),[])

    def test_read_agenda_and_approved_time_change(self):
        register_fixture(self.client)
        body={'kind':'task','title':'Python practice','day':'2027-01-04','details':{'time':'09:30','category':'Study'}}
        eid=self.client.post('/api/entries',json=body).json()['id']
        response=self.client.post('/api/agent',json={'message':"What's my plan today?",'provider':'demo'}).json()
        self.assertIsNone(response['proposal_id'])
        model=AsyncMock(return_value=({'reply':'Review the new time.','actions':[{
            'op':'reschedule','target_id':eid,'entry':{**body,'details':{'time':'21:30'}}
        }]},'groq'))
        with patch('app.complete',model),patch('app.get_graph',return_value=None),patch('app.context_tool',return_value=lambda state:{'context':state['records'],'summary':{}}):
            response=self.client.post('/api/agent',json={'message':'Move Python practice to 9:30 pm','provider':'groq'})
        response.raise_for_status()
        self.assertEqual(self.client.get('/api/entries').json()[0]['details']['time'],'09:30')
        self.client.post('/api/agent/apply/'+response.json()['proposal_id']).raise_for_status()
        self.assertEqual(self.client.get('/api/entries').json()[0]['details'],{'time':'21:30','category':'Study'})

    def test_review_tracks_actual_lateness_and_previous_month(self):
        register_fixture(self.client)
        for title,clock in [('Interview practice','09:30'),('Read chapter','10:00')]:
            body={'kind':'task','title':title,'day':'2027-01-04','details':{'time':clock}}
            eid=self.client.post('/api/entries',json=body).json()['id']
            if title=='Interview practice':
                actual=datetime(2027,1,4,16,0,tzinfo=timezone.utc).timestamp()
                with patch('app.completion_timestamp',return_value=int(actual)):
                    update=self.client.put('/api/entries/'+eid+'?timezone_offset=-330',json={**body,'status':'completed'})
                update.raise_for_status()
        with patch('app.datetime') as clock:
            clock.now.return_value=datetime(2027,2,5,12,0,tzinfo=timezone.utc)
            result=self.client.get('/api/planner/review?day=2027-02-05&timezone_offset=-330').json()['previous_month']
        self.assertEqual(result['late_examples'][0]['minutes'],720)
        self.assertEqual(result['late_examples'][0]['completed'],'2027-01-04T21:30')
        self.assertIn('Read chapter',result['missed_examples'])

    def test_seeded_agenda_does_not_leak_private_or_other_account_records(self):
        register_fixture(self.client)
        other=TestClient(app)
        register_fixture(other)
        day=datetime.now(timezone.utc).date().isoformat()
        for client,kind,title in [
            (self.client,'task','Python study'),
            (self.client,'event','Mock interview'),
            (self.client,'journal','Private reflection'),
            (self.client,'expense','Private budget'),
            (other,'task','Other account task'),
        ]:
            client.post('/api/entries',json={'kind':kind,'title':title,'day':day,'details':{'time':'09:30'}}).raise_for_status()
        result=self.client.post('/api/agent',json={'message':"What's my plan today?",'provider':'demo'}).json()
        self.assertIsNone(result['proposal_id'])
        self.assertEqual(result['actions'],[])
        for title in ('Python study','Mock interview'):
            self.assertIn(title,result['reply'])
        for title in ('Private reflection','Private budget','Other account task'):
            self.assertNotIn(title,result['reply'])

    def test_stale_schedule_proposal_cannot_overwrite_new_edit(self):
        register_fixture(self.client)
        body={'kind':'task','title':'Mock interview','day':'2027-01-04','details':{'time':'09:30'}}
        entry=self.client.post('/api/entries',json=body).json()['id']
        result=self.client.post('/api/agent',json={'message':'Move Mock interview to 2027-01-05','provider':'demo'}).json()
        self.assertTrue(result['proposal_id'])
        self.client.put('/api/entries/'+entry,json={**body,'details':{'time':'10:30'}}).raise_for_status()
        self.assertEqual(self.client.post('/api/agent/apply/'+result['proposal_id']).status_code,409)
        item=self.client.get('/api/entries').json()[0]
        self.assertEqual(item['day'],'2027-01-04')
        self.assertEqual(item['details']['time'],'10:30')

    def test_read_only_advice_discards_model_proposal(self):
        register_fixture(self.client)
        reply={'reply':'Try a short practice session.','actions':[{'op':'create','entry':{
            'kind':'task','title':'Unrequested task','day':'2027-01-04','details':{}
        }}]}
        with patch('app.complete',AsyncMock(return_value=(reply,'groq'))),patch('app.get_graph',return_value=None):
            result=self.client.post('/api/agent',json={'message':'How should I schedule interview practice?','provider':'groq'}).json()
        self.assertEqual(result['reply'],reply['reply'])
        self.assertIsNone(result['proposal_id'])
        self.assertEqual(self.client.get('/api/entries').json(),[])
