import { apiClient } from './client';

export interface AideTurn {
  role: 'user' | 'assistant';
  text: string;
}

export function askAide(message: string, relationshipId?: string, history: AideTurn[] = []) {
  return apiClient
    .post<{ data: { reply: string } }>('/v1/assistant/chat', {
      message,
      relationship_id: relationshipId,
      history: history.slice(-6).map((turn) => ({ role: turn.role, text: turn.text })),
    })
    .then((response) => response.data.data.reply);
}
