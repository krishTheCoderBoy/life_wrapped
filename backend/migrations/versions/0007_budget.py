from alembic import op
import sqlalchemy as sa
revision="0007_budget"
down_revision="0006_photos"
branch_labels=None
depends_on=None
def upgrade():
    if "llm_budget" not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table("llm_budget",sa.Column("uid",sa.Integer,sa.ForeignKey("users.id",ondelete="CASCADE"),primary_key=True),sa.Column("day",sa.Text,primary_key=True),sa.Column("micros",sa.Integer,nullable=False))
def downgrade():
    raise RuntimeError("Restore a backup to roll back model budget reservations.")
