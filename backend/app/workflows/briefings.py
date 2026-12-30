"""Timezone-local, idempotent in-app notifications based on saved records."""
import json
import os
from datetime import datetime, timezone, timedelta
from zoneinfo import ZoneInfo
from celery import Celery
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.dialects.postgresql import insert as pg_insert
from backend.app.database.connection import engine
from backend.app.database.schema import entries, preferences, notifications

worker=Celery("life_wrapped",broker=os.getenv("REDIS_URL","redis://localhost:6379/0"))
worker.conf.beat_schedule={"local-briefings":{"task":"life_wrapped.briefings","schedule":300.0}}
TIMES={"morning":7,"afternoon":13,"evening":20,"sunday":18}

def deliver(now):
    created=0
    with engine.begin() as conn:
        profiles=conn.execute(select(preferences)).mappings().all()
        for profile in profiles:
            local=now.astimezone(ZoneInfo(profile["timezone"]))
            today=local.date()
            enabled=set(profile["workflows"].split(","))
            if "hydration" in enabled and local.hour in {9,11,13,15,17,19}:
                key=f"{profile['uid']}/{today}/hydration/{local.hour}"
                insert=pg_insert if engine.dialect.name=="postgresql" else sqlite_insert
                created+=conn.execute(insert(notifications).values(id=key,uid=profile["uid"],kind="hydration",body="Time for a water break. Take a sip and log your glass on Today.",created=int(now.timestamp())).on_conflict_do_nothing(index_elements=["id"])).rowcount
            if "reminders" in enabled:
                due=conn.execute(select(entries).where(entries.c.uid==profile["uid"],entries.c.day==str(today),entries.c.status!="completed")).mappings()
                for row in due:
                    details=json.loads(row["details"])
                    at=details.get("reminder") or (details.get("time","09:00") if row["kind"] in {"bill","subscription","person","trip"} else None)
                    if not isinstance(at,str) or not at or at>local.strftime("%H:%M"):continue
                    key=f"{profile['uid']}/{today}/reminder/{row['id']}"
                    insert=pg_insert if engine.dialect.name=="postgresql" else sqlite_insert
                    created+=conn.execute(insert(notifications).values(id=key,uid=profile["uid"],kind="reminders",body=row["title"]+" ? "+at,created=int(now.timestamp())).on_conflict_do_nothing(index_elements=["id"])).rowcount
            for name,hour in TIMES.items():
                if name not in enabled or local.hour!=hour or (name=="sunday" and today.weekday()!=6):
                    continue
                key=f"{profile['uid']}/{today}/{name}"
                if conn.scalar(select(notifications.c.id).where(notifications.c.id==key)):
                    continue
                start=today-timedelta(days=6) if name=="sunday" else today
                records=conn.execute(select(entries).where(entries.c.uid==profile["uid"],entries.c.day.between(str(start),str(today)))).mappings().all()
                pending=[r for r in records if r["kind"]=="task" and r["status"]!="completed"]
                done=sum(r["status"]=="completed" for r in records)
                events=sum(r["kind"]=="event" for r in records)
                body=f"{done} completed entries, {len(pending)} open tasks and {events} scheduled events."
                if pending:
                    body+=" Open tasks include "+", ".join(r["title"] for r in pending[:3])+"."
                insert=pg_insert if engine.dialect.name=="postgresql" else sqlite_insert
                result=conn.execute(insert(notifications).values(id=key,uid=profile["uid"],kind=name,body=body,created=int(now.timestamp())).on_conflict_do_nothing(index_elements=["id"]))
                created+=result.rowcount
    return created

@worker.task(name="life_wrapped.briefings")
def briefings():
    return deliver(datetime.now(timezone.utc))
