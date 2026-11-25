"""Add action plan phases fields across student profiles, messages, sessions, and progress updates

Revision ID: c2d9a1e47b10
Revises: 01b7b7bfb533
Create Date: 2026-11-25 09:25:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = 'c2d9a1e47b10'
down_revision = '01b7b7bfb533'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('student_profiles', schema=None) as batch_op:
        batch_op.add_column(sa.Column('preferred_slots', sa.JSON(), nullable=True))
        batch_op.add_column(sa.Column('resume_url', sa.String(length=500), nullable=True))

    with op.batch_alter_table('messages', schema=None) as batch_op:
        batch_op.add_column(sa.Column('attachment_url', sa.String(length=500), nullable=True))
        batch_op.add_column(sa.Column('attachment_name', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('file_type', sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column('file_size', sa.Integer(), nullable=True))

    with op.batch_alter_table('mentorship_sessions', schema=None) as batch_op:
        batch_op.add_column(sa.Column('mentor_feedback', sa.Text(), nullable=True))

    with op.batch_alter_table('progress_updates', schema=None) as batch_op:
        batch_op.add_column(sa.Column('overall_progress', sa.String(length=32), nullable=True))
        batch_op.add_column(sa.Column('goals_achieved', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('recommendation', sa.Text(), nullable=True))


def downgrade():
    with op.batch_alter_table('progress_updates', schema=None) as batch_op:
        batch_op.drop_column('recommendation')
        batch_op.drop_column('goals_achieved')
        batch_op.drop_column('overall_progress')

    with op.batch_alter_table('mentorship_sessions', schema=None) as batch_op:
        batch_op.drop_column('mentor_feedback')

    with op.batch_alter_table('messages', schema=None) as batch_op:
        batch_op.drop_column('file_size')
        batch_op.drop_column('file_type')
        batch_op.drop_column('attachment_name')
        batch_op.drop_column('attachment_url')

    with op.batch_alter_table('student_profiles', schema=None) as batch_op:
        batch_op.drop_column('resume_url')
        batch_op.drop_column('preferred_slots')
