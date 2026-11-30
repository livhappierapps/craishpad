# Source: xai-release-notes

URL: https://docs.x.ai/developers/release-notes

#### [Release Notes](https://docs.x.ai/developers/release-notes\#release-notes)

# [Release Notes](https://docs.x.ai/developers/release-notes\#release-notes-1)

Copy for LLM [View as Markdown](https://docs.x.ai/developers/release-notes.md)

[Create API key](https://console.x.ai/team/default/api-keys?utm_source=docs&utm_medium=referral&utm_campaign=developers-release-notes&utm_content=article-api-key) [Meet grok-4.7](https://x.ai/news/grok-4-7)

## [November](https://docs.x.ai/developers/release-notes\#november)

November 2

### [grok-imagine-image-quality retired](https://docs.x.ai/developers/release-notes\#grok-imagine-image-quality-retired)

Requests to `grok-imagine-image-quality` and `grok-imagine-image-pro` are now served by `grok-imagine-image-2.0-low`: `grok-imagine-image-2.0` with `quality` set to `low`, at a lower per-image price. No request changes are needed. `usage.cost_in_usd_ticks` on each response reflects the lower price, and gRPC responses (xAI SDK) report `grok-imagine-image-2.0-low` as the `model`. See the [migration guide](https://docs.x.ai/developers/migration/imagine-image-quality-nov-2).

## [October](https://docs.x.ai/developers/release-notes\#october)

October 27

### [Custom moderation controls](https://docs.x.ai/developers/release-notes\#custom-moderation-controls)

You can now set content guidelines on text API requests. Add a `guidelines` array to a Chat Completions or Responses API request to set how Grok handles content in the `nsfw`, `violence`, and `profanity` categories. Grok follows the guidelines as it writes its response. See [Custom Moderation Controls](https://docs.x.ai/developers/advanced-api-usage/custom-moderation-controls).

October 14

### [Grok Voice 3.0 is available](https://docs.x.ai/developers/release-notes\#grok-voice-30-is-available)

`grok-voice-3.0` is now available with Speech to Speech, at the same price as Grok Voice 2.0. `grok-voice-latest` now points to `grok-voice-3.0`, so sessions that use the alias are upgraded automatically. The API is unchanged. To get started, see the [Speech to Speech docs](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech).

October 14

### [Grok Voice 2.0 deprecation](https://docs.x.ai/developers/release-notes\#grok-voice-20-deprecation)

`grok-voice-2.0` is deprecated. To upgrade, set `model` to `grok-voice-3.0` or `grok-voice-latest`, at the same price. See [Upgrading from Grok Voice 2.0](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech#upgrading-from-grok-voice-20).

October 2

### [grok-voice-transcribe-1.0 end of life](https://docs.x.ai/developers/release-notes\#grok-voice-transcribe-10-end-of-life)

`grok-voice-transcribe-1.0` is deprecated and reaches end of life on October 2, 2026. All requests to that slug are routed to `grok-voice-transcribe-2.0` at the same price, with higher accuracy. See the [Speech to Text docs](https://docs.x.ai/developers/model-capabilities/audio/speech-to-text).

## [September](https://docs.x.ai/developers/release-notes\#september)

September 25

### [safety\_identifier request field](https://docs.x.ai/developers/release-notes\#safety_identifier-request-field)

You can now send `safety_identifier`, an opaque end-user identifier assigned by your application, on Chat Completions, the Responses API, deferred chat completions, the Batch API, and the gRPC `GetCompletionsRequest`. It lets SpaceXSI attribute a policy violation to one of your end users rather than to your API key. The legacy `user` field is still accepted. See the [Security FAQ](https://docs.x.ai/developers/faq/security#how-do-i-identify-which-of-my-end-users-caused-a-policy-violation).

September 21

### [Grok 4.7](https://docs.x.ai/developers/release-notes\#grok-47)

Grok 4.7, SpaceXSI's frontier model for coding, agentic tasks, and knowledge work, is now available on the xAI API as `grok-4.7`. It has a 500k context window, text and image inputs with text-only output, and no text output limit. Pricing is $2 / $0.50 / $6 per 1M tokens (input / cached input / output) below 200k prompt tokens, and $4 / $1 / $12 above. Reasoning effort supports low, medium, high (default), and xhigh. On the Responses API, `grok-4.7` always returns `reasoning.encrypted_content`, even when `include` does not list it. It is also served on the [US regional endpoint](https://docs.x.ai/developers/advanced-api-usage/regions). Grok 4.7 Fast is the same model and costs 2x the standard token rates, or 1.5x for long-context requests. It's available only in Cursor and Grok Build, not on the public xAI API, and is billed through your plan there. See the [Grok 4.7 overview](https://docs.x.ai/developers/grok-4-7) and the [announcement](https://x.ai/news/grok-4-7).

September 17

### [Grok Voice Transcribe 2.0](https://docs.x.ai/developers/release-notes\#grok-voice-transcribe-20)

`grok-voice-transcribe-2.0` is now available. Use `grok-voice-transcribe-1.0` or `grok-voice-transcribe-2.0`; the default is `grok-voice-transcribe-2.0`. See the [Speech to Text docs](https://docs.x.ai/developers/model-capabilities/audio/speech-to-text).

September 2

### [grok-imagine-image-quality retirement on November 2](https://docs.x.ai/developers/release-notes\#grok-imagine-image-quality-retirement-on-november-2)

On November 2, 2026, `grok-imagine-image-quality` is retired. Requests to the slug will be served by `grok-imagine-image-2.0` with `quality` set to `low`, with no change to the request or response shape and at a lower per-image price. `grok-imagine-image` (1.0) is not affected. See the [migration guide](https://docs.x.ai/developers/migration/imagine-image-quality-nov-2).

## [August](https://docs.x.ai/developers/release-notes\#august)

August 28

### [Imagine image API updates](https://docs.x.ai/developers/release-notes\#imagine-image-api-updates)

- **Auto quality.** The `quality` parameter on `grok-imagine-image-2.0` now accepts `auto`, and the default when `quality` is omitted has moved from `medium` to `auto`. Auto currently uses `low` for image generation and `medium` for image editing. Images are billed at the quality they are served at. Pass `low` or `medium` explicitly to pin a specific quality. See [Image Generation](https://docs.x.ai/developers/model-capabilities/images/generation#quality).
- **Five reference images.** Image editing now accepts up to 5 source images per request (was 3). See [Multi-Image Editing](https://docs.x.ai/developers/model-capabilities/images/multi-image-editing).
- **New aspect ratios.** Image generation and editing accept `21:9` (cinematic widescreen) and `5:2` (wide banners). See [Image Generation](https://docs.x.ai/developers/model-capabilities/images/generation#aspect-ratio).

August 12

### [Grok 4.6](https://docs.x.ai/developers/release-notes\#grok-46)

Grok 4.6, SpaceXSI's frontier model for coding, agentic tasks, and knowledge work, is now available on the xAI API. It has a 500k context window, text and image inputs with text-only output, and no text output limit. Pricing is $2 / $0.50 / $6 per 1M tokens (input / cached input / output) below 200k prompt tokens, and $4 / $1 / $12 above. Reasoning effort supports low, medium, high (default), and xhigh. See the [Grok 4.6 overview](https://docs.x.ai/developers/grok-4-6) and the [announcement](https://x.ai/news/grok-4-6).

August 11

### [Grok Bot](https://docs.x.ai/developers/release-notes\#grok-bot)

Grok Bot is now available. Durable AI teammates that work on a persistent cloud computer, with messaging, approvals, connectors, and routines. See the [Grok Bot overview](https://docs.x.ai/grok-bot/overview) and [Get started](https://docs.x.ai/grok-bot/get-started).

## [July](https://docs.x.ai/developers/release-notes\#july)

July 31

### [grok-imagine-video-1.5 modalities](https://docs.x.ai/developers/release-notes\#grok-imagine-video-15-modalities)

`grok-imagine-video-1.5` now supports text-to-video, image-to-video, and reference-to-video (including optional preset voices), with native 1080p for T2V and I2V. Text-to-video on this model runs as text-to-image then image-to-video under the hood. See [Video Generation](https://docs.x.ai/developers/model-capabilities/video/generation), [Image-to-Video](https://docs.x.ai/developers/model-capabilities/video/image-to-video), and [Reference-to-Video](https://docs.x.ai/developers/model-capabilities/video/reference-to-video).

July 29

### [Grok Voice 2.0 is available](https://docs.x.ai/developers/release-notes\#grok-voice-20-is-available)

`grok-voice-2.0` is now available with Speech to Speech. `grok-voice-latest` will route to this model starting August 5, 2026. To get started, see the [Speech to Speech docs](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech). For more details, see our [announcement](https://x.ai/news/grok-voice-think-fast-2).

July 23

### [Adjustable VAD threshold for Speech to Text](https://docs.x.ai/developers/release-notes\#adjustable-vad-threshold-for-speech-to-text)

Speech to Text now accepts a `vad_threshold` parameter (streaming query param and batch multipart field) to tune the voice-activity gate that skips non-speech audio. Lower values transcribe quieter or noisier speech — useful for narrowband telephony — and `0` disables the gate. See the [Speech to Text docs](https://docs.x.ai/developers/model-capabilities/audio/speech-to-text).

July 17

### [Grok 4.5 available in the EU](https://docs.x.ai/developers/release-notes\#grok-45-available-in-the-eu)

Grok 4.5 is now available in the API console for EU users. See the [Grok 4.5 overview](https://docs.x.ai/developers/grok-4-5).

July 8

### [Grok 4.5](https://docs.x.ai/developers/release-notes\#grok-45)

Grok 4.5, SpaceXSI's model for coding, agentic tasks, and knowledge work, is now available on the xAI API. Priced at $2 / 1M input tokens and $6 / 1M output tokens, with configurable reasoning effort (low, medium, or high; default high). See the [Grok 4.5 overview](https://docs.x.ai/developers/grok-4-5) and the [announcement](https://x.ai/news/grok-4-5).

## [June](https://docs.x.ai/developers/release-notes\#june)

June 15

### [Priority Processing](https://docs.x.ai/developers/release-notes\#priority-processing)

You can now request higher scheduling priority per request by setting `service_tier: "priority"` on text inference endpoints (Chat Completions and Responses). The response's `service_tier` field reports the tier actually applied, and priority rates are billed only when priority is used. For more details, see the [Priority Processing docs](https://docs.x.ai/developers/advanced-api-usage/priority-processing).

June 10

### [Public URLs and Files API ↔ Imagine integration](https://docs.x.ai/developers/release-notes\#public-urls-and-files-api--imagine-integration)

- **Public URLs for Files** — turn any file in your [Files API](https://docs.x.ai/developers/files) storage into a permanent, unauthenticated URL that anyone can open, embed, or share. Revocable at any time, or set an auto-expiry between 1 hour and 30 days. See the [Public URLs docs](https://docs.x.ai/developers/files/public-urls).
- **Reference stored files as Imagine inputs** — substitute `image_file_id`, `video_file_id`, or `reference_image_file_ids` for URL inputs across every Imagine endpoint, with no need to re-upload bytes or make the file public. See [Imagine → Files API Integration](https://docs.x.ai/developers/model-capabilities/imagine/files/inputs).
- **Persist Imagine outputs to Files** — set `storage_options` on any Imagine request to save the generated asset to your Files storage; pair with `storage_options.public_url` to publish a shareable link in one round trip. See [Imagine → Files API Integration](https://docs.x.ai/developers/model-capabilities/imagine/files/outputs).

## [May](https://docs.x.ai/developers/release-notes\#may)

May 29

### [Smart Turn for Streaming STT](https://docs.x.ai/developers/release-notes\#smart-turn-for-streaming-stt)

The streaming Speech to Text API now supports Smart Turn end-of-turn detection. When enabled via the `smart_turn` query parameter, an ML model predicts whether the speaker has finished their thought at silence boundaries — reducing false endpointing during dictation, number sequences, and mid-sentence pauses. Use `smart_turn_timeout` to set a maximum silence fallback. For more details, see the [Smart Turn docs](https://docs.x.ai/developers/model-capabilities/audio/speech-to-text#smart-turn).

May 29

### [Context Compaction](https://docs.x.ai/developers/release-notes\#context-compaction)

The Context Compaction API is now available. You can shrink long conversations into a shorter context and reuse it in follow-up requests for lower cost, faster time-to-first-token, and sharper responses on long agent loops. For more details, see the [Context Compaction docs](https://docs.x.ai/developers/advanced-api-usage/context-compaction).

### [WebSocket Responses API Mode](https://docs.x.ai/developers/release-notes\#websocket-responses-api-mode)

WebSocket Responses API mode is now available. Drive the Responses API over a single, long-lived WebSocket connection for lower end-to-end latency on tool-heavy agent workloads. For more details, see the [WebSocket Mode docs](https://docs.x.ai/developers/advanced-api-usage/websocket-mode).

May 27

### [Image Search in Web Search](https://docs.x.ai/developers/release-notes\#image-search-in-web-search)

Web Search now supports explicitly searching for images. Enable `enable_image_search` to let Grok search directly for relevant images; responses can include returned images as Markdown image embeds. For details, see [Enable Image Search](https://docs.x.ai/developers/tools/web-search#enable-image-search).

May 19

### [Grok Build 0.1](https://docs.x.ai/developers/release-notes\#grok-build-01)

SpaceXSI's coding model, trained specifically for agentic coding workflows. Currently in early access.

The model slug is [`grok-build-0.1`](https://docs.x.ai/developers/models/grok-build-0.1).

May 14

### [Grok Build](https://docs.x.ai/developers/release-notes\#grok-build)

Grok Build is now available in beta. Use the interactive TUI, run headlessly in scripts, or build apps and orchestrators with the Agent Client Protocol.

Install with a single command:

Bash

```
curl -fsSL https://x.ai/cli/install.sh | bash
```

For more details, see the [Grok Build docs](https://docs.x.ai/build/overview).

May 1

### [Custom Voices](https://docs.x.ai/developers/release-notes\#custom-voices)

You can now clone a voice from a short audio clip and use it across the Text-to-Speech and Speech to Speech APIs. Create and manage your voice catalog from the SpaceXSI console. For more details, check out the [Custom Voices docs](https://docs.x.ai/developers/model-capabilities/audio/custom-voices) and our [blog post](https://x.ai/news/grok-custom-voices).

* * *

## [April](https://docs.x.ai/developers/release-notes\#april)

Apr 30

### [Cost Tracking](https://docs.x.ai/developers/release-notes\#cost-tracking)

Every API response now includes the exact cost of the request via a `cost_in_usd_ticks` field in the `usage` object. Works across chat completions, Responses API, image generation, video generation, and streaming. For more details, see the [Cost Tracking docs](https://docs.x.ai/developers/cost-tracking).

Apr 28

### [Files API TTL](https://docs.x.ai/developers/release-notes\#files-api-ttl)

You can now set an expiration policy on uploaded files using `expires_after` or an explicit `expires_at` timestamp. Expired files are automatically deleted. For more details, see the [Files API docs](https://docs.x.ai/developers/files).

Apr 23

### [Grok Voice 1.0 is available](https://docs.x.ai/developers/release-notes\#grok-voice-10-is-available)

Grok Voice 1.0 is now available with the Speech to Speech API. To get started, check out the [Speech to Speech docs](https://docs.x.ai/developers/model-capabilities/audio/speech-to-speech). For more details, see our [blog post](https://x.ai/news/grok-voice-think-fast-1).

Apr 15

### [Speech to Text is available](https://docs.x.ai/developers/release-notes\#speech-to-text-is-available)

The SpaceXSI Speech to Text API is now generally available. Transcribe audio to text in 25 languages with batch and streaming modes. For more details, check out the [Speech to Text docs](https://docs.x.ai/developers/model-capabilities/audio/speech-to-text).

* * *

## [March](https://docs.x.ai/developers/release-notes\#march)

Mar 16

### [Text-to-Speech is available](https://docs.x.ai/developers/release-notes\#text-to-speech-is-available)

The Text-to-Speech API is now generally available. Generate natural-sounding speech from text with Grok. For more details, check out the [Text-to-Speech docs](https://docs.x.ai/developers/model-capabilities/audio/text-to-speech).

Mar 15

### [Batch API supports Image and Video generation](https://docs.x.ai/developers/release-notes\#batch-api-supports-image-and-video-generation)

The [Batch API](https://docs.x.ai/developers/advanced-api-usage/batch-api) now supports [image generation](https://docs.x.ai/developers/model-capabilities/images/generation), [image editing](https://docs.x.ai/developers/model-capabilities/images/editing), and [video generation](https://docs.x.ai/developers/model-capabilities/video/generation) in addition to chat completions. Both [server-side tools](https://docs.x.ai/developers/tools/overview) and client-side function tools are also now supported in batch requests. Image and video URLs in batch results expire after 1 hour.

### [Batch API JSONL file upload](https://docs.x.ai/developers/release-notes\#batch-api-jsonl-file-upload)

You can now create batches by uploading a [JSONL file](https://docs.x.ai/developers/advanced-api-usage/batch-api#jsonl-file-upload) via the Files API. Supports all batch endpoints including chat, image, and video in a single file.

Mar 10

### [Grok 4.20 and Grok 4.20 Multi-agent are live](https://docs.x.ai/developers/release-notes\#grok-420-and-grok-420-multi-agent-are-live)

- For more details on Grok 4.20 Multi-agent, check out the [docs](https://docs.x.ai/developers/model-capabilities/text/multi-agent)

* * *

## [January](https://docs.x.ai/developers/release-notes\#january)

Jan 28

### [Video Generation & Next-Gen Image Generation](https://docs.x.ai/developers/release-notes\#video-generation--next-gen-image-generation)

[Video Generation](https://docs.x.ai/developers/model-capabilities/video/generation) and a revamped [Image Generation](https://docs.x.ai/developers/model-capabilities/images/generation) are now available.

### [Batch API is released](https://docs.x.ai/developers/release-notes\#batch-api-is-released)

[Batch API](https://docs.x.ai/developers/advanced-api-usage/batch-api) is available for all customers. It enables efficient batch processing of multiple requests, providing a better experience for users who need to submit large volumes of requests at once.

* * *

## [December 2025](https://docs.x.ai/developers/release-notes\#december-2025)

Dec 16

### [Grok Speech to Speech API is released](https://docs.x.ai/developers/release-notes\#grok-speech-to-speech-api-is-released)

Grok Speech to Speech API is generally available. Visit [Grok Speech to Speech API](https://docs.x.ai/developers/model-capabilities/audio/voice) for guidance on using the API.

* * *

## [November 2025](https://docs.x.ai/developers/release-notes\#november-2025)

Nov 19

### [Grok 4.1 Fast is available in Enterprise API](https://docs.x.ai/developers/release-notes\#grok-41-fast-is-available-in-enterprise-api)

You can now use Grok 4.1 Fast in the [xAI Enterprise API](https://x.ai/api). For more details, check out [our blogpost](https://x.ai/news/grok-4-1-fast).

### [Agent tools adapt to Grok 4.1 Fast models and tool prices dropped](https://docs.x.ai/developers/release-notes\#agent-tools-adapt-to-grok-41-fast-models-and-tool-prices-dropped)

- You can now use Grok 4.1 Fast models with the agent tools, check out the [documentation of agent tools](https://docs.x.ai/developers/tools/overview) to get started.
- The price of agent tools drops by up to 50% to no more than $5 per 1000 successful calls, see the new prices at [the pricing page](https://docs.x.ai/developers/pricing#tools-pricing).

Nov 7

### [Files API is generally available](https://docs.x.ai/developers/release-notes\#files-api-is-generally-available)

You can now upload files and use them in chat conversations with the Files API. For more details, check out [our guide on Files](https://docs.x.ai/developers/files).

### [New Tools Available](https://docs.x.ai/developers/release-notes\#new-tools-available)

- **Collections Search Tool**: You can now search through uploaded knowledge bases (collections) in chat conversations via the API. For more details, check out the [docs](https://docs.x.ai/developers/tools/collections-search).
- **Remote MCP Tools**: You can now use tools from remote MCP servers in chat conversations via the API. For more details, check out the [docs](https://docs.x.ai/developers/tools/remote-mcp).
- **Mixing client-side and server-side tools**: You can now mix client-side and server-side tools in the same chat conversation. For more details, check out the [docs](https://docs.x.ai/developers/tools/advanced-usage#mixing-server-side-and-client-side-tools).

* * *

## [October 2025](https://docs.x.ai/developers/release-notes\#october-2025)

Oct 15

### [Tools are now generally available](https://docs.x.ai/developers/release-notes\#tools-are-now-generally-available)

New agentic server-side tools including `web_search`, `x_search`, and `code_execution` are available. For more details, check out [our guide on using Tools](https://docs.x.ai/developers/tools/overview).

* * *

## [September 2025](https://docs.x.ai/developers/release-notes\#september-2025)

Sep 15

### [Responses API is generally available](https://docs.x.ai/developers/release-notes\#responses-api-is-generally-available)

You can now use our stateful Responses API to process requests.

* * *

## [August 2025](https://docs.x.ai/developers/release-notes\#august-2025)

Aug 15

### [Collections API is released](https://docs.x.ai/developers/release-notes\#collections-api-is-released)

You can upload files, create embeddings, and use them for inference with our Collections API.

* * *

## [July 2025](https://docs.x.ai/developers/release-notes\#july-2025)

Jul 9

### [Grok 4 is released](https://docs.x.ai/developers/release-notes\#grok-4-is-released)

You can now use Grok 4 via our API or on [https://grok.com](https://grok.com/).

* * *

## [June 2025](https://docs.x.ai/developers/release-notes\#june-2025)

Jun 6

### [Management API is released](https://docs.x.ai/developers/release-notes\#management-api-is-released)

You can manage your API keys via Management API at
[`https://management-api.x.ai`](https://management-api.x.ai/).

* * *

## [May 2025](https://docs.x.ai/developers/release-notes\#may-2025)

May 29

### [Cached prompt is now available](https://docs.x.ai/developers/release-notes\#cached-prompt-is-now-available)

You can now use cached prompt to save on repeated prompts. For
more info, see [models](https://docs.x.ai/developers/models).

May 20

### [Live Search is available on API](https://docs.x.ai/developers/release-notes\#live-search-is-available-on-api)

Live search is now available on API. Users can generate
completions with queries on supported data sources.

* * *

## [April 2025](https://docs.x.ai/developers/release-notes\#april-2025)

Apr 3

### [Grok 3 models launch on API](https://docs.x.ai/developers/release-notes\#grok-3-models-launch-on-api)

Our latest flagship `Grok 3` models are now generally available via
the API. For more info, see [models](https://docs.x.ai/developers/models).

* * *

## [March 2025](https://docs.x.ai/developers/release-notes\#march-2025)

Mar 19

### [Image Generation Model available on API](https://docs.x.ai/developers/release-notes\#image-generation-model-available-on-api)

The image generation model is available on API. Visit
[Image Generations](https://docs.x.ai/developers/model-capabilities/images/generation) for more details on using the model.

* * *

## [February 2025](https://docs.x.ai/developers/release-notes\#february-2025)

Feb 7

### [Audit Logs](https://docs.x.ai/developers/release-notes\#audit-logs)

Team admins can now view audit logs on [console.x.ai](https://console.x.ai/?utm_source=docs&utm_medium=referral&utm_campaign=developers-release-notes&utm_content=console-home).

* * *

## [January 2025](https://docs.x.ai/developers/release-notes\#january-2025)

Jan 24

### [Docs Dark Mode](https://docs.x.ai/developers/release-notes\#docs-dark-mode)

Released dark mode support on docs.x.ai

Jan 6

### [Status Page](https://docs.x.ai/developers/release-notes\#status-page)

Check service statuses across all SpaceXSI products at
[status.x.ai](https://status.x.ai/).

* * *

## [December 2024](https://docs.x.ai/developers/release-notes\#december-2024)

Dec 31

### [Replit & SpaceXSI](https://docs.x.ai/developers/release-notes\#replit--spacexsi)

Replit Agents can now integrate with SpaceXSI! Start empowering your agents with Grok.
Check out the [announcement](https://x.com/Replit/status/1874211039258333643) for more information.

Dec 30

### [Tokenizer Playground](https://docs.x.ai/developers/release-notes\#tokenizer-playground)

Understanding tokens can be hard. Check out
[console.x.ai](https://console.x.ai/?utm_source=docs&utm_medium=referral&utm_campaign=developers-release-notes&utm_content=console-home) to get a better understanding of what counts as a token.

![Tokenizer example](https://docs.x.ai/_next/image?url=%2Fassets%2Fdocs%2Frelease-notes%2Ftokenizer.png&w=3840&q=75&dpl=e40bbef6eaee2b022df5ee6c0a2c27bfce16dc3a)

Dec 17

### [Structured Outputs](https://docs.x.ai/developers/release-notes\#structured-outputs)

We're excited to announce that Grok now supports structured outputs. Grok can
now format responses in a predefined, organized format rather than free-form text. 1. Specify the
desired schema

Text

```
{
    "name": "movie_response",
    "schema": {
        "type": "object",
        "properties": {
            "title": { "type": "string" },
            "rating": { "type": "number" }
        },
        "required": [ "title", "rating" ],
        "additionalProperties": false
    },
    "strict": true
}
```

2. Get the desired data

Text

```
{
  "title": "Star Wars",
  "rating": 8.6
}
```

Start building more reliable applications. Check out the [docs](https://docs.x.ai/developers/model-capabilities/text/structured-outputs) for more information.

Dec 14

### [Released the new grok-2-1212 and grok-2-vision-1212 models](https://docs.x.ai/developers/release-notes\#released-the-new-grok-2-1212-and-grok-2-vision-1212-models)

A month ago, we launched the public
beta of our enterprise API with grok-beta and grok-vision-beta. We’re adding [grok-2-1212 and\\
grok-2-vision-1212](https://docs.x.ai/developers/models), offering better accuracy, instruction-following,
and multilingual capabilities.

* * *

## [November 2024](https://docs.x.ai/developers/release-notes\#november-2024)

Nov 19

### [LangChain & SpaceXSI](https://docs.x.ai/developers/release-notes\#langchain--spacexsi)

Our API is now available through LangChain!

- Python Docs: [https://python.langchain.com/integrations/providers/xai/](https://python.langchain.com/integrations/providers/xai/)
- Javascript Docs: [https://js.langchain.com/integrations/chat/xai/](https://js.langchain.com/integrations/chat/xai/)

What are you going to build?

Nov 4

### [API Public Beta](https://docs.x.ai/developers/release-notes\#api-public-beta)

We are happy to announce the immediate availability of our API, which
gives developers programmatic access to our Grok series of foundation models. To get started, head
to [console.x.ai](https://console.x.ai/?utm_source=docs&utm_medium=referral&utm_campaign=developers-release-notes&utm_content=console-home) and sign up to create an account. We are excited to see
what developers build using Grok.

* * *

Last updated: November 2, 2026
