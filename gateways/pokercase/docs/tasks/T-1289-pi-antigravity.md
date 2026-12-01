# T-1289 — Pi CLI × Antigravity text stream

Source: fallrising/newclear #1289 (parent #700), baseline `30372280b644b307e0060a981606f8b11a890d4c`; see `docs/ANTIGRAVITY-OFFLINE.md`, T-0434 isolation and T-0432 Antigravity settlement at that revision. Isolation precedent: fallrising/gatling `8dadf62659a8696510b19daa6fd305a4551d8a9a`, `runs/task-scheduler-lab/pi_inference.py`. Do not import the scheduler or put Magpie in the path.

- PI-1: Pinned Pi 1.7.0 / Node 24.14.0, clean private HOME, synthetic gateway key only, no tools or retries, one explicit `connection/model`, actual gateway app and a sealed fake Antigravity transport (inference, project discovery, refresh).
- PI-2: Pi emits distinct text deltas and assembles the exact expected text with explicit terminal success. The truncated fixture ends after partial text without a terminal and Pi must report a semantic error. Each case sends exactly one inference to the intended connection/model; no retry/fallback. Retain sanitized Pi, upstream and durable accounting observations; absent usage is not zero.
- PI-3: Capture baseline before runtime changes; if RED, correct only the responsible layer, rerun the same Pi cases and existing isolation/settlement. Run pinned component CI commands and root index checks; require the named Claude Code logic review for behavior changes plus final-head CI before merge.

No real account, provider traffic, quota, tool round-trip, second account, deploy/release, or expansion of the existing mainline acceptance. Test and evidence source/digest pins will be recorded below.
