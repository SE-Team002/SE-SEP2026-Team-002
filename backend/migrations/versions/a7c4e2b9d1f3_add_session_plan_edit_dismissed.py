"""add dismissed flag to session_plan_edits

Revision ID: a7c4e2b9d1f3
Revises: f6a3b8d2c9e4
Create Date: 2026-12-12 18:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'a7c4e2b9d1f3'
down_revision = 'f6a3b8d2c9e4'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('session_plan_edits', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('dismissed', sa.Boolean(), nullable=False, server_default=sa.false())
        )


def downgrade():
    with op.batch_alter_table('session_plan_edits', schema=None) as batch_op:
        batch_op.drop_column('dismissed')
