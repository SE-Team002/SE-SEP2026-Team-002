"""add current_position to student_profiles

Revision ID: f6a3b8d2c9e4
Revises: e5f2a9c4d7b1
Create Date: 2026-12-12 16:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'f6a3b8d2c9e4'
down_revision = 'e5f2a9c4d7b1'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('student_profiles', schema=None) as batch_op:
        batch_op.add_column(sa.Column('current_position', sa.String(length=150), nullable=True))


def downgrade():
    with op.batch_alter_table('student_profiles', schema=None) as batch_op:
        batch_op.drop_column('current_position')
