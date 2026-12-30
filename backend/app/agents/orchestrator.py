"""Route planner questions to scoped, read-only context tools."""
from collections import Counter
from typing import TypedDict
import re
from functools import lru_cache

DOMAINS = {
    "finance": ({"expense","saving","income","budget","bill","subscription"}, {"budget","expense","expenses","spending","savings","finance"}),
    "fitness": ({"sport","workout","wellness"}, {"fitness","sport","sports","workout","gym","exercise","sleep"}),
    "career": ({"book","goal"}, {"career","course","learning","reading","study","skills"}),
    "habit": ({"habit"}, {"habit","habits","streak","routine"}),
    "productivity": ({"task","goal"}, {"priority","priorities","task","tasks","productive"}),
    "reflection": ({"task","habit","workout","sport","book","journal","goal"}, {"reflect","reflection","summary","week","year","journal"}),
    "planning": ({"task","event","goal","workout","sport","habit"}, set()),
}

class State(TypedDict, total=False):
    message: str
    records: list
    domain: str
    context: list
    summary: dict

def classify(state):
    words=set(re.findall(r"[a-z]+",state["message"].lower()))
    domain=max(DOMAINS,key=lambda k:len(words & DOMAINS[k][1]))
    return {"domain":domain if words & DOMAINS[domain][1] else "planning"}

def context_tool(domain):
    def collect(state):
        records=[r for r in state["records"] if r["kind"] in DOMAINS[domain][0]]
        counts=Counter(r["status"] for r in records)
        return {"context":records[-80:],"summary":{"total":len(records),"status":dict(counts)}}
    return collect

@lru_cache(maxsize=1)
def get_graph():
    from langgraph.graph import END, START, StateGraph
    builder=StateGraph(State)
    builder.add_node("route",classify)
    builder.add_edge(START,"route")
    for domain in DOMAINS:
        builder.add_node(domain,context_tool(domain))
        builder.add_edge(domain,END)
    builder.add_conditional_edges("route",lambda state:state["domain"],{name:name for name in DOMAINS})
    return builder.compile()
