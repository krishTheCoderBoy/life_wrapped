"""Planner timing and follow-up context."""
import re
from datetime import date, datetime, timedelta, timezone

KINDS = {'task','event','habit','workout','sport'}
MUTATION = re.compile(
    r"\b(add|create|schedule|reschedule|move|shift|postpone|change|put|push|bring|set up|block)\b",
    re.I,
)
ADVICE = re.compile(r"^(?:please\s+)?(?:how|why|what|when|where|should|could i|can i|suggest|recommend)\b", re.I)


def allows_actions(message):
    request=message.strip()
    if ADVICE.match(request) or agenda_lookup(request):
        return False
    planning=re.match(r"^(?:please\s+)?plan\s+(?:my\s+)?(?:day|today|tomorrow|week)\b",request,re.I)
    return bool(MUTATION.search(request) or planning)


def agenda_lookup(message):
    request=message.strip()
    return bool(
        re.search(r"\b(?:today|tomorrow)\b",request,re.I)
        and re.search(r"\b(?:plan|schedule|agenda)\b",request,re.I)
        and re.match(r"^(?:please\s+)?(?:tell me|show me|what(?: is|'s)|list|read)\b",request,re.I)
    )


def review(records, day, now):
    result = {'done': [], 'late': [], 'missed': [], 'remaining': [], 'unverified': []}
    for record in records:
        if record['day'] != day or record['kind'] not in KINDS:
            continue
        details = record['details']
        title = record['title']
        clock = (details.get('_completion_due') or details.get('time')) if record['status']=='completed' else details.get('time')
        if details.get('end_time') and not details.get('_completion_due'):
            clock=(details.get('deadline') or day)+'T'+details['end_time']
        try:
            deadline = datetime.fromisoformat(clock if 'T' in str(clock) else day+'T'+str(clock))
            if deadline.tzinfo is not None:
                deadline = None
        except (TypeError, ValueError):
            deadline = None
        if record['status']=='completed':
            result['done'].append(title)
            if deadline:
                completed = details.get('_completed_at')
                offset = details.get('_completion_offset')
                if completed is None or offset is None:
                    result['unverified'].append(title)
                else:
                    actual = datetime.fromtimestamp(completed,timezone.utc).replace(tzinfo=None)-timedelta(minutes=offset)
                    minutes = int((actual-deadline).total_seconds()//60)
                    if minutes>0:
                        result['late'].append({'title':title,'minutes':minutes,'due':deadline.isoformat(timespec='minutes'),'completed':actual.isoformat(timespec='minutes')})
        elif (deadline<=now if deadline else now.date().isoformat()>str(details.get('deadline') or day)):
            result['missed'].append(title)
        else:
            result['remaining'].append(title)
    return result


def previous_month(records, today, now):
    previous=(date.fromisoformat(today).replace(day=1)-timedelta(days=1)).isoformat()[:7]
    days=sorted({r['day'] for r in records if r['day'].startswith(previous)})
    reports=[review(records,day,now) for day in days]
    late=[item for report in reports for item in report['late']]
    missed=[item for report in reports for item in report['missed']]
    return {'month':previous,'late_count':len(late),'missed_count':len(missed),
            'late_examples':late[-8:],'missed_examples':missed[-8:]}
