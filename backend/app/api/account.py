import base64
import binascii
import hashlib
import hmac
import os
import secrets
import smtplib
import ssl
import time
from email.message import EmailMessage
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel,Field
from sqlalchemy import delete,select,update
from backend.app.database.connection import engine
from backend.app.database.schema import users,sessions,account_tokens,verified_emails,entries,messages,preferences,notifications,habit_days,proposals,profile_photos

class Email(BaseModel):
    email:str=Field(min_length=3,max_length=200)
class Token(BaseModel):
    token:str=Field(min_length=32,max_length=128)
class Reset(Token):
    password:str=Field(min_length=8,max_length=128)
class Password(BaseModel):
    password:str=Field(max_length=128)
class Photo(BaseModel):
    image:str=Field(max_length=685000)
class Profile(BaseModel):
    name:str=Field(min_length=1,max_length=80)

def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()

def issue(uid,email,purpose):
    host=os.getenv("SMTP_HOST")
    if not host:raise HTTPException(503,"Email delivery is not configured.")
    raw=secrets.token_urlsafe(32)
    stamp=int(time.time())
    with engine.begin() as c:
        recent=c.scalar(select(account_tokens.c.created).where(account_tokens.c.uid==uid,account_tokens.c.purpose==purpose).order_by(account_tokens.c.created.desc()).limit(1))
        if recent and recent>stamp-60:return
        c.execute(account_tokens.insert().values(token=digest(raw),uid=uid,purpose=purpose,created=stamp,expires=stamp+1800))
    message=EmailMessage()
    message["From"]=os.environ.get("SMTP_FROM","planner@localhost")
    message["To"]=email
    message["Subject"]="Life Wrapped · "+("Verify your email" if purpose=="verify" else "Reset your password")
    origin=os.getenv("FRONTEND_ORIGIN","http://localhost:3000").rstrip("/")
    message.set_content(f"Open {origin}/access#{purpose}/{raw} within 30 minutes to continue.")
    try:
        with smtplib.SMTP(host,int(os.getenv("SMTP_PORT","587")),timeout=10) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            if os.getenv("SMTP_USER"):smtp.login(os.environ["SMTP_USER"],os.environ["SMTP_PASSWORD"])
            smtp.send_message(message)
    except (OSError,smtplib.SMTPException):
        with engine.begin() as c:c.execute(delete(account_tokens).where(account_tokens.c.token==digest(raw)))
        raise HTTPException(503,"Email delivery is temporarily unavailable.")

def consume(c,token,purpose):
    uid=c.scalar(delete(account_tokens).where(account_tokens.c.token==digest(token),account_tokens.c.purpose==purpose,account_tokens.c.expires>int(time.time())).returning(account_tokens.c.uid))
    if uid is None:raise HTTPException(400,"The link has expired or was already used.")
    c.execute(delete(account_tokens).where(account_tokens.c.uid==uid,account_tokens.c.purpose==purpose))
    return uid

def routes(current_user,pw_hash,cookie):
    router=APIRouter(prefix="/api/account")
    @router.get("/image")
    def image(user=Depends(current_user)):
        with engine.connect() as c:return {"image":c.scalar(select(profile_photos.c.image).where(profile_photos.c.uid==user["id"])) or ""}
    @router.put("/image")
    def save_image(body:Photo,user=Depends(current_user)):
        header,_,content=body.image.partition(",")
        try:raw=base64.b64decode(content,validate=True)
        except (binascii.Error,ValueError):raise HTTPException(422,"Invalid image.")
        matches={"data:image/png;base64":raw.startswith(bytes.fromhex("89504e470d0a1a0a")),"data:image/jpeg;base64":raw.startswith(bytes.fromhex("ffd8ff")),"data:image/webp;base64":raw[:4]==b"RIFF" and raw[8:12]==b"WEBP"}
        if not matches.get(header) or len(raw)>512000:raise HTTPException(422,"Choose a supported image under 500 KB.")
        from sqlalchemy.dialects.sqlite import insert as sqlite_insert
        from sqlalchemy.dialects.postgresql import insert as pg_insert
        insert=pg_insert if engine.dialect.name=="postgresql" else sqlite_insert
        with engine.begin() as c:c.execute(insert(profile_photos).values(uid=user["id"],image=body.image).on_conflict_do_update(index_elements=["uid"],set_={"image":body.image}))
        return {"ok":True}
    @router.get("")
    def profile(user=Depends(current_user)):
        with engine.connect() as c:verified=bool(c.scalar(select(verified_emails.c.uid).where(verified_emails.c.uid==user["id"])))
        return {"name":user["name"],"email":user["email"],"verified":verified}
    @router.put("")
    def rename(body:Profile,user=Depends(current_user)):
        name=body.name.strip()
        if not name:raise HTTPException(422,"Enter a name.")
        with engine.begin() as c:c.execute(update(users).where(users.c.id==user["id"]).values(name=name))
        return {"name":name}
    @router.post("/verification")
    def verification(user=Depends(current_user)):
        issue(user["id"],user["email"],"verify")
        return {"ok":True}
    @router.post("/verify")
    def verify(body:Token):
        with engine.begin() as c:
            uid=consume(c,body.token,"verify")
            if not c.scalar(select(verified_emails.c.uid).where(verified_emails.c.uid==uid)):c.execute(verified_emails.insert().values(uid=uid))
        return {"ok":True}
    @router.post("/recovery")
    def recovery(body:Email):
        if not os.getenv("SMTP_HOST"):raise HTTPException(503,"Email delivery is not configured.")
        with engine.connect() as c:user=c.execute(select(users.c.id,users.c.email).where(users.c.email==body.email.strip().lower())).first()
        if user:issue(user.id,user.email,"reset")
        return {"ok":True}
    @router.post("/reset")
    def reset(body:Reset):
        with engine.begin() as c:
            uid=consume(c,body.token,"reset")
            c.execute(update(users).where(users.c.id==uid).values(pw=pw_hash(body.password)))
            c.execute(delete(sessions).where(sessions.c.uid==uid))
        return {"ok":True}
    @router.get("/export")
    def export(user=Depends(current_user)):
        data={"profile":{"name":user["name"],"email":user["email"]}}
        with engine.connect() as c:
            for table in (entries,messages,preferences,notifications,proposals,profile_photos):
                data[table.name]=c.execute(select(table).where(table.c.uid==user["id"])).mappings().all()
            data["habit_days"]=c.execute(select(habit_days).join(entries,entries.c.id==habit_days.c.entry_id).where(entries.c.uid==user["id"])).mappings().all()
        return data
    @router.delete("")
    def remove(body:Password,response:Response,user=Depends(current_user)):
        with engine.begin() as c:
            saved=c.scalar(select(users.c.pw).where(users.c.id==user["id"]))
            if not saved or not hmac.compare_digest(saved,pw_hash(body.password,saved.split(":")[0])):raise HTTPException(403,"Incorrect password.")
            c.execute(delete(users).where(users.c.id==user["id"]))
        response.delete_cookie(cookie,path="/")
        return {"ok":True}
    return router
