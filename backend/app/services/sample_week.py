from datetime import timedelta

def examples(today):
    for offset in range(-4,3):
        day=(today+timedelta(days=offset)).isoformat()
        done="completed" if offset<0 else "pending"
        yield "task","Review one project milestone",day,done,{"priority":"High","category":"Work"}
        yield "habit","Read for twenty minutes",day,done,{"time":"20:30"}
        yield "habit","Stretch and reset",day,"completed" if offset<=0 else "pending",{"time":"07:20"}
        yield "event","Design studio block",day,done,{"time":"09:00","duration":90,"category":"Work"}
        yield "event","Lunch break",day,done,{"time":"12:30","duration":45}
        yield "workout","Strength session" if offset%2==0 else "Mobility session",day,done,{"time":"17:30","duration":45}
        if offset<=0:
            yield "wellness","Daily steps",day,"completed",{"amount":4200+(-offset)*400,"unit":"steps"}
            yield "wellness","Water logged",day,"completed",{"metric":"hydration","amount":750+(-offset)*250,"unit":"ml"}
            yield "wellness","Focus session",day,"completed",{"metric":"focus","amount":25,"unit":"min"}
            yield "journal","Daily check-in",day,"completed",{"mood":["Okay","Good","Great"][offset%3]}
    day=today.isoformat()
    yield "book","The Creative Practice Notebook",day,"in_progress",{"progress":42}
    yield "bill","Sample subscription reminder",day,"pending",{"time":"18:30"}
    yield "task","Send the outline for feedback",day,"pending",{"category":"Work","priority":"High"}
    yield "task","Clear the inbox",day,"completed",{"category":"Personal"}
    yield "note","Ideas for next week",day,"completed",{"notes":"Reserve a quiet hour for the project draft."}
    yield "note","Gym reminder",day,"completed",{"notes":"Pack a towel and refill the water bottle before leaving."}
