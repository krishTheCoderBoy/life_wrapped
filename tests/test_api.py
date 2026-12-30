import os,tempfile,unittest
from pathlib import Path
from uuid import uuid4
TEMP=tempfile.TemporaryDirectory()
os.environ['LW_DB']=str(Path(TEMP.name)/'test.db')
os.environ['DATABASE_URL']=''
from fastapi.testclient import TestClient
from app import app, engine

import atexit

@atexit.register
def cleanup_test_database():
    engine.dispose()
    TEMP.cleanup()
def register_fixture(client):
    response=client.post("/api/signup",json={"name":"Fixture","email":f"{uuid4().hex}@example.org","password":"fixture-only-password"})
    response.raise_for_status()

class TestPlanner(unittest.TestCase):
    def setUp(self): self.client=TestClient(app)
    def test_auth_crud_isolation_agent_approval(self):
        a=self.client
        self.assertEqual(a.get('/api/entries').status_code,401)
        self.assertEqual(a.post('/api/signup',json={'name':'Test','email':'test@example.com','password':'password123'}).status_code,200)
        self.assertEqual(a.get('/api/entries').json(),[])
        task={'kind':'task','title':'Learn','day':'2027-01-01','status':'pending','details':{}}
        eid=a.post('/api/entries',json=task).json()['id']
        self.assertEqual(a.put('/api/entries/'+eid,json={**task,'status':'completed'}).status_code,200)
        self.assertEqual(a.get('/api/entries').json()[0]['status'],'completed')
        b=TestClient(app); register_fixture(b)
        self.assertEqual(b.delete('/api/entries/'+eid).status_code,404)
        self.assertEqual(b.put('/api/entries/'+eid,json=task).status_code,404)
        r=a.post('/api/agent',json={'message':'add task Study API','provider':'demo'}).json()
        self.assertTrue(r['proposal_id'])
        self.assertEqual(len(a.get('/api/entries').json()),1)
        self.assertEqual(b.post('/api/agent/apply/'+r['proposal_id']).status_code,404)
        self.assertEqual(a.post('/api/agent/apply/'+r['proposal_id']).status_code,200)
        self.assertEqual(a.post('/api/agent/apply/'+r['proposal_id']).status_code,404)
        self.assertEqual(len(a.get('/api/entries').json()),2)
        self.assertEqual(a.post('/api/logout').status_code,200)
        self.assertEqual(a.get('/api/entries').status_code,401)
        self.assertEqual(a.post('/api/login',json={'email':'test@example.com','password':'password123'}).status_code,200)
        self.assertEqual(len(a.get('/api/entries').json()),2)
        self.assertEqual(a.delete('/api/entries/'+eid).status_code,200)
    def test_briefing_timezone_deduplication_and_isolation(self):
        from datetime import datetime, timezone
        from backend.app.workflows.briefings import deliver
        a=self.client
        a.post('/api/signup',json={'name':'A','email':'brief@example.org','password':'password123'})
        self.assertEqual(a.put('/api/preferences',json={'timezone':'Unknown/Bad'}).status_code,422)
        a.put('/api/preferences',json={'timezone':'Asia/Kolkata','currency':'INR','workflows':['morning']}).raise_for_status()
        stamp=datetime(2027,1,1,2,0,tzinfo=timezone.utc)
        self.assertEqual(deliver(stamp),1)
        self.assertEqual(deliver(stamp),0)
        self.assertEqual(len(a.get('/api/notifications').json()),1)
        b=TestClient(app)
        register_fixture(b)
        self.assertEqual(b.get('/api/notifications').json(),[])

    def test_proposal_edit_and_rejection(self):
        a=self.client
        register_fixture(a)
        response=a.post('/api/agent',json={'message':'add task Read','provider':'demo'}).json()
        pid=response['proposal_id']
        a.post('/api/agent/reject/'+pid).raise_for_status()
        self.assertEqual(a.post('/api/agent/apply/'+pid).status_code,404)
        response=a.post('/api/agent',json={'message':'add task Learn','provider':'demo'}).json()
        response['actions'][0]['title']='Edited plan'
        a.post('/api/agent/apply/'+response['proposal_id'],json=response['actions']).raise_for_status()
        self.assertIn('Edited plan',[r['title'] for r in a.get('/api/entries').json()])
        self.assertEqual(len(a.get('/api/agent/history').json()),4)

    def test_habit_checkins_and_streaks(self):
        a=self.client
        register_fixture(a)
        eid=a.post('/api/entries',json={'kind':'habit','title':'Read'}).json()['id']
        for day in ('2027-01-01','2027-01-02','2027-01-02'):
            a.put(f'/api/habits/{eid}/days/{day}?completed=true').raise_for_status()
        row=a.get('/api/habits/history?today=2027-01-02').json()[eid]
        self.assertEqual((row['current'],row['longest'],len(row['days'])),(2,2,2))
        b=TestClient(app);register_fixture(b)
        self.assertEqual(b.put(f'/api/habits/{eid}/days/2027-01-02?completed=false').status_code,404)

    def test_account_mail_tokens_export_and_deletion(self):
        from unittest.mock import patch
        from urllib.parse import urlsplit
        a=self.client
        a.post('/api/signup',json={'name':'Owner','email':'owner@example.com','password':'password123'}).raise_for_status()
        with patch.dict(os.environ,{'SMTP_HOST':'mail.example.org'}),patch('backend.app.api.account.smtplib.SMTP') as smtp:
            a.post('/api/account/verification').raise_for_status()
            message=smtp.return_value.__enter__.return_value.send_message.call_args.args[0]
            token=message.get_content().split('#verify/')[1].split()[0]
            a.post('/api/account/verify',json={'token':token}).raise_for_status()
            self.assertTrue(a.get('/api/account').json()['verified'])
            a.post('/api/account/recovery',json={'email':'owner@example.com'}).raise_for_status()
            message=smtp.return_value.__enter__.return_value.send_message.call_args.args[0]
            token=message.get_content().split('#reset/')[1].split()[0]
            a.post('/api/account/reset',json={'token':token,'password':'replacement123'}).raise_for_status()
            self.assertEqual(a.get('/api/me').status_code,401)
            self.assertEqual(a.post('/api/account/reset',json={'token':token,'password':'replacement123'}).status_code,400)
        a.post('/api/login',json={'email':'owner@example.com','password':'replacement123'}).raise_for_status()
        self.assertEqual(a.get('/api/account/export').json()['profile']['email'],'owner@example.com')
        a.request('DELETE','/api/account',json={'password':'replacement123'}).raise_for_status()
        self.assertEqual(a.get('/api/account/export').status_code,401)

    def test_repeat_dates_and_reorder_scope(self):
        a=self.client;register_fixture(a)
        a.post('/api/entries',json={'kind':'task','day':'2027-01-31','title':'Recurring review','details':{'repeat':'monthly','occurrences':3}}).raise_for_status()
        items=[r for r in a.get('/api/entries').json() if r['title']=='Recurring review']
        self.assertEqual(sorted(r['day'] for r in items),['2027-01-31','2027-02-28','2027-03-31'])
        ids=[r['id'] for r in items]
        a.put('/api/tasks/order',json={'ids':ids}).raise_for_status()
        b=TestClient(app);register_fixture(b)
        self.assertEqual(b.put('/api/tasks/order',json={'ids':ids}).status_code,404)

    def test_model_validation_and_request_limit(self):
        from unittest.mock import patch
        import asyncio,httpx
        from fastapi import HTTPException
        from backend.app.agents.provider import complete
        a=self.client;register_fixture(a)
        with engine.connect() as c:
            from sqlalchemy import text
            uid=c.scalar(text('SELECT max(id) FROM users'))
        async def reply(self,url,**kwargs):
            return httpx.Response(200,request=httpx.Request('POST',url),json={'choices':[{'message':{'content':'{"actions":17}'}}]})
        with patch.dict(os.environ,{'GROQ_API_KEY':'fixture','GROQ_MODEL':'fixture','LLM_DAILY_REQUESTS':'1','LLM_FALLBACK_PROVIDER':''}),patch.object(httpx.AsyncClient,'post',reply):
            with self.assertRaises(HTTPException) as first:asyncio.run(complete(uid,'groq','plan',{}))
            self.assertEqual(first.exception.status_code,502)
            with self.assertRaises(HTTPException) as again:asyncio.run(complete(uid,'groq','plan',{}))
            self.assertEqual(again.exception.status_code,429)

    def test_static(self):
        self.assertEqual(self.client.get('/').status_code,200)
        self.assertEqual(self.client.get('/app.js').status_code,200)
if __name__=='__main__':unittest.main()
