/**
 * Live caption session: SSE stream → coalesced caption text → sentence-chunked TTS (optional)
 * → tone tags with hysteresis (optional). Captions are driven by the text stream, never by audio.
 */
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import type { ChatMessage } from '@/data/schema';
import { captionReducer, initialCaptionSession } from '@/services/captions/machine';
import { displayText, takeSentences } from '@/services/captions/sentences';
import { SpeechQueue, type SpeechEngine } from '@/services/captions/speech';
import { scoreTone, ToneHysteresis, type AvatarTone } from '@/services/captions/tone';
import { StreamError, streamChatCompletion } from '@/services/chatStream';

const UI_INTERVAL_MS = 50;
const DONE_FADE_MS = 300;

const speechEngine: SpeechEngine = {
  speak(text, callbacks) {
    Speech.speak(text, { onDone: callbacks.onDone, onStopped: callbacks.onStopped, onError: callbacks.onError });
  },
  stop() {
    void Speech.stop();
  },
};

export interface CaptionRequest {
  apiBase: string;
  model: string;
  apiKey: string;
  systemPrompt: string;
  messages: ChatMessage[];
}

export interface CaptionOutcome {
  text: string;
  interrupted: boolean;
  error: string | null;
}

export function useCaptionSession({ speak, announce, reactions }: {
  /** Speak sentences aloud (already resolved against the screen-reader rule). */
  speak: boolean;
  /** Announce finished sentences to the screen reader (when the app is not speaking). */
  announce: boolean;
  reactions: boolean;
}) {
  const [session, dispatch] = useReducer(captionReducer, initialCaptionSession);
  const [text, setText] = useState('');
  const [tone, setTone] = useState<AvatarTone>('neutral');
  const [speakingSentence, setSpeakingSentence] = useState<string | null>(null);
  const rawRef = useRef('');
  const sentenceIndexRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hysteresisRef = useRef(new ToneHysteresis());
  const optionsRef = useRef({ speak, announce, reactions });
  optionsRef.current = { speak, announce, reactions };

  const queueRef = useRef<SpeechQueue | null>(null);
  if (!queueRef.current) {
    queueRef.current = new SpeechQueue(
      speechEngine,
      (active) => {
        dispatch({ type: 'speech', active });
        if (!active) setSpeakingSentence(null);
      },
      (sentence) => setSpeakingSentence(sentence),
    );
  }

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const handleSentences = useCallback((final: boolean) => {
    const { sentences, next } = takeSentences(rawRef.current, sentenceIndexRef.current, final);
    sentenceIndexRef.current = next;
    const now = Date.now();
    for (const sentence of sentences) {
      if (optionsRef.current.speak) queueRef.current!.enqueue(sentence);
      else if (optionsRef.current.announce) AccessibilityInfo.announceForAccessibility(sentence);
      if (optionsRef.current.reactions) setTone(hysteresisRef.current.update(scoreTone(sentence), now, true));
    }
    if (!sentences.length && optionsRef.current.reactions && !final) {
      // Long single clause: allow a dwell-based change without waiting for punctuation.
      setTone(hysteresisRef.current.update(scoreTone(rawRef.current.slice(sentenceIndexRef.current)), now, false));
    }
  }, []);

  const interrupt = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    queueRef.current!.stop();
    stopTimer();
    setText(rawRef.current);
    dispatch({ type: 'interrupt' });
  }, []);

  const start = useCallback(async (request: CaptionRequest): Promise<CaptionOutcome> => {
    abortRef.current?.abort();
    queueRef.current!.stop();
    stopTimer();
    rawRef.current = '';
    sentenceIndexRef.current = 0;
    hysteresisRef.current.reset();
    setTone('neutral');
    setText('');
    dispatch({ type: 'start' });
    const controller = new AbortController();
    abortRef.current = controller;
    let dirty = false;
    timerRef.current = setInterval(() => {
      if (!dirty) return;
      dirty = false;
      setText(displayText(rawRef.current, false));
      handleSentences(false);
    }, UI_INTERVAL_MS);
    try {
      const result = await streamChatCompletion({
        ...request,
        signal: controller.signal,
        onDelta: (raw) => {
          rawRef.current = raw;
          dirty = true;
        },
      });
      stopTimer();
      const interrupted = controller.signal.aborted;
      rawRef.current = result.text || rawRef.current;
      setText(rawRef.current);
      if (!interrupted) {
        handleSentences(true);
        dispatch({ type: 'streamEnd' });
      }
      return { text: rawRef.current, interrupted, error: null };
    } catch (cause) {
      stopTimer();
      const partial = cause instanceof StreamError ? cause.partial : rawRef.current;
      rawRef.current = partial;
      setText(partial);
      const message = cause instanceof Error ? cause.message : 'The model request failed.';
      dispatch({ type: 'streamError', message });
      if (!partial) dispatch({ type: 'read' });
      return { text: partial, interrupted: false, error: message };
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, [handleSentences]);

  const markRead = useCallback(() => {
    queueRef.current!.stop();
    dispatch({ type: 'read' });
  }, []);

  useEffect(() => {
    if (session.state !== 'done') return undefined;
    const timeout = setTimeout(() => {
      setText('');
      setSpeakingSentence(null);
      dispatch({ type: 'cleared' });
    }, DONE_FADE_MS);
    return () => clearTimeout(timeout);
  }, [session.state]);

  // Turning speech off mid-reply stops audio immediately; captions continue.
  useEffect(() => {
    if (!speak) queueRef.current!.stop();
  }, [speak]);

  // Backgrounding mid-reply: stop the stream and audio, keep the text received so far.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' && abortRef.current) interrupt();
      if (state === 'background') queueRef.current!.stop();
    });
    return () => sub.remove();
  }, [interrupt]);

  useEffect(() => () => {
    abortRef.current?.abort();
    queueRef.current?.stop();
    stopTimer();
  }, []);

  return { session, text, tone: reactions ? tone : 'neutral' as AvatarTone, speakingSentence, start, interrupt, markRead };
}
