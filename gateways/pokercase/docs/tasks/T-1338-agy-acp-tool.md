# T-1338 — One Pi-owned tool through AGY ACP

[#1338](https://github.com/fallrising/newclear/issues/1338) follows [#1322](T-1322-agy-acp.md) and parent #700. Baseline `fallrising/newclear@f9f85be807320c2dfb448d4ebd8258257d12a258`. The current [AGY ACP route](../AGY-ACP.md) remains text-only. Scope: one synthetically predictable read, exactly one client execution in Pi, same explicit connection/model and same ACP prompt/session, matching tool result, then a real semantic terminal. No arbitrary/multiple/parallel tools, images, Cursor, account switching, quota policy, or HTTP fallback.

## Team and design decision

Owner-selected profile `fallrising/kernel@5be3bff146e455506bef9ca2ae10ab840aaa1504`, `agents/cli-workers/skills/cli-team/SKILL.md` and `agents/cli-workers/skills/cli-team/references/owner-routing-prompt.md`.

| Role | Verified call and boundary | Accepted contribution |
|---|---|---|
| Architecture | Claude Code 2.1.333 / `claude-opus-5-5`, exact effective model, one tool-free turn with `dontAsk`, terminal success (~22.2 s) | Require a demonstrably blocking MCP callback, not `session/update` telemetry. Bind the pending continuation to the caller, selected target, original history, ACP session and exact call; consume once; settle and reap on exit. |
| Product | local `agy` / `gemini-4-neon-high`, plan mode in a disposable filesystem sandbox, one successful turn (~23.2 s), no observed tool execution | A single harmless read remains Pi-owned; explicit unavailable/denied/timeout behavior; do not hide an HTTP fallback or make text-only behavior depend on the bridge. |

The lead owns integration. Consultations are not final-head reviews. Do not adopt unproven protocol features from their answers (including an ACP cancel method); do not introduce a new ledger outcome or subtract waiting time from an existing metric without a contract decision. The first proposal is one durable attempt for one actual ACP `session/prompt`; any eventual Pi tool continuation resolves the pending MCP request, not a second inference prompt. Unknown tokens/cost stay null.

## Protocol gate: observed permission prerequisite, callback not proved

Real standalone `agy acp` (AGY ACP 1.5.21, binary SHA256 `e8f95b916fc56ee3f79a00c246532cd38657735b1b7ae71a84a9933fbbc09813`) on the owner-authorized login and explicit `gemini-4-neon-medium`. A disposable launcher supplied one stdio MCP server in `session/new`, no ACP client capabilities, and one `read_fixture` schema accepting only `fixture.txt`. The server was inert apart from a private callback that would return a synthetic nonce; it never reads the requested path, opens no outbound network, and cannot write or execute user content. No MCP approval was granted; all permission requests were cancelled and other reverse RPC denied. No Pi, thinrouter, production tools or file contents were present.

Observed: model selection acknowledged; one `session/prompt`; one tool call notification and three tool updates; exactly one reverse `session/request_permission`; zero observed matching fixture callbacks; no nonce released or returned. ACP returned `end_turn`, which **does not make this a successful tool round trip**. This establishes the permission barrier under deny-all, not that the callback protocol is unsupported and not that the denied request was proven safe to approve. No retry or broad permission bypass.

## Remaining gates

- **TOOL-ACP-1 — Permit only an identified safe callback.** First test a selective permission responder on synthetic ACP frames. Bind it to the current session and the one configured MCP server/tool, exact arguments and a provider-offered one-time allow option; require all identities to be inspectable in actual frames. Unknown/fuzzy identity, other paths, duplicate requests, always-allow options and reverse filesystem/terminal calls stay denied. In a deliberate follow-up probe, keep the MCP reply withheld long enough to prove no terminal or read result appears before release. Require one callback and a nonce available only in that callback's reply. If the offered metadata cannot prove the target, stop and retain the text-only route.
- **TOOL-ACP-2 — Gateway/Pi synthetic bridge.** Only after gate 1 passes: prove a closed fake can suspend one ACP prompt, emit a Pi Chat tool call, accept the adjacent matching result under the same authenticated gateway-key identity and route/history, and wake precisely that callback. Use one-shot pending state and expiry; test disconnect before/after handoff, no result, replay, wrong key/target/history and cleanup. One upstream attempt must stay pending across the handoff and settle once. The CLI cannot be permitted to read on Pi's behalf.
- **TOOL-ACP-3 — Real Pi/AGY and release.** Run actual Pi against the fake, then one approved real Neon Medium scenario under the same bounds. Require one Pi read, one observed callback, matching result, terminal success and ledger consistency. Independent final-head review and CI before merge. The broader live acceptance #700 stays open.
