# Source: gemini-interactions

URL: https://ai.google.dev/gemini-api/docs/interactions/interactions-overview

Skip to main content

info

Welcome to the new home for Gemini API documentation in Google AI Studio.

Dismiss

menu\_open [arrow\_back](https://aistudio.google.com/prompts/new_chat)

[Get API key](https://aistudio.google.com/api-keys)

# Interactions API

content\_copy  check Copy page

The Interactions API is our new interface and the most straightforward way tobuild with Gemini models and agents. As of June 2026, it is Generally Availableand the recommended interface for all new projects.

While it is now considered legacy, the original [`generateContent`](https://aistudio.google.com/docs/text-generation?generate-content=true) API remains fullysupported.

## Why use the Interactions API?   link

- **New capabilities out of the box**: Optional server-side conversation stateusing `previous_interaction_id`, observable execution steps for debuggingand UI rendering, and background execution for long-running tasks using`background=true`.

- **Lower cost with higher cache hit rates**: Server-side state managementenables more efficient context caching across turns, reducing token costsfor multi-turn conversations.

- **Built for frontier models and agents**: Purpose-built for thinking models,multi-step tool use, and complex reasoning flows — simplifying the processof building, debugging, and orchestrating agentic applications.

- **Single API for models and agents**: One unified interface for callingGemini models and agents directly such as Deep Research and custom managedagents — no separate endpoints or patterns to learn.

- **Where new things launch**: Going forward, new models and capabilitiesbeyond the core mainline family, along with new agentic capabilities andtools, will launch on the Interactions API.


By default, the Interactions API stores requests so you can leverage theserver-side state management features by using `previous_interaction_id`. Youcan opt into stateless behavior by setting `store=false`. See the [dataretention](https://aistudio.google.com/docs/interactions-overview#data-storage-retention) section fordetails.

## Get started   link

- **Set up your coding agent**: Connect to the **Gemini Docs MCP** and installthe `gemini-api-dev` skill to give your assistant direct access to thelatest developer docs and best practices. [Set up your coding agent→](https://aistudio.google.com/docs/coding-agents)

- **Migrate from `generateContent`**: If you have an existing integration,follow the [Migration Guide](https://aistudio.google.com/docs/migrate-to-interactions) to transition tothe Interactions API.

- **Get started**: Get started in the [Interactions API Get startedguide](https://aistudio.google.com/docs/get-started).


### Feature Guides   link

Explore the specific capabilities of the Interactions API through these guides.You can use the toggle on these pages to switch between generateContent andInteractions API:

- [Text generation](https://aistudio.google.com/docs/text-generation)
- [Image generation](https://aistudio.google.com/docs/image-generation)
- [Image understanding](https://aistudio.google.com/docs/image-understanding)
- [Audio understanding](https://aistudio.google.com/docs/audio)
- [Video understanding](https://aistudio.google.com/docs/video-understanding)
- [Document processing](https://aistudio.google.com/docs/document-processing)
- [Function calling](https://aistudio.google.com/docs/function-calling)
- [Structured output](https://aistudio.google.com/docs/structured-output)
- [Deep Research agent](https://aistudio.google.com/docs/deep-research)
- [Flex inference](https://aistudio.google.com/docs/flex-inference)
- [Priority inference](https://aistudio.google.com/docs/priority-inference)

## How the Interactions API works   link

The Interactions API centers around a core resource: the [**`Interaction`**](https://ai.google.dev/api/interactions-api#Resource:Interaction).An `Interaction` represents a complete turn in a conversation or task. It actsas a session record, containing the entire history of an interaction as achronological sequence of **execution steps**. These steps include modelthoughts, server-side or client-side tool calls and results (like`function_call` and `function_result`), and the final `model_output`. The storedresource (retrieved via `interactions.get`) also includes `user_input` steps forfull context, though the `interactions.create` response only returnsmodel-generated steps.

When you make a call to [`interactions.create`](https://ai.google.dev/api/interactions-api#CreateInteraction),you are creating a new `Interaction` resource:

content\_copy

Python

JavaScript

Java

Go

REST

Python

```
from google import genai

client = genai.Client()

interaction = client.interactions.create(
    model="gemini-3.8-flash",
    input="Tell me a short story about a time-traveling lighthouse."
)

print(interaction.output_text)
```

### Server-side state management   link

You can use the `id` of a completed interaction in a subsequent call using the`previous_interaction_id` parameter to continue the conversation. The serveruses this ID to retrieve the conversation history, saving you from having toresend the entire chat history:

content\_copy

Python

JavaScript

Java

Go

REST

Python

```
from google import genai

client = genai.Client()

# 1. First turn
turn1 = client.interactions.create(
    model="gemini-3.8-flash",
    input="Hi, my name is Phil."
)

# 2. Second turn (chained using previous_interaction_id)
turn2 = client.interactions.create(
    model="gemini-3.8-flash",
    input="What is my name?",
    previous_interaction_id=turn1.id
)

print(turn2.output_text)
```

The `previous_interaction_id` parameter preserves only the conversation history(inputs and outputs) using `previous_interaction_id`. The other parameters are **interaction-scoped** and apply only to the specific interaction you arecurrently generating:

- `tools`
- `system_instruction`
- `generation_config` (including `thinking_level`, `temperature`, etc.)

This means you must re-specify these parameters in each new interaction if youwant them to apply. This server-side state management is optional; you can alsooperate in stateless mode by sending the full conversation history in eachrequest.

### Data storage and retention   link

By default, the API stores all Interaction objects (`store=true`) in order tosimplify use of server-side state management features (with`previous_interaction_id`), background execution (using `background=true`) andobservability purposes.

- **Paid Tier**: The system retains interactions for **55 days**.
- **Free Tier**: The system retains interactions for **1 day**.

If you don't want this, you can set `store=false` in your request. This controlis separate from state management; you can opt out of storage for anyinteraction. However, note that `store=false` is incompatible with [backgroundexecution](https://aistudio.google.com/docs/background-execution) and prevents using`previous_interaction_id` for subsequent turns.

For Paid Tier projects, you can configure the retention window in [AIStudio](https://aistudio.google.com/logs) to automatically mark logs fordeletion from project storage after 7, 14, 28, or 55 days. A shorter retentionmay affect retrieval of past conversations.

You can delete stored interactions at any time using the [`delete`](https://ai.google.dev/api/interactions-api#deleteInteraction) method programmatically, whichrequires the interaction ID. You can also view and manage stored interactionslogs, including deletion from project storage, in [AIStudio](https://aistudio.google.com/logs).

After the retention period expires, your data will be deleted automatically.

Interactions objects are processed according to the [terms](https://aistudio.google.com/docs/terms).

### View interactions in AI Studio   link

The API stores Interactions API requests executed with `store=true` for projectson the Paid Tier. You can view them directly from the [Logs page in Google AIStudio](https://aistudio.google.com/logs). See the [Logsguide](https://aistudio.google.com/docs/logs-datasets) for more.

## Best practices   link

- **Cache hit rate**: Implicit caching is supported in both stateful andstateless modes (see [Quickstart](https://aistudio.google.com/docs/get-started#4-multi-turn-conversations)). Using`previous_interaction_id` (stateful) to continue conversations allows thesystem to more easily utilize implicit caching for the conversation history,which improves performance and reduces costs.
- **Mixing interactions**: You have the flexibility to mix and match Agent andModel interactions within a conversation. For example, you can use aspecialized agent, like the Deep Research agent, for initial datacollection, and then use a standard Gemini model for follow-up tasks such assummarizing or reformatting, linking these steps with the`previous_interaction_id`.

## Supported models & agents   link

| Model Name | Type | Model ID |
| --- | --- | --- |
| Gemini 4 Argon | Model | `gemini-4-argon` |
| Gemini 3.8 Flash | Model | `gemini-3.8-flash` |
| Gemini 3.6 Flash | Model | `gemini-3.6-flash` |
| Gemini 3.1 Pro Preview | Model | `gemini-3.1-pro-preview` |
| Gemini 3.5 Flash-Lite | Model | `gemini-3.5-flash-lite` |
| Gemini 3.1 Flash-Lite | Model | `gemini-3.1-flash-lite` |
| Gemini 3 Flash Preview | Model | `gemini-3-flash-preview` |
| Gemini 2.5 Pro | Model | `gemini-2.5-pro` |
| Gemini 2.5 Flash | Model | `gemini-2.5-flash` |
| Gemini 2.5 Flash-lite | Model | `gemini-2.5-flash-lite` |
| Gemini 3 Pro Image | Model | `gemini-3-pro-image` |
| Gemini 3.1 Flash Image | Model | `gemini-3.1-flash-image` |
| Gemini 3.1 Flash TTS Preview | Model | `gemini-3.1-flash-tts-preview` |
| Gemma 4 31B IT | Model | `gemma-4-31b-it` |
| Gemma 4 26B MoE IT | Model | `gemma-4-26b-a4b-it` |
| Lyria 3.5 | Model | `lyria-3.5` |
| Lyria 3 Clip Preview | Model | `lyria-3-clip-preview` |
| Lyria 3 Pro Preview | Model | `lyria-3-pro-preview` |
| Deep Research Preview | Agent | `deep-research-preview-04-2026` |
| Deep Research Preview | Agent | `deep-research-max-preview-04-2026` |
| Antigravity Preview | Agent | `antigravity-preview-09-2026` |

## SDKs   link

You can use latest version of the Google GenAI SDKs in order to accessInteractions API.

- On Python, this is `google-genai` package from `2.3.0` version onwards.
- On JavaScript, this is `@google/genai` package from `2.3.0` version onwards.
- On Go, this is `google.golang.org/genai` package.
- On Java, this is `com.google.genai:google-genai` package.

You can learn more about how to install the SDKs on [Libraries](https://aistudio.google.com/docs/libraries) page.

## Limitations   link

- **Remote MCP**: Gemini 3 does not support remote MCP, this is coming soon.
- **Multi-turn model compatibility**: When mixing different models in aconversation (either stateful or stateless), subsequent models must supportthe output modalities of the previous models as input. For example, if yougenerate an image using `gemini-3.1-flash-image`, you cannot continue thatconversation with a model that doesn't accept image inputs (such as atext-only model or a music-generation model like Lyria).

The following features are supported by the [`generateContent`](https://aistudio.google.com/docs/text-generation?generate-content=true) API but are **notyet available** in the Interactions API:

- **[Batch API](https://aistudio.google.com/docs/batch-api)**
- **[Automatic function calling(Python)](https://aistudio.google.com/docs/function-calling?example=meeting&generate-content=true#automatic_function_calling_python_only)**
  - **[Explicit caching](https://aistudio.google.com/docs/caching)**: Note that server-side implicitcaching is available in the Interactions API via`previous_interaction_id`.

## Feedback   link

Your feedback is critical to the development of the Interactions API. Share yourthoughts, report bugs, or request features on our [Google AI Developer CommunityForum](https://discuss.ai.google.dev/c/gemini-api/4).

## What's next   link

- Try the [Interactions API quickstartnotebook](https://colab.sandbox.google.com/github/google-gemini/cookbook/blob/main/quickstarts/Get_started_interactions_api.ipynb).
  - Learn more about the [Gemini Deep Research agent](https://aistudio.google.com/docs/deep-research).

On this page  expand\_less

- [Why use the Interactions API?](https://aistudio.google.com/docs/interactions-overview#why-interactions)

- [Get started](https://aistudio.google.com/docs/interactions-overview#get-started) chevron\_right

- [How the Interactions API works](https://aistudio.google.com/docs/interactions-overview#how-it-works) chevron\_right

- [Best practices](https://aistudio.google.com/docs/interactions-overview#best-practices)

- [Supported models & agents](https://aistudio.google.com/docs/interactions-overview#supported-models-agents)

- [SDKs](https://aistudio.google.com/docs/interactions-overview#sdk)

- [Limitations](https://aistudio.google.com/docs/interactions-overview#limitations)

- [Feedback](https://aistudio.google.com/docs/interactions-overview#feedback)

- [What's next](https://aistudio.google.com/docs/interactions-overview#whats-next)


Press / to filter

Enable applet notifications

Disable applet notifications

Enable autocomplete suggestions while typing

Disable autocomplete suggestions

Submit: Ctrl + Enter
Newline: Enter

Submit: Enter
Newline: Shift + Enter

Status

Cookbook

Copy page as markdown

Copy to clipboard
