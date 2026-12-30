from calendar import monthrange
from datetime import date,timedelta
from fastapi import HTTPException

def schedule(entry):
    rule=entry.details.get("repeat")
    if rule in (None,"","none") or entry.kind not in {"task","event"}:return [entry]
    if rule not in {"daily","weekly","monthly"}:raise HTTPException(422,"Choose a supported repeat interval.")
    try: count=int(entry.details.get("occurrences",1))
    except (ValueError,TypeError):raise HTTPException(422,"Enter an occurrence count.")
    if not 1<=count<=366:raise HTTPException(422,"Choose between 1 and 366 occurrences.")
    start=date.fromisoformat(entry.day)
    series=[entry]
    for i in range(1,count):
        if rule=="monthly":
            month=start.month-1+i
            year=start.year+month//12
            month=month%12+1
            day=date(year,month,min(start.day,monthrange(year,month)[1]))
        else:day=start+timedelta(days=i*(7 if rule=="weekly" else 1))
        series.append(entry.model_copy(update={"day":day.isoformat(),"status":"pending"}))
    return series
