"""share skill bridge with the student dashboard

Revision ID: a8c1e4b7d2f9
Revises: c3e9a7d5b1f4
Create Date: 2026-12-15 18:10:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = 'a8c1e4b7d2f9'
down_revision = 'c3e9a7d5b1f4'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('mentorship_relationships', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                'skill_bridge_shared',
                sa.Boolean(),
                nullable=False,
                server_default=sa.false(),
            )
        )


def downgrade():
    with op.batch_alter_table('mentorship_relationships', schema=None) as batch_op:
        batch_op.drop_column('skill_bridge_shared')
