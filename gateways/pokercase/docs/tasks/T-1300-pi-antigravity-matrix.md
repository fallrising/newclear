# T-1300 — Pi Antigravity account/model and ledger matrix

[#1300](https://github.com/fallrising/newclear/issues/1300), parent #700. Baseline `1919839989c28f2c1790f82c51222d916312fd80` (tool PR #1298 merged). Pi 1.7.0, Node 24.14.0; reuse closed synthetic transport and namespace runner. No runtime change unless a regression is reproduced. No subscription quota, real account or credentials.

- MATRIX-1: Real Pi selects A/model-one, A/model-two, B/model-two. Distinct synthetic account credentials and project metadata, explicit model IDs that differ from defaults; exact text and semantic stop for each.
- MATRIX-2: Exactly three inference dispatches and matched finalized rows (one per case), no discovery/refresh/retry/fallback. Original distinct raw counters and attribution must agree across SQLite, admin JSON and CSV. No invented usage or price.
- MATRIX-3: Preserve text, tool, isolation and settlement regressions; root and component CI, requested cross-model independent review before delivery. No provider or client qualification beyond the pinned offline fixture.

## Local acceptance

[Sanitized matrix report](evidence/T-1300-matrix.json) from the unchanged product runtime, with the new fixture. Three exact Pi `stop` terminals, one successful dispatch per target, account-specific test token and project validated before each response, and three distinct finalized selected connection/model rows. Raw input/output pairs `(11,2)`, `(23,3)`, `(37,5)` were not combined; SQLite, admin JSON and CSV agree; costs are null. There was no discovery, refresh, retry or fallback. No RED on this runtime, no product runtime change.

Rust 1.99.0, `cargo test --locked --offline --bin thinrouter --no-run --message-format=json`, fresh target dir, `CARGO_PROFILE_DEV_DEBUG=0 CARGO_PROFILE_TEST_DEBUG=0 CARGO_INCREMENTAL=0`; fixture tree `2bdc19f79f7bc527b56724991530cc29a25c0394`. Native test SHA256 `bb51a7e74fba7b6f79487900a73d1be579a9f2d43024c166611ab7dd96263f0a`. Run `python3 scripts/antigravity_pi_check.py --scenario matrix` with the [runbook](../ANTIGRAVITY-OFFLINE.md) arguments, then `--scenario text`, `--scenario read`, and the existing isolation/settlement checks against the same pinned binary. Component regressions, final-head CI and independent review are recorded separately in the PR.

## Team routing and acceptance boundary

Selected profile: `fallrising/kernel` at `5be3bff146e455506bef9ca2ae10ab840aaa1504`, `agents/cli-workers/skills/cli-team/SKILL.md` and `agents/cli-workers/skills/cli-team/references/owner-routing-prompt.md`. Lead (`gpt-6.2-sol`) owns implementation/integration. Cross-model reviewer gets the final diff and evidence only, with no tools and no credentials or runtime acceptances; do not reuse the preceding PR verdict. #700 real-client and real-provider acceptance is not covered.
