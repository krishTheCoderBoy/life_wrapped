from alembic import op
import sqlalchemy as sa
revision="0004_account"
down_revision="0003_habits"
branch_labels=None
depends_on=None
def upgrade():
    names=set(sa.inspect(op.get_bind()).get_table_names())
    if "verified_emails" not in names:
        op.create_table("verified_emails",sa.Column("uid",sa.Integer,sa.ForeignKey("users.id",ondelete="CASCADE"),primary_key=True))
    if "account_tokens" not in names:
        op.create_table("account_tokens",sa.Column("token",sa.Text,primary_key=True),sa.Column("uid",sa.Integer,sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("purpose",sa.Text,nullable=False),sa.Column("created",sa.Integer,nullable=False),sa.Column("expires",sa.Integer,nullable=False))
def downgrade():
    raise RuntimeError("Restore a backup to roll back account records.")
