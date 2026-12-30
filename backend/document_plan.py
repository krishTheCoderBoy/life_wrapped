"""Turn local planning documents into reviewable entries."""
import csv
import io
import re
import zipfile
from datetime import date, datetime, timedelta

from backend.workbook_sessions import header, session_details
from openpyxl import load_workbook
from pypdf import PdfReader


def extract(content, extension):
    stream = io.BytesIO(content)
    if extension == ".xlsx":
        with zipfile.ZipFile(stream) as archive:
            if sum(item.file_size for item in archive.infolist()) > 24000000:
                raise ValueError("Workbook exceeds the expanded size limit.")
        book = load_workbook(stream, read_only=True, data_only=True)
        try:
            for sheet in book.worksheets:
                if (sheet.max_column or 0) > 128 or (sheet.max_row or 0) > 5000:
                    raise ValueError("Please split this large worksheet before importing.")
                yield from table(sheet.title, sheet.values)
        finally:
            book.close()
    elif extension == ".csv":
        yield from table("Plan", csv.reader(io.StringIO(content.decode("utf-8-sig"))))
    elif extension == ".pdf":
        pdf = PdfReader(stream)
        if pdf.is_encrypted or len(pdf.pages) > 150:
            raise ValueError("Use an unlocked PDF with up to 150 pages.")
        for i,page in enumerate(pdf.pages,1):
            for paragraph in (page.extract_text() or "").split("\n\n"):
                if paragraph.strip():
                    yield f"Page {i}", {}, paragraph.strip()
    else:
        for line in content.decode("utf-8-sig").splitlines():
            if line.strip():
                yield "Notes", {}, line.strip()


def table(sheet, rows):
    headers = None
    for row in rows:
        values = [str(cell).strip() if cell is not None else "" for cell in row]
        if not any(values):
            continue
        candidate = [header(v) for v in values]
        vocabulary = {"sessions","duration","duration hours","duration minutes","concept","time","end time","deadline","date","start date","title","topic","task","week","day","activity","time","subject","month","goal","notes","routine","session"}
        if any(v in vocabulary for v in candidate) and (sum(v in vocabulary for v in candidate)>=2 or len([v for v in candidate if v])==1):
            headers = candidate
            continue
        headers = headers or []
        yield sheet, dict(zip(headers,values)), " | ".join(filter(None,values))


MONTH = r"(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)"
START_LABEL = re.compile(r"^(?:plan\s+)?(?:start(?:ing)?(?:\s+(?:date|on|from))?|target period)\b", re.I)


def plan_date(value, reference):
    iso = re.search(r"\b\d{4}-\d{2}-\d{2}\b", value)
    if iso:
        return date.fromisoformat(iso[0])
    numeric = re.fullmatch(r"(\d{1,2})[/-](\d{1,2})[/-](\d{4})", value.strip())
    if numeric:
        return date(int(numeric[3]), int(numeric[2]), int(numeric[1]))
    clean = re.sub(r"(?<=\d)(?:st|nd|rd|th)\b", "", value, flags=re.I)
    found = re.search(rf"\b(\d{{1,2}})[ -]+({MONTH})\b|\b({MONTH})[ -]+(\d{{1,2}})\b", clean, re.I)
    if not found:
        return None
    number = int(found[1] or found[4])
    month = datetime.strptime((found[2] or found[3])[:3].title(), "%b").month
    year = re.match(r"[, -]+(\d{4})\b", clean[found.end():])
    return date(int(year[1]) if year else reference.year + ((month,number)<(reference.month,reference.day)), month, number)


def propose(content, extension, start, windows=None):
    actions = []
    rows = []
    declared = []
    dated = []
    for section, fields, body in extract(content,extension):
        if len(rows)>=500 or len(body.encode())>7000:
            raise ValueError("Split the document into smaller sections (500 entries maximum).")
        if extension in (".xlsx",".csv"):
            if not fields and START_LABEL.match(body):
                anchor = plan_date(body, start)
                if not anchor:
                    raise ValueError("Could not read the workbook start date. Use a full date such as 3 January 2027.")
                declared.append(anchor)
                continue
            row_date = fields.get("date") or fields.get("start date") or body
            parsed = plan_date(row_date,start)
            if parsed:
                dated.append(parsed)
        rows.append((section,fields,body))
    if declared or dated:
        start = min(declared or dated)
    if windows is not None:
        from calendar import monthrange
        year=start.year + (start.month == 12)
        month=start.month % 12 + 1
        next_month=date(year,month,min(start.day,monthrange(year,month)[1]))
        windows.update({name:(start+timedelta(days=days-1)).isoformat()
                        for name,days in [('three',3),('half',4),('week',7),('biweekly',14)]})
        windows.update(start=start.isoformat(),monthly=(next_month-timedelta(days=1)).isoformat())
    for index,(section,fields,body) in enumerate(rows):
        if index >= 500 or len(body.encode()) > 7000:
            raise ValueError("Split the document into smaller sections (500 entries maximum).")
        title = next((fields[k] for k in ("title","activity","topic","task","subject","goal","routine","session") if fields.get(k)), body.splitlines()[0])
        context = (section+" "+body).lower()
        day = start + timedelta(days=index)
        month = re.search(r"\bmonth\s*(\d{1,2})\b",context) or re.fullmatch(r"(\d{1,2})",fields.get("month",""))
        week = re.search(r"\bweek\s*(\d{1,2})\b",context) or re.fullmatch(r"(\d{1,2})",fields.get("week",""))
        if month or week:
            day = start + timedelta(days=(int(month[1])-1)*30 if month else (int(week[1])-1)*7)
        date_cell = fields.get("date") or fields.get("start date")
        explicit = plan_date(date_cell or body, start)
        if explicit:
            day = explicit
        elif date_cell:
            raise ValueError("Could not read the row date. Use an Excel date or YYYY-MM-DD.")
        if declared and day < start:
            raise ValueError("An entry predates the declared workbook start. Check its date before importing.")
        kind = "journal" if extension in (".pdf",".txt",".md") else "task"
        for pattern,target in [(r"journal|reflect|diary","journal"),(r"habit|routine|daily practice","habit"),(r"workout|gym","workout"),(r"study|interview|lesson|class|practice|session","event"),(r"goal|milestone","goal")]:
            if re.search(pattern,context):
                kind = target
                break
        if kind=="journal" and not explicit:
            day=start
        details={"notes":body,"source_section":section}
        parsed_session=session_details(fields)
        details.update(parsed_session)
        if fields.get('deadline'):
            due=plan_date(fields['deadline'], day)
            if not due or due<day:
                raise ValueError(f'Invalid deadline for {title}. Check the session date and deadline.')
            details['deadline']=due.isoformat()
        if any(key in parsed_session for key in ('session','sessions','duration','time')) and kind=='task':
            kind='event'
        if parsed_session.get('session') and not fields.get('title'):
            subject=fields.get('subject') or fields.get('topic') or ''
            session=fields['session']
            label=session if session.lower().startswith('session') else 'Session '+session
            concept=fields.get('concept') or (fields.get('topic') if fields.get('subject') else '')
            title=' - '.join(filter(None,[subject,label,concept]))
        if not fields:
            clock=re.search(r"\b(\d{1,2}:[0-5]\d)\b",body)
            if clock:
                details["time"]=clock[1].zfill(5)
        actions.append(dict(kind=kind,title=title[:160],day=day.isoformat(),status="pending",details=details))
    if not actions:
        raise ValueError("No readable entries found. Scanned PDFs need a text layer.")
    return actions
