# Voice agent spec

**Purpose:** two-way voice conversation with Leo through the xAI voice agent (Speech to Speech realtime API).
**Status:** not built. Research notes: [`docs/research/sources/xai-voice-agent.md`](../research/sources/xai-voice-agent.md), [`docs/research/sources/xai-voice-ephemeral.md`](../research/sources/xai-voice-ephemeral.md).

## Requirements

### Symmetric 3-second turn-taking

*Decided by Liv on Dec 20, 2026.*

- **Leo waits 3 seconds before he starts responding.** This mirrors Middleman's 3-second Memory Machine context wait (`MEMORY_MACHINE_CONTEXT_TIMEOUT_MS=3000`), which Liv chose to keep.
- **Symmetrically, Leo must not assume Liv is done speaking until she has been silent for 3 continuous seconds.** Any speech from Liv within that window resets the timer, and Liv keeps the turn.
- In numbers:
  - end-of-turn silence threshold = **3000 ms**
  - response start = **no earlier than the end of that 3000 ms window**
- **Single config constant.** Both rules read one named constant, `TURN_SILENCE_MS = 3000`. Neither side may hard-code its own value, so the two can't drift apart. If the value ever changes, both change together.

```ts
// One source of truth for both sides of turn-taking.
export const TURN_SILENCE_MS = 3000;
// End-of-turn: Liv is done only after TURN_SILENCE_MS of continuous silence.
// Response start: Leo may start speaking only once that window has elapsed.
```

#### Implementation notes

- **xAI server-side VAD.** If the build uses xAI's `server_vad` turn detection, set its end-of-speech silence duration to `TURN_SILENCE_MS` (3000 ms). Do not rely on a shorter provider default.
  - **Verify parameter name.** Neither the saved research notes nor the current xAI docs list a silence-duration setting for the realtime voice agent. Its session parameters document only `turn_detection.type` (`"server_vad"` or `null`) and `turn_detection.idle_timeout_ms`. `idle_timeout_ms` is **not** the end-of-turn setting: it makes the server re-engage the user after the assistant finishes responding, so it must not be used for this requirement.
  - For reference, xAI's separate streaming speech-to-text API uses `endpointing` (silence in ms before `speech_final`, default 400, range 0–5000). That is a different API. Do not assume the realtime agent accepts it.
- **Fallback if server VAD can't be set to 3000 ms.** Use manual turn detection (`turn_detection.type = null`). The client then runs a silence timer of `TURN_SILENCE_MS` from the last detected speech, resets it on any new speech, and only sends `input_audio_buffer.commit` + `response.create` when the timer completes. If the server produces a response before the window ends, hold playback of Leo's audio until `TURN_SILENCE_MS` has passed since Liv's last speech, and discard or cancel it if she speaks again. In every case the client must enforce the window even if the provider does not.
- **Background noise** below the voice-activity (VAD) threshold does not count as speech and does not reset the timer. Only detected speech resets it.
- **Interruptions** (Liv talking over Leo while he is speaking) are out of scope for this requirement. No existing spec covers them. If they are specified later, they must keep this same `TURN_SILENCE_MS` rule for when Leo's next turn may start.

#### Acceptance criteria

| # | Scenario | Expected |
| --- | --- | --- |
| 1 | Liv finishes a sentence, then pauses about 2.5 s mid-thought, then continues speaking | Leo stays silent. The timer resets when she resumes, and Liv keeps the turn. |
| 2 | Liv finishes speaking and stays silent for 3 s or more | Leo responds, starting no earlier than 3000 ms after her last speech. |
| 3 | Liv pauses, speaks briefly at about 2.9 s, pauses again | Each detected speech resets the timer. Leo waits for a full 3 s of silence after her latest speech. |
| 4 | Background noise (fan, traffic, music) below the VAD threshold during the pause | The timer keeps running and is not reset. Leo responds after 3 s. |
| 5 | Response-start timing measured across several turns | Leo's audio never starts less than `TURN_SILENCE_MS` after Liv's last speech. |
| 6 | Config check | Both the end-of-turn threshold and the earliest response start come from `TURN_SILENCE_MS`. No other literal `3000` (or other silence value) controls turn-taking. |
