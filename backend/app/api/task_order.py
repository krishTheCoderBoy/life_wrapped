from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field
from sqlalchemy import select,update
import json
from backend.app.database.schema import entries
from backend.app.database.connection import engine

class Order(BaseModel):
    ids:list[str]=Field(min_length=1,max_length=2000)

def routes(current_user):
    router=APIRouter(prefix="/api/tasks")
    @router.put("/order")
    def reorder(body:Order,user=Depends(current_user)):
        if len(set(body.ids))!=len(body.ids):raise HTTPException(422,"Duplicate task.")
        with engine.begin() as c:
            query=select(entries.c.id,entries.c.details).where(entries.c.uid==user["id"],entries.c.kind=="task",entries.c.id.in_(body.ids)).order_by(entries.c.id).with_for_update()
            rows=dict(c.execute(query).all())
            if len(rows)!=len(body.ids):raise HTTPException(404,"Task unavailable.")
            for rank,eid in enumerate(body.ids):
                details=json.loads(rows[eid]);details["rank"]=rank
                c.execute(update(entries).where(entries.c.id==eid,entries.c.uid==user["id"]).values(details=json.dumps(details)))
        return {"ok":True}
    return router
