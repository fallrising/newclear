# T-1293 — One Pi / Antigravity tool round-trip

[#1293](https://github.com/fallrising/newclear/issues/1293), parent #700. Separate from #1289 and based locally on unmerged text PR #1292 head `00fd9f273a69679eeff776f4932ab1425464b78b`. Do not merge before the text baseline. Reuse its pinned Pi 1.7.0 / Node 24.14.0 and namespace/closed transport; no real provider credential or request.

- TOOL-1: One `read` declaration, one synthetic call with one local file argument, one successful Pi read, and one corresponding Antigravity function result with the same ID, name and fixture output.
- TOOL-2: Exactly two selected inference dispatches in order, with one finalized attempt each on the same connection/model. Pi assembles expected final text and stops; no retries, fallback, other tool, account or inferred zero usage.
- TOOL-3: RED first on the text candidate. Preserve text, isolation and settlement regressions; use a separate reviewed PR and required final-head CI. No second account, live validation, deployment, release, parallel calls or arbitrary tool scope.

## Initial local checkpoint

No runtime changes. Built the native test executable from fixture tree `e349efad06ea1dcacb380c306f96acde97063570` using Rust 1.99.0, `cargo test --locked --offline --bin thinrouter --no-run --message-format=json`, with a separate `CARGO_TARGET_DIR`. Native executable SHA256 `2b5e4eb6d6a082d6ed4678279290957938423a0638673b7c3c202e9b6ce60ef3`. Run the [pinned launcher](../ANTIGRAVITY-OFFLINE.md#real-pi-cli-synthetic-antigravity-text-1289) with `--scenario text` as control or `--scenario read` for this case.

- Text control passed both semantic terminals against the same executable.
- [Read round-trip RED](evidence/T-1293-red.json): Pi started in the restricted namespace and reached the gateway. The text-only admission returned HTTP 400 before dispatch: zero discovery/inference calls, zero tools executed, zero accounting rows; all three fake steps remained unconsumed. This is the expected baseline, not an Antigravity error or a tool failure. Root index/diff checks passed.

The text-only dependency subsequently passed the required Claude Code logic review and final-head CI. [PR #1292](https://github.com/fallrising/newclear/pull/1292) was normally merged as `01a33ac4c53df874921d8f852c58dfd9729d1702`; remote readback confirmed the reviewed component contents. No component change on main since that head.

## Local GREEN

The direct Chat adapter maps one declaration to `functionDeclarations`, holds the native function call until a valid STOP, and emits a Chat tool call with the original explicit ID. The continuation must replay the adjacent assistant call and matching text tool result. The adapter converts both to `functionCall`/`functionResponse` before any dispatch, and disables further function calls on the continuation. Unfinished streams do not release executable tool events; mismatched IDs, unsupported signatures, multiple calls and other unsupported shapes fail closed. Matching is within the client-supplied transcript, not a claim that thinrouter authenticates a prior call from server-side conversation state.

[GREEN](evidence/T-1293-green.json): on the real Pi CLI, one successful `read`, ID `fixture-read-call`, expected local output validated at the fake Antigravity server, final `fixture read verified`/`stop`. Exactly two inference dispatches and one discovery, both finalized selected attempts succeeded with missing usage/null cost, no retry/fallback. Both original Pi text cases and the original Antigravity HTTP/isolation and settlement launchers passed with the same artifact. Current fixture tree `3c28a3644c1d2e70890701908cb596b053d0a741`; Rust 1.99.0 native test SHA256 `7ade08b3307f37754f24e3bb1374932200071c62e8212163826114a66b81b791`. Commands are in the [offline runbook](../ANTIGRAVITY-OFFLINE.md); the original preserved report is sanitized by removing loopback ports.

A first Python-suite invocation on the new isolated target ran before the normal binary was built and failed on a fixture prerequisite. The corrective invocation builds `thinrouter` before running Python tests. No functional test was weakened. Final component checks, independent Claude Code logic review and final-head CI are tracked separately in the product PR. No real upstream or account, signed call support, parallel tools, SDK/version expansion or billing claim.
