# T-1293 — One Pi / Antigravity tool round-trip

[#1293](https://github.com/fallrising/newclear/issues/1293), parent #700. Separate from #1289 and based locally on unmerged text PR #1292 head `00fd9f273a69679eeff776f4932ab1425464b78b`. Do not merge before the text baseline. Reuse its pinned Pi 1.7.0 / Node 24.14.0 and namespace/closed transport; no real provider credential or request.

- TOOL-1: One `read` declaration, one synthetic call with one local file argument, one successful Pi read, and one corresponding Antigravity function result with the same ID, name and fixture output.
- TOOL-2: Exactly two selected inference dispatches in order, with one finalized attempt each on the same connection/model. Pi assembles expected final text and stops; no retries, fallback, other tool, account or inferred zero usage.
- TOOL-3: RED first on the text candidate. Preserve text, isolation and settlement regressions; use a separate reviewed PR and required final-head CI. No second account, live validation, deployment, release, parallel calls or arbitrary tool scope.

## Initial local checkpoint

No runtime changes. Built the native test executable from fixture tree `e349efad06ea1dcacb380c306f96acde97063570` using Rust 1.99.0, `cargo test --locked --offline --bin thinrouter --no-run --message-format=json`, with a separate `CARGO_TARGET_DIR`. Native executable SHA256 `2b5e4eb6d6a082d6ed4678279290957938423a0638673b7c3c202e9b6ce60ef3`. Run the [pinned launcher](../ANTIGRAVITY-OFFLINE.md#real-pi-cli-synthetic-antigravity-text-1289) with `--scenario text` as control or `--scenario read` for this case.

- Text control passed both semantic terminals against the same executable.
- [Read round-trip RED](evidence/T-1293-red.json): Pi started in the restricted namespace and reached the gateway. The text-only admission returned HTTP 400 before dispatch: zero discovery/inference calls, zero tools executed, zero accounting rows; all three fake steps remained unconsumed. This is the expected baseline, not an Antigravity error or a tool failure. Root index/diff checks passed.

Next: map a function declaration at admission, translate the native call into one Chat tool call and correlate the returned result when forming the continuation. The first fixture uses an explicit synthetic ID and no signature; it does not establish real-model behavior. Do not silently discard signed call metadata when moving beyond it; verify Pi's wire replay of correlation metadata before relying on it. The text-only dependency subsequently passed the required Claude Code logic review and final-head CI. [PR #1292](https://github.com/fallrising/newclear/pull/1292) was normally merged as `01a33ac4c53df874921d8f852c58dfd9729d1702`; remote readback confirmed the reviewed component contents.
