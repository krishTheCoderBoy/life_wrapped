"""Bounded calls to explicitly configured planning models."""
import json
import math
import os
from datetime import date
from typing import Literal
import httpx
from fastapi import HTTPException
from pydantic_core import from_json
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import update
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.dialects.postgresql import insert as pg_insert
from backend.app.database.connection import engine
from backend.app.database.schema import llm_usage, llm_budget

URLS={"groq":"https://api.groq.com/openai/v1/chat/completions","openrouter":"https://openrouter.ai/api/v1/chat/completions"}
class PlanEntry(BaseModel):
    kind:Literal["task","event","workout","sport","habit"]
    title:str=Field(min_length=1,max_length=160)
    day:date
    status:Literal["pending"]="pending"
    details:dict=Field(default_factory=dict)
class Action(BaseModel):
    op:Literal["create","reschedule"]
    target_id:str|None=None
    entry:PlanEntry
class Plan(BaseModel):
    reply:str=Field(min_length=1,max_length=4000)
    actions:list[Action]=Field(max_length=5)

def reserve(uid,day,name,encoded,output_limit):
    cap=int(os.getenv("LLM_DAILY_REQUESTS","20"))
    insert=pg_insert if engine.dialect.name=="postgresql" else sqlite_insert
    with engine.begin() as c:
        c.execute(insert(llm_usage).values(uid=uid,day=day,calls=0,tokens=0).on_conflict_do_nothing())
        changed=c.execute(update(llm_usage).where(llm_usage.c.uid==uid,llm_usage.c.day==day,llm_usage.c.calls<cap).values(calls=llm_usage.c.calls+1))
        if not changed.rowcount:raise HTTPException(429,"Daily model request limit reached.")
        cap_usd=os.getenv("LLM_DAILY_BUDGET_USD")
        if cap_usd:
            try:
                rate_in=float(os.environ[name.upper()+"_INPUT_USD_PER_MILLION"])
                rate_out=float(os.environ[name.upper()+"_OUTPUT_USD_PER_MILLION"])
                budget=math.floor(float(cap_usd)*1_000_000)
                if min(rate_in,rate_out,budget)<0:raise ValueError()
                reserved=math.ceil((len(encoded.encode("utf8"))+256)*rate_in+output_limit*rate_out)
            except (KeyError,ValueError,OverflowError):raise HTTPException(503,"Configure model prices and a daily budget.")
            c.execute(insert(llm_budget).values(uid=uid,day=day,micros=0).on_conflict_do_nothing())
            result=c.execute(update(llm_budget).where(llm_budget.c.uid==uid,llm_budget.c.day==day,llm_budget.c.micros+reserved<=budget).values(micros=llm_budget.c.micros+reserved))
            if not result.rowcount:raise HTTPException(429,"Daily model budget reached.")

async def read_stream(client, url, headers, payload, on_progress):
    parts = []
    calls = {}
    usage = {}
    size = 0
    finished = False
    async with client.stream("POST", url, headers=headers, json={**payload, "stream": True}) as response:
        response.raise_for_status()
        async for line in response.aiter_lines():
            if not line.startswith("data:"):
                continue
            value = line[5:].strip()
            if value == "[DONE]":
                finished = True
                break
            event = json.loads(value)
            if "error" in event:
                raise ValueError("Provider stream failed.")
            usage = event.get("usage") or usage
            for choice in event.get("choices", []):
                delta = choice.get("delta", {})
                fragment = delta.get("content") or ""
                parts.append(fragment)
                size += len(fragment)
                for call in delta.get("tool_calls", []):
                    fn = calls.setdefault(call["index"], {"name": "", "arguments": ""})
                    for field in fn:
                        piece = call.get("function", {}).get(field) or ""
                        fn[field] += piece
                        size += len(piece)
                if size > 64000:
                    raise ValueError("Response exceeded the configured limit.")
                progress = {"received": size}
                raw = calls.get(0, {}).get("arguments") if calls else "".join(parts)
                try:
                    partial = from_json(raw or "", allow_partial="trailing-strings")
                    if isinstance(partial, dict) and isinstance(partial.get("reply"), str):
                        progress["draft"] = partial["reply"][:4000]
                except ValueError:
                    pass
                await on_progress(progress)
    if not finished:
        raise ValueError("Provider stream ended early.")
    message = {"content": "".join(parts), "tool_calls": [{"function": calls[i]} for i in sorted(calls)]}
    return {"choices": [{"message": message}], "usage": usage}

async def complete(uid,provider,prompt,context,on_progress=None):
    fallback=os.getenv("LLM_FALLBACK_PROVIDER","")
    providers=[provider]+([fallback] if fallback in URLS and fallback!=provider else [])
    today=date.today().isoformat()
    encoded=json.dumps(context,ensure_ascii=False)
    if len(encoded)>int(os.getenv("LLM_MAX_INPUT_CHARS","40000")):raise HTTPException(413,"This request exceeds the configured context limit.")
    last_error=502
    async with httpx.AsyncClient(timeout=30) as client:
        for name in providers:
            model=os.getenv(name.upper()+"_MODEL");key=os.getenv(name.upper()+"_API_KEY")
            if not model or not key:continue
            use_tools=os.getenv(name.upper()+"_SUPPORTS_TOOLS","0")=="1"
            payload={"model":model,"messages":[{"role":"system","content":prompt},{"role":"user","content":encoded}],"max_tokens":min(1600,int(os.getenv("LLM_MAX_OUTPUT_TOKENS","1600")))}
            if use_tools:
                payload["tools"]=[{"type":"function","function":{"name":"propose_plan","description":"Return a plan for user review.","parameters":Plan.model_json_schema()}}]
                payload["tool_choice"]={"type":"function","function":{"name":"propose_plan"}}
            reserve(uid,today,name,json.dumps(payload,ensure_ascii=False),payload['max_tokens'])
            try:
                headers={"Authorization":"Bearer "+key}
                if on_progress and os.getenv(name.upper()+"_SUPPORTS_STREAMING")=="1":
                    data=await read_stream(client,URLS[name],headers,payload,on_progress)
                else:
                    response=await client.post(URLS[name],headers=headers,json=payload)
                    response.raise_for_status()
                    data=response.json()
                tokens=max(0,int(data.get("usage",{}).get("total_tokens",0)))
                with engine.begin() as c:c.execute(update(llm_usage).where(llm_usage.c.uid==uid,llm_usage.c.day==today).values(tokens=llm_usage.c.tokens+tokens))
                msg=data["choices"][0]["message"]
                if use_tools:
                    tool=msg["tool_calls"][0]["function"]
                    if tool["name"]!="propose_plan":raise ValueError()
                    raw=tool["arguments"]
                else:raw=msg["content"]
                return Plan.model_validate_json(raw).model_dump(mode="json"),name
            except httpx.HTTPStatusError as exc:
                last_error=429 if exc.response.status_code==429 else 502
            except (httpx.HTTPError,ValueError,KeyError,IndexError,TypeError,ValidationError):
                last_error=502
    raise HTTPException(last_error,"Provider rate limit reached." if last_error==429 else "No configured provider returned a valid plan.")
