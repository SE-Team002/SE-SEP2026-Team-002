"""add indexes on foreign keys used by admin and pair lookups

Revision ID: d4e8f1a2b3c5
Revises: 1277f911f8de
Create Date: 2026-12-08 12:00:00.000000

"""
from alembic import op


# revision identifiers, used by Alembic.
revision = 'd4e8f1a2b3c5'
down_revision = '1277f911f8de'
branch_labels = None
depends_on = None


INDEXES = [
    ('mentorship_requests', 'student_id'),
    ('mentorship_requests', 'mentor_id'),
    ('mentorship_relationships', 'student_id'),
    ('mentorship_relationships', 'mentor_id'),
    ('messages', 'sender_id'),
]


def upgrade():
    for table, column in INDEXES:
        with op.batch_alter_table(table, schema=None) as batch_op:
            batch_op.create_index(f'ix_{table}_{column}', [column], unique=False)


def downgrade():
    for table, column in reversed(INDEXES):
        with op.batch_alter_table(table, schema=None) as batch_op:
            batch_op.drop_index(f'ix_{table}_{column}')
