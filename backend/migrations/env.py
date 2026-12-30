from alembic import context
from backend.app.database.connection import engine
from backend.app.database.schema import metadata

with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=metadata)
    with context.begin_transaction():
        context.run_migrations()
