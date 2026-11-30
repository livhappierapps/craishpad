# Source: xai-voice-agent

URL: https://docs.x.ai/docs/guides/voice/agent

#### [Model Capabilities](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#model-capabilities)

# [Speech to Speech](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#speech-to-speech)

Copy for LLM [View as Markdown](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech.md)

[Create API key](https://console.x.ai/team/default/api-keys?utm_source=docs&utm_medium=referral&utm_campaign=developers-model-capabilities-audio-speech-to-speech&utm_content=article-api-key) [Try Playground](https://console.x.ai/playground/voice/agent?utm_source=docs&utm_medium=referral&utm_campaign=developers-model-capabilities-audio-speech-to-speech&utm_content=playground-cta) [Meet grok-4.7](https://x.ai/news/grok-4-7)

Build real-time voice applications powered by Grok. Stream audio and text bidirectionally via WebSocket for voice assistants, phone agents, and interactive voice systems.

## [Quick Start](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#quick-start)

Connect to the Speech to Speech API and start a conversation:

PythonJavaScript

```
import asyncio
import json
import os
import websockets

async def voice_agent():
    async with websockets.connect(
        "wss://api.x.ai/v1/realtime?model=grok-voice-latest",
        additional_headers={"Authorization": f"Bearer {os.environ['XAI_API_KEY']}"}
    ) as ws:
        # Configure session
        await ws.send(json.dumps({
            "type": "session.update",
            "session": {
                "voice": "eve",
                "instructions": "You are a helpful assistant.",
                "turn_detection": {"type": "server_vad"}
            }
        }))

        # Send a text message
        await ws.send(json.dumps({
            "type": "conversation.item.create",
            "item": {"type": "message", "role": "user",
                     "content": [{"type": "input_text", "text": "Hello!"}]}
        }))
        await ws.send(json.dumps({"type": "response.create"}))

        # Receive audio/text responses
        async for msg in ws:
            event = json.loads(msg)
            print(f"Event: {event['type']}")

asyncio.run(voice_agent())
```

```
import WebSocket from "ws";

const ws = new WebSocket("wss://api.x.ai/v1/realtime?model=grok-voice-latest", {
  headers: { Authorization: `Bearer ${process.env.XAI_API_KEY}` },
});

/*
Web browsers do not support WebSocket headers. Instead, pass an
Ephemeral Token (prefixed with xai-client-secret.) in the WebSocket protocol.

const ws = new WebSocket("wss://api.x.ai/v1/realtime",
  [`xai-client-secret.${XAI_EPHEMERAL_TOKEN}`]);
*/

ws.on("open", () => {
  // Configure session
  ws.send(JSON.stringify({
    type: "session.update",
    session: {
      voice: "eve",
      instructions: "You are a helpful assistant.",
      turn_detection: { type: "server_vad" }
    }
  }));

  // Send a text message
  ws.send(JSON.stringify({
    type: "conversation.item.create",
    item: { type: "message", role: "user",
            content: [{ type: "input_text", text: "Hello!" }] }
  }));
  ws.send(JSON.stringify({ type: "response.create" }));
});

ws.on("message", (data) => {
  const event = JSON.parse(data);
  console.log("Event:", event.type);
});
```

[Get API Key →](https://console.x.ai/team/default/api-keys?campaign=voice-docs-agent&utm_source=docs&utm_medium=referral&utm_campaign=developers-model-capabilities-audio-speech-to-speech&utm_content=api-keys) [API documentation](https://docs.x.ai/developers/rest-api-reference/inference/voice#realtime) [Live Voice Demos](https://x.ai/api/voice) [Pricing](https://docs.x.ai/developers/pricing#voice-api-pricing)

### [Get Started with Our Tester Apps](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#get-started-with-our-tester-apps)

- **[iOS Tester App](https://github.com/xai-org/xai-cookbook/tree/main/examples/voice-agent-mobile/swift)** — A Swift-based iOS app to act as a guide for setting up voice agents in your apps.
- **[Web Agent (WebSocket)](https://github.com/xai-org/xai-cookbook/tree/main/examples/voice-agent-web)** — A web app voice agent using WebSocket.
- **[WebRTC Agent](https://github.com/xai-org/xai-cookbook/tree/main/examples/voice-agent-webrtc)** — A web app voice agent using WebRTC.
- **[Telephony Agent](https://github.com/xai-org/xai-cookbook/tree/main/examples/voice-agent-phone)** — A callable phone agent using Twilio.

## [Authentication](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#authentication)

Authenticate your WebSocket connection with either method:

- **[Ephemeral Tokens](https://docs.x.ai/developers/model-capabilities/audio/ephemeral-tokens)** (recommended) — Short-lived tokens for client-side apps (browsers, mobile). Keeps your API key off the client.
- **API Key** — Pass your API key directly in the `Authorization` header. Server-side only.

Read more in our [API documentation](https://docs.x.ai/developers/rest-api-reference/inference/voice#realtime).

## [Events](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#events)

Once the WebSocket is open, two-way events can begin. Client events are used to provide conversation information and send user audio to the Voice API, while server events include audio and text responses.

[API documentation →](https://docs.x.ai/developers/rest-api-reference/inference/voice#realtime)

## [Model Selection](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#model-selection)

Pass `model` as a query parameter; use a versioned name to pin to a specific release.

PythonJavaScript

```
MODEL = "grok-voice-latest"
url = f"wss://api.x.ai/v1/realtime?model={MODEL}"
```

```
const MODEL = "grok-voice-latest";
const url = `wss://api.x.ai/v1/realtime?model=${MODEL}`;
```

| Model | Description |
| --- | --- |
| `grok-voice-latest` | Alias for `grok-voice-3.0` |
| `grok-voice-3.0` | Flagship voice model |
| `grok-voice-2.0`<br>Deprecated | Previous-generation voice model |

### [Upgrading from Grok Voice 2.0](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#upgrading-from-grok-voice-20)

`grok-voice-latest` points to `grok-voice-3.0`, so sessions that use the alias already run on Grok Voice 3.0. Grok Voice 2.0 is deprecated: if you pin `grok-voice-2.0`, set `model` to `grok-voice-3.0`.

The API is unchanged: Grok Voice 3.0 uses the same endpoint, session parameters, and events as Grok Voice 2.0, at the same price.

## [Session Parameters](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#session-parameters)

After the session has been created, clients may send the [session.update](https://docs.x.ai/developers/rest-api-reference/inference/voice#session.update) event to configure the session.

| Parameter | Type | Description |
| --- | --- | --- |
| `instructions` | string | System prompt. See the [Prompting Guide](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech/prompting-guide) for the recommended structure. |
| `reasoning.effort` | `"high"` \| `"none"` \| optional | Controls whether the model uses reasoning. Defaults to `"high"`. |
| `voice` | string | Voice selection: any built-in voice (e.g. `eve`) or a [custom voice ID](https://docs.x.ai/developers/model-capabilities/audio/custom-voices) (see [Available Voices](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#available-voices)) |
| `tools` | array | Tools available to the voice agent. Supports `file_search`, `web_search`, `x_search`, `mcp`, and `function` types. See [Using Tools](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#using-tools-with-grok-speech-to-speech-api). |
| `turn_detection.type` | string \| null | `"server_vad"` for automatic detection, `null` for manual text turns |
| `turn_detection.idle_timeout_ms` | number \| optional | When set, the server proactively re-engages the user if no speech is detected for this many milliseconds after the assistant finishes responding. The timer re-arms after every response, so it fires repeatedly each `idle_timeout_ms` until the user speaks. Default: `null`. |
| `resumption.enabled` | boolean \| optional | Opt in to [Session Resumption](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#session-resumption): the server caches conversation turns keyed by `conversation_id` and replays them on reconnect so the model stays conditioned on prior context. Defaults to `false`. See [Session Resumption](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#session-resumption). |
| `audio.input.format.type` | string | Input codec: `"audio/pcm"`, `"audio/pcmu"`, `"audio/pcma"`, or `"audio/opus"` |
| `audio.input.format.rate` | number | Input sample rate (PCM only): 8000, 16000, 22050, 24000, 32000, 44100, 48000 |
| `audio.input.transport` | `"json"` \| `"binary"` \| optional | Wire path for input audio. Default: `"json"` (base64 in `input_audio_buffer.append`). `"binary"`: raw codec bytes as WebSocket binary frames. See [Audio Transport](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#audio-transport). |
| `audio.output.format.type` | string | Output codec: `"audio/pcm"`, `"audio/pcmu"`, `"audio/pcma"`, or `"audio/opus"` |
| `audio.output.format.rate` | number | Output sample rate (PCM only): 8000, 16000, 22050, 24000, 32000, 44100, 48000 |
| `audio.output.transport` | `"json"` \| `"binary"` \| optional | Wire path for assistant audio. Default: `"json"` (base64 in `response.output_audio.delta` / `response.audio.delta`). `"binary"`: raw codec bytes as WebSocket binary frames. Mid-session changes apply at the next response boundary. See [Audio Transport](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#audio-transport). |
| `audio.input.transcription.language_hint` | string | BCP-47 language code (e.g. `"ja"`, `"ar"`, `"es-MX"`, `"pt-BR"`) to bias ASR transcription toward a specific language. Can be updated mid-session. See [Language Hint](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#language-hint). |
| `audio.input.transcription.keyterms` | array | List of key terms (e.g. product names, proper nouns) to bias transcription toward. Max 100 terms, each up to 50 characters. Can be updated mid-session. See [Keyterms](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#keyterms). |
| `audio.output.speed` | number | Playback speed multiplier for assistant audio output. Range: 0.7–1.5. Default: `1.0`. Values below 1.0 slow down speech; values above 1.0 speed it up. |
| `replace` | object \| optional | Map of phrases to spoken substitutions applied to the model's output before TTS, e.g. `{"Acme Mobile": "Acme Mobull"}`. Fixes pronunciation by changing the spoken audio without altering the transcript. See [Pronunciation Replacements](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#pronunciation-replacements). |

## [Prompting](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#prompting)

`instructions` is the system prompt. Write it in second person with a fixed section order so the agent stays close to the training distribution. See the [Prompting Guide](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech/prompting-guide) for the recommended structure, tool hygiene, and escalation patterns.

## [Available Voices](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#available-voices)

The same roster of voices works across the Speech to Speech API and Text to Speech API. Browse the full list with tone descriptions and samples in the [voice table](https://docs.x.ai/developers/model-capabilities/audio/text-to-speech#voices), or fetch it programmatically via [`GET /v1/tts/voices`](https://docs.x.ai/developers/rest-api-reference/inference/voice). Pass the lowercase voice ID as the `voice` parameter on `session.update`.

### [Custom Voices](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#custom-voices)

Need a voice that isn't in this list? Clone any voice from a short reference clip with the [Custom Voices API](https://docs.x.ai/developers/model-capabilities/audio/custom-voices). The resulting `voice_id` works as the `voice` parameter on `session.update` exactly like a built-in voice.

### [Selecting a Voice](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#selecting-a-voice)

Specify the voice in your session configuration using the `voice` parameter:

PythonJavaScript

```
# Configure session with a specific voice
session_config = {
    "type": "session.update",
    "session": {
        "voice": "eve",  # any built-in voice or custom voice ID
        "instructions": "You are a helpful assistant.",
        # Audio format settings (these are the defaults if not specified)
        "audio": {
            "input": {"format": {"type": "audio/pcm", "rate": 24000}},
            "output": {"format": {"type": "audio/pcm", "rate": 24000}}
        }
    }
}

await ws.send(json.dumps(session_config))
```

```
// Configure session with a specific voice
const sessionConfig = {
  type: "session.update",
  session: {
    voice: "eve", // any built-in voice or custom voice ID
    instructions: "You are a helpful assistant.",
    // Audio format settings (these are the defaults if not specified)
    audio: {
      input: { format: { type: "audio/pcm", rate: 24000 } },
      output: { format: { type: "audio/pcm", rate: 24000 } }
    }
  }
};

ws.send(JSON.stringify(sessionConfig));
```

## [Audio](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#audio)

When `turn_detection.type` is set to `server_vad`, we'll perform Voice Activity Detection (VAD) and automatically detect when the user is finished speaking. If you are using server VAD, you'll only need the [input\_audio\_buffer.append](https://docs.x.ai/developers/rest-api-reference/inference/voice#input_audio_buffer.append) event.

Otherwise, you'll need to send the [commit](https://docs.x.ai/developers/rest-api-reference/inference/voice#input_audio_buffer.commit) event once the user is finished speaking, and use [clear](https://docs.x.ai/developers/rest-api-reference/inference/voice#input_audio_buffer.clear) to discard all audio that has been appended but not committed yet.

### [Configuring Audio Format](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#configuring-audio-format)

Specify the audio codec and sample rate in the `audio` [session parameters](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#session-parameters). Input and output are specified separately and do not need to match. Codec (`format`) is independent of wire path (`transport`); see [Audio Transport](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#audio-transport).

| Format | Encoding | Container Types | Sample Rate |
| --- | --- | --- | --- |
| **`audio/pcm`** (Default) | Linear16, Little-endian | Raw, WAV, AIFF | Configurable (see below) |
| **`audio/pcmu`** | G.711 μ-law (Mulaw) | Raw | 8000 Hz |
| **`audio/pcma`** | G.711 A-law | Raw | 8000 Hz |
| **`audio/opus`** | Opus | Raw packets (one packet per payload) | 24000 Hz |

When using the `audio/pcm` format, you can configure the sample rate to one of the following supported values:

| Sample Rate | Quality | Description |
| --- | --- | --- |
| **8000 Hz** | Telephone | Narrowband, suitable for voice calls |
| **16000 Hz** | Wideband | Good for speech recognition |
| **22050 Hz** | Standard | Balanced quality and bandwidth |
| **24000 Hz** (Default) | High | Recommended for most use cases |
| **32000 Hz** | Very High | Enhanced audio clarity |
| **44100 Hz** | CD Quality | Standard for music / media |
| **48000 Hz** | Professional | Studio-grade audio |

You can configure the audio format and sample rate for both input and output in the session configuration:

PythonJavaScript

```
# Configure audio format with custom sample rate for input and output
session_config = {
    "type": "session.update",
    "session": {
        "audio": {
            "input": {
                "format": {
                    "type": "audio/pcm",  # or "audio/pcmu" or "audio/pcma"
                    "rate": 16000  # Only applicable for audio/pcm
                }
            },
            "output": {
                "format": {
                    "type": "audio/pcm",  # or "audio/pcmu" or "audio/pcma"
                    "rate": 16000  # Only applicable for audio/pcm
                }
            }
        },
        "instructions": "You are a helpful assistant.",
    }
}

await ws.send(json.dumps(session_config))
```

```
// Configure audio format with custom sample rate for input and output
const sessionConfig = {
  type: "session.update",
  session: {
    audio: {
      input: {
        format: {
          type: "audio/pcm", // or "audio/pcmu" or "audio/pcma"
          rate: 16000 // Only applicable for audio/pcm
        }
      },
      output: {
        format: {
          type: "audio/pcm", // or "audio/pcmu" or "audio/pcma"
          rate: 16000 // Only applicable for audio/pcm
        }
      }
    },
    instructions: "You are a helpful assistant.",
  }
};

ws.send(JSON.stringify(sessionConfig));
```

### [Audio Transport](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#audio-transport)

`format` selects the **codec**. `transport` selects how those bytes travel on the WebSocket:

|  | **Input** | **Output** |
| --- | --- | --- |
| **`json`** (default) | Base64 in [`input_audio_buffer.append`](https://docs.x.ai/developers/rest-api-reference/inference/voice#input_audio_buffer.append) | Base64 in [`response.output_audio.delta`](https://docs.x.ai/developers/rest-api-reference/inference/voice#response.output_audio.delta) / `response.audio.delta` |
| **`binary`** | Raw codec bytes as WebSocket **binary** frames (no protocol header) | Same binary frames; lifecycle events (`response.created`, `response.done`, transcripts, etc.) stay JSON |

Omit `transport` (or set `"json"`) to keep existing clients unchanged.

**Input dual-accept:** when input format is configured, the server accepts **both** JSON append and binary frames for that codec. Use `input.transport` as the preferred send path for your client; you do not need to drain one channel before the other mid-session.

**Output is strict:** assistant audio is emitted only on `output.transport`. Changing `output.transport` mid-session applies at the **next response boundary** so a single utterance never mixes JSON deltas and binary frames.

**Opus:** each JSON `delta` / `audio` field or each binary frame is one raw Opus packet (24 kHz mono). There is no extra framing header on binary frames.

Example: PCM over binary on both directions:

PythonJavaScript

```
session_config = {
    "type": "session.update",
    "session": {
        "audio": {
            "input": {
                "format": {"type": "audio/pcm", "rate": 24000},
                "transport": "binary",
            },
            "output": {
                "format": {"type": "audio/pcm", "rate": 24000},
                "transport": "binary",
            },
        },
    },
}
await ws.send(json.dumps(session_config))

# Send mic audio as raw PCM16 little-endian frames (not base64 JSON)
await ws.send(pcm16_bytes)  # WebSocket binary message

# Receive: binary messages are audio; text messages are JSON events
async for message in ws:
    if isinstance(message, bytes):
        # raw PCM16 (or Opus packets if format is audio/opus)
        play(message)
    else:
        event = json.loads(message)
        # response.done, transcripts, etc.
```

```
const sessionConfig = {
  type: "session.update",
  session: {
    audio: {
      input: {
        format: { type: "audio/pcm", rate: 24000 },
        transport: "binary",
      },
      output: {
        format: { type: "audio/pcm", rate: 24000 },
        transport: "binary",
      },
    },
  },
};
ws.send(JSON.stringify(sessionConfig));

// Send mic audio as raw PCM16 little-endian frames
ws.send(pcm16ArrayBuffer); // binary WebSocket frame

ws.binaryType = "arraybuffer";
ws.on("message", (data) => {
  if (data instanceof ArrayBuffer || Buffer.isBuffer(data)) {
    // raw PCM16 (or Opus packets if format is audio/opus)
    play(data);
    return;
  }
  const event = JSON.parse(data.toString());
  // response.done, transcripts, etc.
});
```

### [Receiving and Playing Audio](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#receiving-and-playing-audio)

Decode and play base64 PCM16 audio received from the API when `output.transport` is `"json"` (default). Use the same sample rate as configured. For `transport: "binary"`, play the binary frame payload directly (same codec bytes, no base64).

PythonJavaScript

```
import base64
import numpy as np

# Configure session with 16kHz sample rate for lower bandwidth (input and output)
session_config = {
    "type": "session.update",
    "session": {
        "instructions": "You are a helpful assistant.",
        "voice": "eve",
        "turn_detection": {
            "type": "server_vad",
        },
        "audio": {
            "input": {
                "format": {
                    "type": "audio/pcm",
                    "rate": 16000  # 16kHz for lower bandwidth usage
                }
            },
            "output": {
                "format": {
                    "type": "audio/pcm",
                    "rate": 16000  # 16kHz for lower bandwidth usage
                }
            }
        }
    }
}
await ws.send(json.dumps(session_config))

# When processing audio, use the same sample rate
SAMPLE_RATE = 16000

# Convert audio data to PCM16 and base64
def audio_to_base64(audio_data: np.ndarray) -> str:
    """Convert float32 audio array to base64 PCM16 string."""
    # Normalize to [-1, 1] and convert to int16
    audio_int16 = (audio_data * 32767).astype(np.int16)
    # Encode to base64
    audio_bytes = audio_int16.tobytes()
    return base64.b64encode(audio_bytes).decode('utf-8')

# Convert base64 PCM16 to audio data
def base64_to_audio(base64_audio: str) -> np.ndarray:
    """Convert base64 PCM16 string to float32 audio array."""
    # Decode base64
    audio_bytes = base64.b64decode(base64_audio)
    # Convert to int16 array
    audio_int16 = np.frombuffer(audio_bytes, dtype=np.int16)
    # Normalize to [-1, 1]
    return audio_int16.astype(np.float32) / 32768.0
```

```
// Configure session with 16kHz sample rate for lower bandwidth (input and output)
const sessionConfig = {
  type: "session.update",
  session: {
    instructions: "You are a helpful assistant.",
    voice: "eve",
    turn_detection: { type: "server_vad" },
    audio: {
      input: {
        format: {
          type: "audio/pcm",
          rate: 16000 // 16kHz for lower bandwidth usage
        }
      },
      output: {
        format: {
          type: "audio/pcm",
          rate: 16000 // 16kHz for lower bandwidth usage
        }
      }
    }
  }
};
ws.send(JSON.stringify(sessionConfig));

// When processing audio, use the same sample rate
const SAMPLE_RATE = 16000;

// Create AudioContext with matching sample rate
const audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });

// Helper function to convert Float32Array to base64 PCM16
function float32ToBase64PCM16(float32Array) {
  const pcm16 = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  return btoa(String.fromCharCode(...bytes));
}

// Helper function to convert base64 PCM16 to Float32Array
function base64PCM16ToFloat32(base64String) {
  const binaryString = atob(base64String);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / 32768.0;
  }
  return float32;
}
```

## [Pronunciation Replacements](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#pronunciation-replacements)

Use the `replace` parameter to fix how the model pronounces specific words or phrases. Each key is matched (case-insensitively) in the model's output and swapped for its replacement value **before** text-to-speech — so only the spoken audio changes; the transcript the user sees keeps the original text.

This is useful for brand names, acronyms, or domain terms the model mispronounces. For example, mapping `"Acme Mobile"` to `"Acme Mobull"` makes the audio say it correctly while the transcript still reads "Acme Mobile".

PythonJavaScript

```
await ws.send(json.dumps({
    "type": "session.update",
    "session": {
        "voice": "eve",
        "instructions": "You are a helpful assistant.",
        "replace": {"Acme Mobile": "Acme Mobull"}
    }
}))
```

```
ws.send(JSON.stringify({
  type: "session.update",
  session: {
    voice: "eve",
    instructions: "You are a helpful assistant.",
    replace: { "Acme Mobile": "Acme Mobull" }
  }
}));
```

Matching behavior:

- Matching is case-insensitive; the replacement is spoken using the casing you provide.
- Whole-word boundaries are required, so `Acme, Mobile`, `Acme-Mobile`, and `Acme Mobiles` do **not** match.
- When multiple keys share a prefix, the longest match wins.
- The map can be updated mid-session with another `session.update`; the applied map is echoed back on `session.updated`.

## [Supported Languages](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#supported-languages)

The Speech to Speech API supports 20+ languages with native-quality accents. The model automatically detects the input language and responds naturally in the same language — no configuration required.

| Language | Code |
| --- | --- |
| English | `en` |
| Arabic (Egypt) | `ar-EG` |
| Arabic (Saudi Arabia) | `ar-SA` |
| Arabic (United Arab Emirates) | `ar-AE` |
| Bengali | `bn` |
| Chinese (Simplified) | `zh` |
| French | `fr` |
| German | `de` |
| Hindi | `hi` |
| Indonesian | `id` |
| Italian | `it` |
| Japanese | `ja` |
| Korean | `ko` |
| Portuguese (Brazil) | `pt-BR` |
| Portuguese (Portugal) | `pt-PT` |
| Russian | `ru` |
| Spanish (Mexico) | `es-MX` |
| Spanish (Spain) | `es-ES` |
| Turkish | `tr` |
| Vietnamese | `vi` |

The model is also capable of conversing in additional languages beyond those listed above, with varying degrees of accuracy. You can specify a preferred language or accent in your system instructions for consistent multilingual experiences.

### [Language Hint](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#language-hint)

Bias transcription toward a specific language by setting `audio.input.transcription.language_hint` in `session.update`. Use a BCP-47 code from the [Supported Languages](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#supported-languages) table. Can be changed mid-session.

For Spanish and Portuguese, you must specify a regional variant (e.g. `"es-MX"`, `"es-ES"`, `"pt-BR"`, `"pt-PT"`) — bare `"es"` and `"pt"` are not accepted. Unrecognized codes are silently ignored and fall back to automatic language detection.

PythonJavaScript

```
await ws.send(json.dumps({
    "type": "session.update",
    "session": {
        "audio": {
            "input": {
                "transcription": {
                    "language_hint": "ja"
                }
            }
        }
    }
}))
```

```
ws.send(JSON.stringify({
  type: "session.update",
  session: {
    audio: {
      input: {
        transcription: {
          language_hint: "ja"
        }
      }
    }
  }
}));
```

### [Keyterms](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#keyterms)

Bias transcription toward domain-specific vocabulary — product names, proper nouns, brand names, or technical terms that the model might otherwise mis-transcribe — by setting `audio.input.transcription.keyterms` in `session.update`. Provide an array of strings, up to 100 terms with each term up to 50 characters. Keyterms can be updated mid-session.

PythonJavaScript

```
await ws.send(json.dumps({
    "type": "session.update",
    "session": {
        "audio": {
            "input": {
                "transcription": {
                    "keyterms": ["SpaceXSI", "Grok", "Understand The Universe"]
                }
            }
        }
    }
}))
```

```
ws.send(JSON.stringify({
  type: "session.update",
  session: {
    audio: {
      input: {
        transcription: {
          keyterms: ["SpaceXSI", "Grok", "Understand The Universe"]
        }
      }
    }
  }
}));
```

## [Using Tools with Grok Speech to Speech API](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#using-tools-with-grok-speech-to-speech-api)

The Grok Speech to Speech API supports various tools that can be configured in your session to enhance the capabilities of your voice agent. Tools can be configured in the `session.update` message.

### [Available Tool Types](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#available-tool-types)

- **Collections Search (`file_search`)** \- Search through your uploaded document collections
- **Web Search (`web_search`)** \- Search the web for current information
- **X Search (`x_search`)** \- Search X (Twitter) for posts and information
- **Remote MCP Tools (`mcp`)** \- Connect to external [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) servers for custom tools
- **Custom Functions** \- Define your own function tools with JSON schemas

### [Collections Search with `file_search`](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#collections-search-with-file_search)

Use the `file_search` tool to enable your voice agent to search through document collections. You'll need to create a collection first using the [Collections API](https://docs.x.ai/developers/rest-api-reference/collections).

PythonJavaScript

```
COLLECTION_ID = "your-collection-id"  # Replace with your collection ID

session_config = {
    "type": "session.update",
    "session": {
        ...
        "tools": [\
            {\
                "type": "file_search",\
                "vector_store_ids": [COLLECTION_ID],\
                "max_num_results": 10,\
            },\
        ],
    },
}
```

```
const COLLECTION_ID = "your-collection-id"; // Replace with your collection ID

const sessionConfig = {
    type: "session.update",
    session: {
        ...
        tools: [\
            {\
                type: "file_search",\
                vector_store_ids: [COLLECTION_ID],\
                max_num_results: 10,\
            },\
        ],
    },
};
```

### [Web Search and X Search](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#web-search-and-x-search)

Configure web search and X search tools to give your voice agent access to current information from the web and X (Twitter). Both tools run server-side — enable them by listing them in `session.tools`, optionally with the same filtering parameters as the text-API [Web Search](https://docs.x.ai/developers/tools/web-search) and [X Search](https://docs.x.ai/developers/tools/x-search) tools.

PythonJavaScript

```
session_config = {
    "type": "session.update",
    "session": {
        ...
        "tools": [\
            {\
                "type": "web_search",\
                "allowed_domains": ["x.ai", "docs.x.ai"],\
                "location": {"country": "US", "city": "San Francisco"},\
            },\
            {\
                "type": "x_search",\
                "allowed_x_handles": ["xai"],\
                "from_date": "2025-01-01",\
                "to_date": "2025-06-01",\
            },\
        ],
    },
}
```

```
const sessionConfig = {
    type: "session.update",
    session: {
        ...
        tools: [\
            {\
                type: "web_search",\
                allowed_domains: ["x.ai", "docs.x.ai"],\
                location: { country: "US", city: "San Francisco" },\
            },\
            {\
                type: "x_search",\
                allowed_x_handles: ["xai"],\
                from_date: "2025-01-01",\
                to_date: "2025-06-01",\
            },\
        ],
    },
};
```

#### [Web Search Parameters](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#web-search-parameters)

| Parameter | Required | Description |
| --- | --- | --- |
| `allowed_domains` | No | Only include results from these domains (no protocol or path, e.g. `example.com`). Max 5. Mutually exclusive with `excluded_domains` — do not set both on the same tool. |
| `excluded_domains` | No | Exclude results from these domains. Max 5. Mutually exclusive with `allowed_domains` — do not set both on the same tool. |
| `enable_image_understanding` | No | Let the agent view images found during web search. |
| `location` | No | Bias results by location: `country` (ISO 3166-1 alpha-2 or full name), `city`, `region`, `timezone` (IANA, e.g. `America/Los_Angeles`). Also accepted under the text-API name `user_location`. |

#### [X Search Parameters](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#x-search-parameters)

| Parameter | Required | Description |
| --- | --- | --- |
| `allowed_x_handles` | No | Only include posts from these X handles (without `@`). Max 20. Mutually exclusive with `excluded_x_handles` — do not set both on the same tool. |
| `excluded_x_handles` | No | Exclude posts from these X handles. Max 20. Mutually exclusive with `allowed_x_handles` — do not set both on the same tool. |
| `from_date` | No | Only consider posts from this date, ISO-8601 `YYYY-MM-DD`. Must not be later than `to_date`. |
| `to_date` | No | Only consider posts up to this date, ISO-8601 `YYYY-MM-DD`. |
| `enable_image_understanding` | No | Let the agent view images in posts. |
| `enable_video_understanding` | No | Let the agent view videos in posts. |

An invalid configuration — too many entries, `allowed_*` and `excluded_*` set together, or a malformed/inverted date window — is rejected with an `error` event that describes the problem. The session stays connected and its previous configuration remains in effect.

### [Remote MCP Tools](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#remote-mcp-tools)

Use the `mcp` tool type to connect your voice agent to external [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) servers. This lets you extend your voice agent with third-party or custom tools without implementing them as client-side functions — SpaceXSI manages the MCP server connection and tool execution on your behalf.

PythonJavaScript

```
session_config = {
    "type": "session.update",
    "session": {
        ...
        "tools": [\
            {\
                "type": "mcp",\
                "server_url": "https://mcp.example.com/mcp",\
                "server_label": "my-tools",\
            },\
        ],
    },
}
```

```
const sessionConfig = {
    type: "session.update",
    session: {
        ...
        tools: [\
            {\
                type: "mcp",\
                server_url: "https://mcp.example.com/mcp",\
                server_label: "my-tools",\
            },\
        ],
    },
};
```

#### [MCP Tool Parameters](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#mcp-tool-parameters)

| Parameter | Required | Description |
| --- | --- | --- |
| `server_url` | Yes | The URL of the MCP server. Only Streaming HTTP and SSE transports are supported. |
| `server_label` | Yes | A label to identify the server (used for tool call prefixing). |
| `server_description` | No | A description of what the server provides. |
| `allowed_tools` | No | List of specific tool names to allow. If omitted, all tools from the server are available. |
| `authorization` | No | A token set in the `Authorization` header on requests to the MCP server. |
| `headers` | No | Additional headers to include in requests to the MCP server. |

#### [Advanced MCP Configuration](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#advanced-mcp-configuration)

You can restrict which tools are available, provide authentication, and add custom headers:

PythonJavaScript

```
session_config = {
    "type": "session.update",
    "session": {
        ...
        "tools": [\
            {\
                "type": "mcp",\
                "server_url": "https://mcp.example.com/mcp",\
                "server_label": "my-tools",\
                "server_description": "Custom business tools for order management",\
                "allowed_tools": ["lookup_order", "check_inventory"],\
                "authorization": "Bearer your-token-here",\
                "headers": {\
                    "X-Custom-Header": "value"\
                },\
            },\
        ],
    },
}
```

```
const sessionConfig = {
    type: "session.update",
    session: {
        ...
        tools: [\
            {\
                type: "mcp",\
                server_url: "https://mcp.example.com/mcp",\
                server_label: "my-tools",\
                server_description: "Custom business tools for order management",\
                allowed_tools: ["lookup_order", "check_inventory"],\
                authorization: "Bearer your-token-here",\
                headers: {\
                    "X-Custom-Header": "value",\
                },\
            },\
        ],
    },
};
```

#### [Multiple MCP Servers](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#multiple-mcp-servers)

You can connect to multiple MCP servers simultaneously, each providing different capabilities:

PythonJavaScript

```
session_config = {
    "type": "session.update",
    "session": {
        ...
        "tools": [\
            {\
                "type": "mcp",\
                "server_url": "https://mcp.deepwiki.com/mcp",\
                "server_label": "deepwiki",\
            },\
            {\
                "type": "mcp",\
                "server_url": "https://your-tools.example.com/mcp",\
                "server_label": "custom-tools",\
                "allowed_tools": ["search_database", "format_data"],\
            },\
        ],
    },
}
```

```
const sessionConfig = {
    type: "session.update",
    session: {
        ...
        tools: [\
            {\
                type: "mcp",\
                server_url: "https://mcp.deepwiki.com/mcp",\
                server_label: "deepwiki",\
            },\
            {\
                type: "mcp",\
                server_url: "https://your-tools.example.com/mcp",\
                server_label: "custom-tools",\
                allowed_tools: ["search_database", "format_data"],\
            },\
        ],
    },
};
```

MCP tools are server-side tools — SpaceXSI handles the connection and execution automatically. Unlike custom function tools, you don't need to handle tool call responses in your client code. For more details on MCP tool configuration, see the [Remote MCP Tools](https://docs.x.ai/developers/tools/remote-mcp) guide.

### [Custom Function Tools](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#custom-function-tools)

You can define custom function tools with JSON schemas to extend your voice agent's capabilities.

PythonJavaScript

```
session_config = {
    "type": "session.update",
    "session": {
        ...
        "tools": [\
            {\
                "type": "function",\
                "name": "generate_random_number",\
                "description": "Generate a random number between min and max values",\
                "parameters": {\
                    "type": "object",\
                    "properties": {\
                        "min": {\
                            "type": "number",\
                            "description": "Minimum value (inclusive)",\
                        },\
                        "max": {\
                            "type": "number",\
                            "description": "Maximum value (inclusive)",\
                        },\
                    },\
                    "required": ["min", "max"],\
                },\
            },\
        ],
    },
}
```

```
const sessionConfig = {
    type: "session.update",
    session: {
        ...
        tools: [\
            {\
                type: "function",\
                name: "generate_random_number",\
                description: "Generate a random number between min and max values",\
                parameters: {\
                    type: "object",\
                    properties: {\
                        min: {\
                            type: "number",\
                            description: "Minimum value (inclusive)",\
                        },\
                        max: {\
                            type: "number",\
                            description: "Maximum value (inclusive)",\
                        },\
                    },\
                    required: ["min", "max"],\
                },\
            },\
        ],
    },
};
```

### [Combining Multiple Tools](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#combining-multiple-tools)

You can combine multiple tool types in a single session configuration, including server-side tools (web search, X search, collections, MCP) and client-side function tools:

PythonJavaScript

```
session_config = {
    "type": "session.update",
    "session": {
        ...
        "tools": [\
            {\
                "type": "file_search",\
                "vector_store_ids": ["your-collection-id"],\
                "max_num_results": 10,\
            },\
            {\
                "type": "web_search",\
            },\
            {\
                "type": "x_search",\
            },\
            {\
                "type": "mcp",\
                "server_url": "https://mcp.example.com/mcp",\
                "server_label": "my-tools",\
            },\
            {\
                "type": "function",\
                "name": "generate_random_number",\
                "description": "Generate a random number",\
                "parameters": {\
                    "type": "object",\
                    "properties": {\
                        "min": {"type": "number"},\
                        "max": {"type": "number"},\
                    },\
                    "required": ["min", "max"],\
                },\
            },\
        ],
    },
}
```

```
const sessionConfig = {
    type: "session.update",
    session: {
        ...
        tools: [\
            {\
                type: "file_search",\
                vector_store_ids: ["your-collection-id"],\
                max_num_results: 10,\
            },\
            {\
                type: "web_search",\
            },\
            {\
                type: "x_search",\
            },\
            {\
                type: "mcp",\
                server_url: "https://mcp.example.com/mcp",\
                server_label: "my-tools",\
            },\
            {\
                type: "function",\
                name: "generate_random_number",\
                description: "Generate a random number",\
                parameters: {\
                    type: "object",\
                    properties: {\
                        min: { type: "number" },\
                        max: { type: "number" },\
                    },\
                    required: ["min", "max"],\
                },\
            },\
        ],
    },
};
```

Server-side tools (web search, X search, collections, and MCP) are executed automatically by SpaceXSI — you don't need to handle their responses. Only custom function tools require client-side handling. For more details, see [Collections](https://docs.x.ai/developers/rest-api-reference/collections), [Web Search](https://docs.x.ai/developers/tools/web-search), [X Search](https://docs.x.ai/developers/tools/x-search), and [Remote MCP Tools](https://docs.x.ai/developers/tools/remote-mcp).

### [Handling Function Call Responses](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#handling-function-call-responses)

When you define custom function tools, the voice agent will call these functions during conversation. You need to handle these function calls, execute them, and return the results to continue the conversation.

### [Function Call Flow](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech\#function-call-flow)

1. **Agent decides to
