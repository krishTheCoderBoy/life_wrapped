from alembic import op
import sqlalchemy as sa
revision="0002_briefings"
down_revision="0001_planner"
branch_labels=None
depends_on=None

def upgrade():
    names=set(sa.inspect(op.get_bind()).get_table_names())
    if "preferences" not in names:
        op.create_table("preferences",sa.Column("uid",sa.Integer,sa.ForeignKey("users.id",ondelete="CASCADE"),primary_key=True),sa.Column("timezone",sa.Text,nullable=False),sa.Column("currency",sa.Text,nullable=False),sa.Column("workflows",sa.Text,nullable=False))
    if "notifications" not in names:
        op.create_table("notifications",sa.Column("id",sa.Text,primary_key=True),sa.Column("uid",sa.Integer,sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("kind",sa.Text,nullable=False),sa.Column("body",sa.Text,nullable=False),sa.Column("created",sa.Integer,nullable=False))

def downgrade():
    raise RuntimeError("Restore a backup to roll back notifications.")
