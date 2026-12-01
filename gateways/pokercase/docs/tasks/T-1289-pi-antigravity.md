# T-1289 — Pi CLI × Antigravity text stream

Source: fallrising/newclear #1289 (parent #700), baseline `30372280b644b307e0060a981606f8b11a890d4c`; see `docs/ANTIGRAVITY-OFFLINE.md`, T-0434 isolation and T-0432 Antigravity settlement at that revision. Isolation precedent: fallrising/gatling `8dadf62659a8696510b19daa6fd305a4551d8a9a`, `runs/task-scheduler-lab/pi_inference.py`. Do not import the scheduler or put Magpie in the path.

- PI-1: Pinned Pi 1.7.0 / Node 24.14.0, clean private HOME, synthetic gateway key only, no tools or retries, one explicit `connection/model`, actual gateway app and a sealed fake Antigravity transport (inference, project discovery, refresh).
- PI-2: Pi emits distinct text deltas and assembles the exact expected text with explicit terminal success. The truncated fixture ends after partial text without a terminal and Pi must report a semantic error. Each case sends exactly one inference to the intended connection/model; no retry/fallback. Retain sanitized Pi, upstream and durable accounting observations; absent usage is not zero.
- PI-3: Capture baseline before runtime changes; if RED, correct only the responsible layer, rerun the same Pi cases and existing isolation/settlement. Run pinned component CI commands and root index checks; require the named Claude Code logic review for behavior changes plus final-head CI before merge.

No real account, provider traffic, quota, tool round-trip, second account, deploy/release, or expansion of the existing mainline acceptance.

## RED / GREEN

| Source | Pi normal | Pi truncated | Durable attempts |
| --- | --- | --- | --- |
| [RED](evidence/T-1289-red.json): baseline runtime + only the fixture, tree `8386266f5798c08dcf9ef3bafa294eb6c647a341` | No text delta, `error` | No text delta, `error` | One per case, opaque/unknown |
| [GREEN](evidence/T-1289-green.json): code commit `63031e882129057d399648ddc42ea3f1e8a0b288`, tree `1049a50c58e10ff4f6c50920e80e72c04b6826af` | Two deltas; exact `thinrouter 串流 OK`; `stop` | Two deltas; EOF before STOP; `error` | `succeeded` / `failed` with `stream_incomplete`, respectively |

Both sides used the same Pi provider configuration and requests. The RED fake observed the correct `fixture-model`, valid synthetic auth and discovery, one inference and HTTP 200. The gateway dispatched `generateContent` and forwarded the Gemini-shaped bytes unconverted; neither request shaping nor Pi credential setup explained the missing text. GREEN dispatches `streamGenerateContent?alt=sse` and translates complete SSE frames into Chat chunks. EOF without terminal generates a fixed error, never a synthetic stop; in Pi JSON mode both processes exit 0, so the assistant `stopReason` is the acceptance signal. The truncation is semantic SSE EOF, not a TCP reset. No tool, interactive TUI, or real-provider compatibility is implied.

The new path applies only to Chat streaming with explicit Antigravity `connection/model` resolution. A named route still resolves before direct selection. Non-text requests are refused on this path; legacy routes, buffered requests and other protocols retain their behavior. The one selected inference is neither replayed on 401 nor followed through redirects. Synthetic transport validation confines both inference URLs, discovery and refresh. Both Pi cases observed one discovery, one inference and zero refresh/fallback. Usage was deliberately absent: all token/cost fields stayed null (`missing`), independent of terminal outcomes. For native text streams only, observed raw usage snapshots are retained without estimation; the first valid terminal closes the source, so later frames are not observed. No inferred zero or billed cost.

## Reproduction and pins

- From `gateways/pokercase`, build with Rust `1.99.0` using `cargo test --locked --offline --bin thinrouter --no-run --message-format=json`; preserve the reported executable and digest as in [the runbook](../ANTIGRAVITY-OFFLINE.md). Run `python3 scripts/antigravity_pi_check.py` with the pinned executable, Node, Pi package and tree as shown there. RED uses only the three fixture paths from the code commit (`src/agy_http_tests.rs`, `src/agy_pi_tests.rs`, `scripts/antigravity_pi_check.py`) applied to the initial base, no runtime patch. Use **different `CARGO_TARGET_DIR`s per checkout**. A shared-target candidate invocation reused the RED executable (identical hash); it was rejected and rebuilt in a separate target directory, not treated as candidate evidence.
- The JSON reports pin the binaries and Pi bundle entry. Node `24.14.0`, Pi `1.7.0`, `Cargo.lock` SHA256 `f78f6e833024f261d61b776a95be1230163de4fa600eb64a63955053640b7114`. Final native test SHA256 `80b3933011df6adbfc632082ed98a6ffe7b8d8abf8593d0234774d3da9f23e31`. Only the synthetic routing/terminal evidence is retained publicly; loopback ports were removed.
- With that same pinned test executable, `python3 scripts/antigravity_http_check.py` and `python3 scripts/antigravity_settlement_check.py` passed using the runbook arguments. Isolation check: 7 stages, 37 inference / 3 discovery / 7 refresh / 0 unexpected. Settlement: 7 stages, 45 inference / 2 discovery / 4 refresh / 0 unexpected; accounting reconciled and cleanup passed in both.
- Refetched main before publication: `5c7a319cac02d3d8bfd9960022de6b21082f69fb` (no pokercase or relevant CI workflow changes since the baseline).

## Delivery gate

Named reviewer: clean, network-isolated Claude Code `2.1.326` version/help preflight passed; `claude auth status` reported `loggedIn: false`, `authMethod: none`. No separately authorized reviewer credential was available to that isolated environment. The real host profile was not accessed, no review model was called and no alternate reviewer was substituted. Keep the PR unmerged until the required bounded Claude Code logic review and final-head CI pass.
