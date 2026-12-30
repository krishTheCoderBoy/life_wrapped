from sqlalchemy import LargeBinary, Column, ForeignKey, Index, Integer, MetaData, Table, Text

metadata = MetaData()
users = Table("users", metadata,
    Column("id", Integer, primary_key=True), Column("name", Text, nullable=False),
    Column("email", Text, unique=True, nullable=False), Column("pw", Text, nullable=False),
    Column("created", Integer, nullable=False))

def owner():
    return Column("uid", Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

sessions = Table("sessions", metadata, Column("token", Text, primary_key=True), owner(),
                 Column("expires", Integer, nullable=False))
entries = Table("entries", metadata, Column("id", Text, primary_key=True), owner(),
    *(Column(name, Text, nullable=False) for name in ("kind", "title", "day", "status", "details")),
    Column("created", Integer, nullable=False))
Index("entries_uid", entries.c.uid, entries.c.kind, entries.c.day)
proposals = Table("proposals", metadata, Column("id", Text, primary_key=True), owner(),
    Column("data", Text, nullable=False), Column("used", Integer, nullable=False),
    Column("created", Integer, nullable=False))
messages = Table("messages", metadata, Column("id", Integer, primary_key=True), owner(),
    Column("role", Text, nullable=False), Column("body", Text, nullable=False),
    Column("provider", Text, nullable=False), Column("created", Integer, nullable=False))
preferences = Table("preferences", metadata, Column("uid", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    *(Column(name, Text, nullable=False) for name in ("timezone", "currency", "workflows")))
notifications = Table("notifications", metadata, Column("id", Text, primary_key=True), owner(),
    Column("kind", Text, nullable=False), Column("body", Text, nullable=False), Column("created", Integer, nullable=False))
habit_days = Table("habit_days", metadata,
    Column("entry_id", Text, ForeignKey("entries.id", ondelete="CASCADE"), primary_key=True),
    Column("day", Text, primary_key=True))
verified_emails = Table("verified_emails", metadata, Column("uid", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True))
account_tokens = Table("account_tokens", metadata, Column("token", Text, primary_key=True), owner(),
    Column("purpose", Text, nullable=False), Column("created", Integer, nullable=False), Column("expires", Integer, nullable=False))
llm_usage = Table("llm_usage", metadata, Column("uid", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("day", Text, primary_key=True), Column("calls", Integer, nullable=False), Column("tokens", Integer, nullable=False))
profile_photos = Table("profile_photos", metadata, Column("uid", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),Column("image", Text, nullable=False))

llm_budget = Table("llm_budget", metadata, Column("uid", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("day", Text, primary_key=True), Column("micros", Integer, nullable=False))

journal_files = Table("journal_files", metadata,
    Column("entry_id", Text, ForeignKey("entries.id", ondelete="CASCADE"), primary_key=True),
    Column("content", LargeBinary, nullable=False))
