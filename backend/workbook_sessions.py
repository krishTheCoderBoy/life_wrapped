"""Read session metadata from named workbook columns."""
import re

ALIASES = {
    'start time':'time', 'from time':'time', 'finish time':'end time',
    'session number':'session', 'session no':'session', 'session #':'session',
    'number of sessions':'sessions', 'total sessions':'sessions', 'sessions needed':'sessions',
    'session count':'sessions', 'session duration':'duration', 'length':'duration',
    'due date':'deadline','end date':'deadline','concepts':'concept',
    'duration (minutes)':'duration minutes','duration (mins)':'duration minutes',
    'duration (hours)':'duration hours','duration (hrs)':'duration hours',
}


def header(value):
    key=' '.join(value.lower().replace('_',' ').rstrip('.').split())
    return ALIASES.get(key,key)


def minutes(value, unit):
    raw=value.strip().lower()
    if re.fullmatch(r'\d+:\d{2}(:00)?',raw):
        hours,mins,*_=raw.split(':')
        if int(mins)<60:
            return int(hours)*60+int(mins)
    if re.fullmatch(r'\d+(\.\d+)?',raw):
        return round(float(raw)*(60 if unit=='duration hours' else 1))
    match=re.fullmatch(r'(?:(\d+(?:\.\d+)?)\s*[- ]?\s*(?:hours?|hrs?|h))?\s*(?:(\d+)\s*(?:minutes?|mins?|m))?(?:\s+sessions?)?',raw)
    if match and any(match.groups()):
        return round(float(match[1] or 0)*60)+int(match[2] or 0)
    raise ValueError(f'Unrecognized session duration: {value}. Use hours or minutes.')


def clock(value):
    match=re.fullmatch(r'(\d{1,2})(?::(\d{2})(?::00)?)?\s*(am|pm)?',value.strip().lower())
    if not match:
        raise ValueError(f'Unrecognized session time: {value}.')
    hour,minute=int(match[1]),int(match[2] or 0)
    if minute>59 or hour>23 or (match[3] and not 1<=hour<=12):
        raise ValueError(f'Invalid session time: {value}.')
    if match[3]:
        hour=hour%12+(12 if match[3]=='pm' else 0)
    return hour*60+minute


def session_details(fields):
    result={k:fields[k] for k in ('session','sessions','subject','topic','concept') if fields.get(k)}
    duration=next((minutes(fields[k],k) for k in ('duration','duration minutes','duration hours') if fields.get(k)),None)
    start=end=None
    if fields.get('time'):
        parts=re.split(r'\s*(?:[-\u2013\u2014]|\bto\b)\s*',fields['time'],maxsplit=1)
        start=clock(parts[0])
        if len(parts)==2:
            end=clock(parts[1])
    if fields.get('end time'):
        end=clock(fields['end time'])
    if start is not None and end is not None:
        if duration is not None and duration!=end-start:
            raise ValueError('Session duration conflicts with its start and end times.')
        duration=end-start
    if duration is not None:
        if not 1<=duration<=1440:
            raise ValueError('Session duration must be between 1 and 1440 minutes.')
        result['duration']=duration
        if start is not None:
            end=(start+duration)%1440
    for key,value in [('time',start),('end_time',end)]:
        if value is not None:
            result[key]=f'{value//60:02}:{value%60:02}'
    return result
