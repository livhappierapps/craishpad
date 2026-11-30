# AI face & live captions

Status: built (2026-11-30), v1. Captions are an accessibility feature first: they work with speech off.

## Face image
- The user picks a photo (`expo-image-picker`, square crop). `expo-image-manipulator` center-crops it, resizes it to 512×512 and re-encodes it as JPEG (so HEIC and other formats become JPEG). Sources over 8 MB are refused; output is capped at 300 KB, retrying at lower quality. Nothing is generated.
- Stored only in the encrypted vault, one record per slot (`avatar.primary`, `avatar.<tone>`), with a SHA-256 hash. Displayed from memory (data URI) while unlocked; cleared on lock. The picker's and manipulator's temporary files are deleted right away. No face images in `assets/` or git.
- The face is **never sent to the model** (a test checks the chat code never touches it).
- Setting, changing or removing the face or any mood photo goes through the approval gate (`appearance` target) with **before/after thumbnails**. Mood photos are batched: pick several, then one "Review N face changes" prompt.

## Backups and Clear data
- Encrypted `.cpbackup` exports include the face and mood photos inside the ciphertext (payload `avatars`; the envelope is unchanged, so edition rules still apply).
- Restore re-validates every photo (known slot, real JPEG, ≤ 300 KB, hash recomputed) and stages companion data **and** faces as one gated restore prompt with before/after thumbnails; the face set becomes exactly the backup's. Backups without a face section leave faces alone.
- Clear data removes companion data and every face/mood photo in one gated prompt (thumbnails shown as removed).

## Streaming + captions
- `services/chatStream.ts`: OpenAI-compatible SSE (`stream: true`) via `expo/fetch`, same provider allowlist and key redaction as before. Partial text is kept on errors or Stop; it is saved marked "(Reply stopped before it finished.)", never completed by guesswork.
- `hooks/useCaptionSession.ts` + `services/captions/`: states `idle → streaming ⇄ speaking → pending → done → idle` (muted: `streaming → pending`). UI updates are coalesced every 50 ms; only whole words are shown while streaming (no half-emoji). `pending` = unread caption, cleared by "Done reading" or the next message. Backgrounding mid-reply stops the stream and audio and keeps the text.
- `AppearanceDock` (face left, caption right, above the composer; mirrors in RTL; stacks on narrow screens or font scale ≥ 1.3; smaller face in landscape; caption max ~40% of the screen, scrolls inside, "Jump to latest" when scrolled up; Stop / Done reading are ≥ 44 pt).

## Voice
- `expo-speech`, sentence-chunked (abbreviation/decimal-aware splitter), queued; the current sentence is highlighted. Captions never wait for audio. **Speak replies is off by default** (toggle in Persona › Face & live captions).
- With VoiceOver/TalkBack on, the app does not speak unless "Also speak with a screen reader" is on; instead, finished sentences are announced once (never per token), and tone is never announced.

## Reactions (optional, default on, toggle)
- On-device keyword + punctuation heuristic, conservative: concerned/sad/serious always win over happy signals; mixed or weak → neutral. Only the companion's caption is scored.
- Hysteresis: changes only at sentence ends (or after a 1.5 s dwell in one long clause), confidence ≥ 0.6, minimum hold 1.5 s.
- Tier 1 (`react-native-reanimated`): tilt / shift / bounce / ring glow of the one photo; it cannot change facial features (the settings say so). Tier 2: user-uploaded mood photos, crossfaded, with no extra tilt.
- Reduce Motion: no bounce, pulse, caret blink or crossfade; mood photos swap instantly; concerned/sad use a small static tilt.

## Brand
Face ring and caption border: turquoise + neon pink. Caret, unread dot and "Jump to latest": gold + purple. Red only for errors.

## Not done / follow-ups
- iOS word-level highlight (`onBoundary`) and speech rate/voice settings.
- Open product choices: default reactions on/off, whether an interrupted partial should auto-save (currently yes, marked), whether the idle dock should show a top-bar face chip (currently hidden when idle).
