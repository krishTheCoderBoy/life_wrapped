from alembic import op
import sqlalchemy as sa
revision="0003_habits"
down_revision="0002_briefings"
branch_labels=None
depends_on=None

def upgrade():
    if "habit_days" not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table("habit_days",sa.Column("entry_id",sa.Text,sa.ForeignKey("entries.id",ondelete="CASCADE"),primary_key=True),sa.Column("day",sa.Text,primary_key=True))
    op.execute("INSERT INTO habit_days (entry_id,day) SELECT id,day FROM entries WHERE kind='habit' AND status='completed' AND NOT EXISTS (SELECT 1 FROM habit_days WHERE entry_id=entries.id AND habit_days.day=entries.day)")

def downgrade():
    raise RuntimeError("Restore a backup to roll back habit history.")
