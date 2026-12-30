from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from backend.app.database.connection import engine
from backend.app.database.schema import notifications, preferences

class Preferences(BaseModel):
    timezone:str=Field(default="UTC",max_length=80)
    currency:str=Field(default="INR",pattern=r"^[A-Z]{3}$")
    workflows:list[str]=Field(default_factory=list,max_length=6)

def routes(current_user):
    router=APIRouter(prefix="/api")
    @router.get("/preferences")
    def read(user=Depends(current_user)):
        with engine.connect() as c:
            row=c.execute(select(preferences).where(preferences.c.uid==user["id"])).mappings().first()
        if not row:return Preferences()
        return Preferences(timezone=row["timezone"],currency=row["currency"],workflows=list(filter(None,row["workflows"].split(","))))
    @router.put("/preferences")
    def save(body:Preferences,user=Depends(current_user)):
        try:ZoneInfo(body.timezone)
        except (ValueError,ZoneInfoNotFoundError):raise HTTPException(422,"Unknown timezone.")
        if set(body.workflows)-{"morning","afternoon","evening","sunday","reminders","hydration"}:raise HTTPException(422,"Unknown workflow.")
        values=body.model_dump()
        values["workflows"]=",".join(sorted(set(body.workflows)))
        insert=pg_insert if engine.dialect.name=="postgresql" else sqlite_insert
        with engine.begin() as c:c.execute(insert(preferences).values(uid=user["id"],**values).on_conflict_do_update(index_elements=["uid"],set_=values))
        return body
    @router.get("/notifications")
    def inbox(user=Depends(current_user)):
        with engine.connect() as c:return c.execute(select(notifications.c.kind,notifications.c.body,notifications.c.created).where(notifications.c.uid==user["id"]).order_by(notifications.c.created.desc()).limit(100)).mappings().all()
    return router
