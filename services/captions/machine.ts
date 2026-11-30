/**
 * Caption dock state machine:
 * idle → streaming ⇄ speaking → pending → done → idle. Muted: streaming → pending.
 * `pending` = caption text still unread on screen (not the unsaved-reply banner).
 */
export type CaptionState = 'idle' | 'streaming' | 'speaking' | 'pending' | 'done';

export interface CaptionSession {
  state: CaptionState;
  streamOpen: boolean;
  speechActive: boolean;
  interrupted: boolean;
  error: string | null;
}

export type CaptionEvent =
  | { type: 'start' }
  | { type: 'speech'; active: boolean }
  | { type: 'streamEnd' }
  | { type: 'streamError'; message: string }
  | { type: 'interrupt' }
  | { type: 'read' }
  | { type: 'cleared' };

export const initialCaptionSession: CaptionSession = {
  state: 'idle', streamOpen: false, speechActive: false, interrupted: false, error: null,
};

function settle(session: CaptionSession): CaptionSession {
  if (session.speechActive) return { ...session, state: 'speaking' };
  if (session.streamOpen) return { ...session, state: 'streaming' };
  return { ...session, state: 'pending' };
}

export function captionReducer(session: CaptionSession, event: CaptionEvent): CaptionSession {
  switch (event.type) {
    case 'start':
      return { state: 'streaming', streamOpen: true, speechActive: false, interrupted: false, error: null };
    case 'speech':
      if (session.state === 'idle' || session.state === 'done') return session;
      return settle({ ...session, speechActive: event.active });
    case 'streamEnd':
      if (!session.streamOpen) return session;
      return settle({ ...session, streamOpen: false });
    case 'streamError':
      if (!session.streamOpen) return session;
      return { ...session, streamOpen: false, speechActive: false, error: event.message, state: 'pending' };
    case 'interrupt':
      if (session.state === 'idle' || session.state === 'done') return session;
      return { ...session, streamOpen: false, speechActive: false, interrupted: true, state: 'pending' };
    case 'read':
      if (session.state !== 'pending') return session;
      return { ...session, state: 'done' };
    case 'cleared':
      if (session.state !== 'done') return session;
      return initialCaptionSession;
    default:
      return session;
  }
}
