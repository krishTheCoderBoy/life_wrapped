import os
from pathlib import Path
ROOT=Path(__file__).resolve().parents[3]
# Optional .env loader without dependency; exported shell values win.
for line in (ROOT/'.env').read_text().splitlines() if (ROOT/'.env').exists() else []:
    if '=' in line and not line.lstrip().startswith('#'):
        k,v=line.split('=',1); os.environ.setdefault(k.strip(),v.strip().strip('"').strip("'"))
