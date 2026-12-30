import os
from pathlib import Path
from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL
from backend.app.core.config import ROOT
from .schema import metadata

def database_url():
    configured = os.getenv("DATABASE_URL")
    if configured:
        return configured.replace("postgresql://", "postgresql+psycopg://", 1)
    filename = os.getenv("LW_DB", str(ROOT / "data.sqlite3"))
    return URL.create("sqlite", database=filename)

engine = create_engine(database_url(), pool_pre_ping=True)
if engine.dialect.name == "sqlite":
    @event.listens_for(engine, "connect")
    def foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")

def initialize_local_database():
    if engine.dialect.name == 'sqlite':
        metadata.create_all(engine)
