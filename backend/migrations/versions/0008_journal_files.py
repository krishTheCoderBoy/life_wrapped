from alembic import op
from backend.app.database.schema import journal_files

revision = "0008_journal_files"
down_revision = "0007_budget"
branch_labels = None
depends_on = None

def upgrade():
    journal_files.create(op.get_bind(), checkfirst=True)

def downgrade():
    journal_files.drop(op.get_bind(), checkfirst=True)
