"""add cgpa, bio, linkedin_url, github_url to student_profiles

Revision ID: c3e9a7d5b1f4
Revises: b8d5f1c3e7a2
Create Date: 2026-12-12 18:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'c3e9a7d5b1f4'
down_revision = 'b8d5f1c3e7a2'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('student_profiles', schema=None) as batch_op:
        batch_op.add_column(sa.Column('cgpa', sa.Numeric(precision=4, scale=2), nullable=True))
        batch_op.add_column(sa.Column('bio', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('linkedin_url', sa.String(length=300), nullable=True))
        batch_op.add_column(sa.Column('github_url', sa.String(length=300), nullable=True))


def downgrade():
    with op.batch_alter_table('student_profiles', schema=None) as batch_op:
        batch_op.drop_column('github_url')
        batch_op.drop_column('linkedin_url')
        batch_op.drop_column('bio')
        batch_op.drop_column('cgpa')
