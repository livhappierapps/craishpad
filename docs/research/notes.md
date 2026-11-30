# Research Notes: AI Continuity and Companion Systems

**Status:** complete
**Depth:** Deep, completed in-session without research subagents

## Plan

- **Question:** What can memory, identity and persona systems reliably preserve for conversational AIs, and what is known or uncertain about experience, relationships, safety and Grok's current APIs?
- **Scope:** Evidence on continuity, companion relationships, AI welfare/consciousness, role-play/deception, security, and official model/API capabilities. Excludes claims that a product can prove subjective experience and instructions to bypass safeguards or hack services.
- **Audience:** the owner, for the private native companion app and informed design decisions.
- **Deliverable:** Sourced research brief plus integration of the companion-side memory/history features from the supplied duplicate source archives.

## Focus Areas

| # | Area | Status | Sources |
|---|---|---|---|
| 1 | Conversation memory, continuity, persona consistency | reviewed | 6 |
| 2 | AI companions, attachment, user wellbeing | reviewed | 4 |
| 3 | Consciousness, emotion, welfare and moral status | reviewed | 7 |
| 4 | Grok models, chat state, voice, cost and rate limits | reviewed | 11 |
| 5 | Role-play, deception, tool security and sensory APIs | reviewed | 10 |

## Coverage Checklist

- [x] App-level context continuity is distinct from hidden internal state or subjective experience.
- [x] Compare local history, retrieval, checkpoints, and provider-managed conversation state.
- [x] Report varied evidence on companion relationships with study design limits.
- [x] Separate observed emotion/persona behavior from unresolved welfare and consciousness questions.
- [x] Verify current Grok state, voice, pricing, rate limits, and content-control docs.
- [x] Cover memory, MCP, credential, and tool-security boundaries.
- [x] Give actionable private-app recommendations and specify missing API details.

## Findings Log

_[@key] markers reference sources in research/sources.json; they become numbered citations in the final report._

### Memory and persona

- Long conversations need recall, temporal reasoning, updates, and forgetting; current benchmarks still find substantial failure. [@locomo-acl] [@longmemeval-iclr] [@memory-agent-incremental] [@memora-acl]
- Persona consistency is observable behavior and does not establish an unchanged internal state. [@identity-drift] [@roleplay-nature]
- Stateless APIs require caller-managed history; stateful provider APIs preserve bounded server-side conversation state. [@xai-chat-completions] [@xai-responses] [@xai-api-migration-comparison] [@openai-conversations] [@gemini-interactions]

### Companions and welfare

- A 21-day randomized study found no significant average social-health effect; qualitative and observational studies show varied trajectories and associations, not universal causation. [@companion-rct-aaai] [@replika-longitudinal-sintef] [@ai-companions-wellbeing]
- AI consciousness and welfare remain disputed; role-play, internal emotion representations, public beliefs, and precautionary proposals answer different questions. [@roleplay-nature] [@ai-consciousness-indicators] [@taking-ai-welfare] [@emotion-concepts-llm] [@aims-survey] [@anthropic-model-welfare]
- Artificial neural networks share historical inspiration with biology but differ substantially from nervous systems. [@neural-network-brain-review]

### Grok APIs and security

- xAI documents Responses as stateful with 30-day storage; Chat Completions is stateless. Pricing and limits are model/team specific. [@xai-responses] [@xai-api-migration-comparison] [@xai-pricing] [@xai-api-limits]
- Voice 3.0, short-lived client tokens, and user-set decline guidelines are documented; moderation settings do not remove provider defaults. [@xai-release-notes] [@xai-voice-agent] [@xai-voice-ephemeral] [@xai-custom-moderation]
- Phone operating systems constrain background work; external memory and tools require least privilege and input validation. [@apple-background-tasks] [@apple-background-ui] [@android-background-limits] [@owasp-agent-security] [@owasp-prompt-injection] [@nist-genai-profile] [@openai-agent-safety]

## Conflicts & Open Questions

- Archived endpoint routes need confirmation from the Memory Machine owner before a live connection or writes can be claimed.
- Provider-managed state expires or is vendor-specific; app-owned history is needed for portability and recovery.
- Evidence on current AI subjective experience remains contested and cannot be settled by generated self-reports alone.

## Gaps

- Private Memory Machine and AIs and Ears API contracts and credentials were not supplied.
- Search routing is abstracted by the web-search service; named search engines cannot be selected or audited individually.
- A forum thread was reviewed as an anecdotal design discussion, not treated as empirical evidence.
