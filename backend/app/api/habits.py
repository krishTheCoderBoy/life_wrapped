from datetime import date,timedelta
from fastapi import APIRouter,Depends,HTTPException
from sqlalchemy import select,delete
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.dialects.postgresql import insert as pg_insert
from backend.app.database.connection import engine
from backend.app.database.schema import entries, habit_days

def stats(days,today):
    finished={date.fromisoformat(d) for d in days if d<=today.isoformat()}
    cursor=today if today in finished else today-timedelta(days=1)
    streak=0
    while cursor in finished:
        streak+=1
        cursor-=timedelta(days=1)
    best=run=0
    previous=None
    for day in sorted(finished):
        run=run+1 if previous and day==previous+timedelta(days=1) else 1
        best=max(best,run)
        previous=day
    return {"current":streak,"longest":best,"days":sorted(days)}

def routes(current_user):
    router=APIRouter(prefix="/api/habits")
    @router.get("/history")
    def history(today:date,user=Depends(current_user)):
        with engine.connect() as c:
            rows=c.execute(select(habit_days.c.entry_id,habit_days.c.day).join(entries,entries.c.id==habit_days.c.entry_id).where(entries.c.uid==user["id"],entries.c.kind=="habit"))
            groups={}
            for eid,day in rows:groups.setdefault(eid,[]).append(day)
        return {eid:stats(days,today) for eid,days in groups.items()}

    @router.put("/{eid}/days/{day}")
    def toggle(eid:str,day:date,completed:bool,user=Depends(current_user)):
        with engine.begin() as c:
            if not c.scalar(select(entries.c.id).where(entries.c.id==eid,entries.c.uid==user["id"],entries.c.kind=="habit")):
                raise HTTPException(404,"Habit unavailable.")
            if completed:
                insert=pg_insert if engine.dialect.name=="postgresql" else sqlite_insert
                c.execute(insert(habit_days).values(entry_id=eid,day=day.isoformat()).on_conflict_do_nothing())
            else:
                c.execute(delete(habit_days).where(habit_days.c.entry_id==eid,habit_days.c.day==day.isoformat()))
        return {"completed":completed}
    return router
