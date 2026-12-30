from alembic import op
import sqlalchemy as sa
revision="0005_usage"
down_revision="0004_account"
branch_labels=None
depends_on=None
def upgrade():
    if "llm_usage" not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table("llm_usage",sa.Column("uid",sa.Integer,sa.ForeignKey("users.id",ondelete="CASCADE"),primary_key=True),sa.Column("day",sa.Text,primary_key=True),sa.Column("calls",sa.Integer,nullable=False),sa.Column("tokens",sa.Integer,nullable=False))
def downgrade():
    raise RuntimeError("Restore a backup to roll back usage records.")
