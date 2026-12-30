from alembic import op
import sqlalchemy as sa

revision = "0001_planner"
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    # Existing SQLite prototypes already have the four planner tables.
    existing = set(sa.inspect(op.get_bind()).get_table_names())
    def owner():
        return sa.Column("uid", sa.Integer, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    def field(name):
        return sa.Column(name, sa.Text, nullable=False)
    def number(name):
        return sa.Column(name, sa.Integer, nullable=False)
    if "users" not in existing:
        op.create_table("users", sa.Column("id", sa.Integer, primary_key=True), field("name"), sa.Column("email", sa.Text, unique=True, nullable=False), field("pw"), number("created"))
    if "sessions" not in existing:
        op.create_table("sessions", sa.Column("token", sa.Text, primary_key=True), owner(), number("expires"))
    if "entries" not in existing:
        op.create_table("entries", sa.Column("id", sa.Text, primary_key=True), owner(), *(field(n) for n in ("kind","title","day","status","details")), number("created"))
        op.create_index("entries_uid", "entries", ["uid","kind","day"])
    if "proposals" not in existing:
        op.create_table("proposals", sa.Column("id", sa.Text, primary_key=True), owner(), field("data"), number("used"), number("created"))
    if "messages" not in existing:
        op.create_table("messages", sa.Column("id", sa.Integer, primary_key=True), owner(), field("role"), field("body"), field("provider"), number("created"))

def downgrade():
    raise RuntimeError("Restore a pre-migration backup to roll back personal planner data.")
