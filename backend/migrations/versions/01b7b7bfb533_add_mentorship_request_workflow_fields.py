"""Add mentorship request workflow fields

Revision ID: 01b7b7bfb533
Revises: 431db8558e16
Create Date: 2026-11-15 22:58:34.292563

"""
from alembic import op
import sqlalchemy as sa


revision = '01b7b7bfb533'
down_revision = '431db8558e16'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('mentorship_requests', schema=None) as batch_op:
        batch_op.add_column(sa.Column('requested_skills', sa.JSON(), nullable=True))
        batch_op.add_column(sa.Column('career_goal', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('expected_outcome', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('mentor_response', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('mentor_decided_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column('admin_id', sa.UUID(), nullable=True))
        batch_op.add_column(sa.Column('admin_notes', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('admin_decided_at', sa.DateTime(timezone=True), nullable=True))
        batch_op.create_foreign_key(
            'fk_mentorship_requests_admin_id_users',
            'users',
            ['admin_id'],
            ['id'],
            ondelete='SET NULL',
        )


def downgrade():
    with op.batch_alter_table('mentorship_requests', schema=None) as batch_op:
        batch_op.drop_constraint(
            'fk_mentorship_requests_admin_id_users',
            type_='foreignkey',
        )
        batch_op.drop_column('admin_decided_at')
        batch_op.drop_column('admin_notes')
        batch_op.drop_column('admin_id')
        batch_op.drop_column('mentor_decided_at')
        batch_op.drop_column('mentor_response')
        batch_op.drop_column('expected_outcome')
        batch_op.drop_column('career_goal')
        batch_op.drop_column('requested_skills')
