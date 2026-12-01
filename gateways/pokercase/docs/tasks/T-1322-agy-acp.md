# T-1322 — Local AGY ACP, explicit Pi text route

[#1322](https://github.com/fallrising/newclear/issues/1322), follows [#700](https://github.com/fallrising/newclear/issues/700). Source baseline `fallrising/newclear@7fc91468c514c71c929559cd6187b9ea3a67eea1`. Create a separately selected local CLI route; retain the existing Antigravity OAuth HTTP behavior. No automatic HTTP→CLI fallback, login, account switch, or new product quota policy. Scope: one explicit model and text-only Chat SSE. Tools, images, resume, pooled sessions and other client protocols are separate.

## Wire qualification — completed (does not traverse thinrouter)

AGY ACP server reported `1.5.21`; binary SHA256 `e8f95b916fc56ee3f79a00c246532cd38657735b1b7ae71a84a9933fbbc09813` (same executable as the previous standalone print success in #700). Owner authorized the existing AGY sign-in. `agy acp` ran in a disposable filesystem/workspace with empty environment, only its existing sign-in source mounted read-only, network available to the CLI, and no MCP servers or client capabilities. Raw session IDs and logs are not retained in the repository.

1. `initialize` with `protocolVersion:1`, `clientCapabilities:{}` returned version 1 and agent metadata. The server advertises image prompt input; no image was sent.
2. `session/new` with the disposable `cwd` and `mcpServers:[]` returned a session and advertised model IDs. The default was Neon High; do not accept it as Neon Medium.
3. `session/set_model` with that session and `modelId:"gemini-4-neon-medium"` succeeded. The `config_option_update` named model family `gemini-4-neon` and `thought_level:medium`.
4. One `session/prompt` with one text block, `Reply with exactly: NEON_OK`, streamed one `agent_message_chunk` containing `NEON_OK`; the matching RPC response reported `stopReason:end_turn` (~4.635 s). The probe saw `usage_update` notifications but did not qualify their token accounting semantics; no reverse RPC occurred. The process and workspace were removed. No gateway attempt or Pi result is implied.

## Gateway implementation and acceptance still pending

- **ACP-1, explicit route:** Probe only the selected executable and model, use stdin/stdout JSON-RPC, correlate response IDs and session IDs, and fail before `session/prompt` if launch/initialization or exact model choice fails. No silent default, HTTP/auth fallback, or API key switch. Keep private stdout/stderr, prompt contents and session IDs out of diagnostics.
- **ACP-2, offline fixture:** Fake `agy acp` must prove the complete handshake, text chunks and matching `end_turn` before Chat SSE `stop`; EOF, wrong ID, invalid frame, permission request and RPC error must not be presented as success. Test timeouts, downstream drop and owned child cleanup; deny tool/permission/reverse RPC in the text-only slice. Replay does not follow failure. Bound frame size and lifetime independently of any product quota.
- **ACP-3, terminal ledger and end-to-end:** Reserve one selected inference attempt before `session/prompt`, not for initialization or model selection. Settle once before final output; include selected connection/model and real success/error/cancel, keep HTTP headers null for CLI, and leave token/cost unknown until qualified. Real Pi 1.7.0 with the fake must pass before one real `Pi → thinrouter → agy acp` text smoke. Check exact head CI and independent review. #700 remains open even after this slice.

## Parallel Cursor evidence (owner handoff, not reproduced here)

The pinned Cursor Agent CLI `2026.11.22-e9042b2` print interface was reported to run its own `Read` and emit started/completed records, not pause for an API customer's tool result. `--resume` selects a conversation and takes text; the handoff does not establish an ID-correlated external tool input. The same version read a local PNG as an image through its own tool, but no public headless image URL/base64 parameter was identified. The probed hidden `--image` flag is not a stable product interface. A hidden Cursor ACP entry and MCP support were reported, but **actual selective MCP authorization, client-tool round-trip via a bridge and ACP image input were not tested**. Do not change the current Cursor text-only adapter or AC-04/17 based on this handoff. Qualify a pinned version and permissions in separate canaries before any Cursor integration.
