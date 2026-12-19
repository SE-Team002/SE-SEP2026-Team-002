"""one meeting link per mentorship, set by the mentor

Revision ID: c7f3d2a9e1b6
Revises: b9d2e6f1a4c8
Create Date: 2026-12-19 22:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = 'c7f3d2a9e1b6'
down_revision = 'b9d2e6f1a4c8'
branch_labels = None
depends_on = None


def upgrade():
    # Nullable, no default: safe to add while the app is running.
    with op.batch_alter_table('mentorship_relationships', schema=None) as batch_op:
        batch_op.add_column(sa.Column('meeting_link', sa.String(length=500), nullable=True))


def downgrade():
    with op.batch_alter_table('mentorship_relationships', schema=None) as batch_op:
        batch_op.drop_column('meeting_link')
