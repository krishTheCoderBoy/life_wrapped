from alembic import op
import sqlalchemy as sa
revision="0006_photos"
down_revision="0005_usage"
branch_labels=None
depends_on=None
def upgrade():
    if "profile_photos" not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table("profile_photos",sa.Column("uid",sa.Integer,sa.ForeignKey("users.id",ondelete="CASCADE"),primary_key=True),sa.Column("image",sa.Text,nullable=False))
def downgrade():
    raise RuntimeError("Restore a backup to roll back profile photos.")
