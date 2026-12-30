import os
import ssl
from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL, make_url
from backend.app.core.config import ROOT
from .schema import metadata

def database_url():
    configured = os.getenv("DATABASE_URL")
    if configured:
        return make_url(configured).set(drivername="postgresql+pg8000").difference_update_query(["sslmode"])
    filename = os.getenv("LW_DB", str(ROOT / "data.sqlite3"))
    return URL.create("sqlite", database=filename)

url = database_url()
connect_args = {}
if url.drivername == "postgresql+pg8000":
    tls = ssl.create_default_context()
    ca_file = os.getenv("DATABASE_CA_FILE")
    if ca_file:
        from pathlib import Path
        tls.load_verify_locations(cafile=str(ROOT / Path(ca_file)))
    connect_args["ssl_context"] = tls
engine = create_engine(url, pool_pre_ping=True, connect_args=connect_args)
if engine.dialect.name == "sqlite":
    @event.listens_for(engine, "connect")
    def foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

def initialize_local_database():
    if engine.dialect.name == 'sqlite':
        metadata.create_all(engine)
