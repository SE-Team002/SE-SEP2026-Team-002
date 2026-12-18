"""let a student name a preferred mentor in a reallotment request

Revision ID: b9d2e6f1a4c8
Revises: a8c1e4b7d2f9
Create Date: 2026-12-18 21:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = 'b9d2e6f1a4c8'
down_revision = 'a8c1e4b7d2f9'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('reallotment_requests', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('preferred_mentor_id', postgresql.UUID(as_uuid=True), nullable=True)
        )
        batch_op.create_foreign_key(
            'fk_reallotment_requests_preferred_mentor_id_users',
            'users',
            ['preferred_mentor_id'],
            ['id'],
            ondelete='SET NULL',
        )


def downgrade():
    with op.batch_alter_table('reallotment_requests', schema=None) as batch_op:
        batch_op.drop_constraint(
            'fk_reallotment_requests_preferred_mentor_id_users', type_='foreignkey'
        )
        batch_op.drop_column('preferred_mentor_id')
