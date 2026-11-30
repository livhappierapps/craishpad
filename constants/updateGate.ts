/**
 * Update-approval gate configuration.
 *
 * Every change to what shapes the AI (persona, memories, conversation vault,
 * model/provider settings, credentials, continuity context, system-prompt
 * template) always goes through the gate. That part is not configurable.
 *
 * Ordinary chat messages (adding or deleting a message in the thread) are the
 * one open question. Set this to `true` to require approval for those too.
 * Default: not gated.
 */
export const GATE_CHAT_MESSAGES = false;
