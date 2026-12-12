"""add session_plan_edits for mentor edits to AI-suggested plan items

Revision ID: e5f2a9c4d7b1
Revises: d4e8f1a2b3c5
Create Date: 2026-12-12 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision = 'e5f2a9c4d7b1'
down_revision = 'd4e8f1a2b3c5'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'session_plan_edits',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('relationship_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('item_key', sa.String(length=160), nullable=False),
        sa.Column('title', sa.String(length=200), nullable=True),
        sa.Column('objective', sa.Text(), nullable=True),
        sa.Column('duration_minutes', sa.Integer(), nullable=True),
        sa.Column('updated_by', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ['relationship_id'], ['mentorship_relationships.id'], ondelete='CASCADE'
        ),
        sa.ForeignKeyConstraint(['updated_by'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('relationship_id', 'item_key', name='uq_session_plan_edit_item'),
    )
    with op.batch_alter_table('session_plan_edits', schema=None) as batch_op:
        batch_op.create_index(
            'ix_session_plan_edits_relationship_id', ['relationship_id'], unique=False
        )


def downgrade():
    with op.batch_alter_table('session_plan_edits', schema=None) as batch_op:
        batch_op.drop_index('ix_session_plan_edits_relationship_id')
    op.drop_table('session_plan_edits')
