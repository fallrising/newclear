# Monorepo CI

## Context

The imported component workflows remain under component directories, which GitHub does not discover in this monorepo. Root workflows must provide continuous CI without inheriting their former release, image, or deployment behavior. The tree already includes `prism-ci.yml` for `platform/prism` in addition to the original Goku, Phark, CloudForm, AweShore, Streaming Converter, and Ojbquay workflows; Kith is added as `.github/workflows/kith.yml`.

## Goal

Provide root-level, path-scoped CI workflows for selected executable components, including imported private-to-public snapshots whose nested workflows are no longer active. Named members of this set include Goku, Phark, CloudForm, AweShore, Streaming Converter, Ojbquay, Prism, Ice Maker, Local OCR Services, CMS Scaffold, Dim Gate, Kith, cc-quota, Edge Ops, and mkfk.

## Non-goals

Deploying, publishing images or releases, changing component source or dependencies, activating nested workflows, managing secrets, or running Ojbquay's full Compose end-to-end journey.

## Acceptance Criteria

Scenario: A pull request changes Goku web code
  Given a pull request touching `products/goku/web/**`
  When GitHub evaluates root workflows
  Then only the Goku workflow is eligible from this set
  And it runs all three Go module tests plus the web clean install, lint, and build

Scenario: A maintainer runs a workflow manually
  Given any selected root workflow
  When it is dispatched manually
  Then its component-native CI checks run without deployment or publish credentials

Scenario: Ojbquay source changes
  Given a change under `systems/ojbquay/**`
  When its root workflow runs
  Then Java 25 Gradle build, pinned-pnpm console test/build, and deployment-model validation run
  And no full Compose end-to-end command runs

Scenario: Prism source changes
  Given a change under `platform/prism/**`
  When GitHub evaluates root workflows
  Then `.github/workflows/prism-ci.yml` is eligible
  And it runs golangci-lint, dependency-direction checks, and `make lint test` with `contents: read` and no secrets or deploy

Scenario: Kith source changes
  Given a change under `products/kith/**` or `.github/workflows/kith.yml`
  When GitHub evaluates root workflows
  Then `.github/workflows/kith.yml` is eligible
  And it runs Node 24.18.0 `npm ci`, `npm run lint`, and `npm test` in `products/kith`, plus `npm ci` and `npm run build` in `products/kith/web`, with `contents: read` and no secrets or deploy

Scenario: mkfk source changes
  Given a change under `systems/mkfk/**` or `.github/workflows/mkfk-ci.yml`
  When GitHub evaluates root workflows
  Then `.github/workflows/mkfk-ci.yml` is eligible
  And it runs the Go gates, the short seeded chaos profile, and the Compose demo with its teardown, with `contents: read` and no secrets, image publish, or deploy

Scenario: Edge Ops source changes
  Given a change under `platform/edge-ops/**` or `.github/workflows/edge-ops-ci.yml`
  When its root workflow runs
  Then backend TS contracts, the mock-Agent demo chain, local workerd/D1 smoke, Go agent contracts, and React build/Playwright acceptance run
  And the checks use synthetic local resources without Cloudflare credentials, remote resource creation, or deploy

## Constraints

- Workflows are in `.github/workflows/`, use `contents: read`, explicit job timeouts, cancellation concurrency, and root-relative path filters including their own files.
- External actions are pinned to verified immutable SHAs; checkout disables persisted credentials. Node is pinned to 24.18.0 and both pnpm workflows activate pnpm 11.18.0 before frozen installs.
- The only Docker use is validation in CI where the native repository command requires it; no release/deploy/publish job or secret is introduced.
- Existing nested workflows remain dormant documentation of their source repositories.

## Design

Each component receives one independent workflow with `pull_request`, `push` to `main`, and `workflow_dispatch` triggers. Paths include the component subtree and that workflow file, so CI changes validate themselves. Jobs use checkout plus the relevant setup action and cache dependency files local to the component. Native gates are:

| Workflow | File | Paths | Gates |
| --- | --- | --- | --- |
| Goku | `goku-ci.yml` | `products/goku/**`, `.github/workflows/goku-ci.yml` | Three `go test ./...` modules; web `npm ci`, lint, build |
| Phark | `phark-ci.yml` | `products/phark/**`, `.github/workflows/phark-ci.yml` | Backend `mvn test`; frontend `npm ci`, lint, build |
| CloudForm | `cloudform-ci.yml` | `apps/cloudform/**`, `.github/workflows/cloudform-ci.yml` | Backend `./gradlew test`; pinned-pnpm frontend lint/build |
| AweShore | `aweshore-ci.yml` | `labs/aweshore/**`, `.github/workflows/aweshore-ci.yml` | UI `npm ci`, format check, lint, type check, build |
| Streaming Converter | `streaming-converter-ci.yml` | `tools/streaming-converter/**`, `.github/workflows/streaming-converter-ci.yml` | `bash -n` for every checked-in shell script |
| Ojbquay | `ojbquay-ci.yml` | `systems/ojbquay/**`, `.github/workflows/ojbquay-ci.yml` | Java 25 `./gradlew build`; pinned-pnpm console test/build; `make validate-deploy` |
| Prism | `prism-ci.yml` | `platform/prism/**`, `.github/workflows/prism-ci.yml` | golangci-lint; dependency-direction check; `make lint test` |
| Ice Maker | `ice-maker-ci.yml` | `platform/ice-maker/**`, `.github/workflows/ice-maker-ci.yml` | Python 3.11 repository-native `make check` with full Git history available |
| Local OCR Services | `local-ocr-services-ci.yml` | `platform/local-ocr-services/**`, `.github/workflows/local-ocr-services-ci.yml` | Repository-native `make check` (syntax, contract-test image, Compose rendering) |
| CMS Scaffold | `cms-scaffold-ci.yml` | `apps/cms-scaffold/**`, `.github/workflows/cms-scaffold-ci.yml` | Java 25 `./gradlew test`; Node 24 `npm ci`, test, lint, typecheck, and build |
| Dim Gate | `dim-gate-ci.yml` | `platform/dim-gate/**`, `.github/workflows/dim-gate-ci.yml` | Component-native lint/test with `contents: read` |
| Kith | `kith.yml` | `products/kith/**`, `.github/workflows/kith.yml` | Node 24.18.0 `npm ci`, `npm run lint`, `npm test` in `products/kith`; `npm ci`, `npm run build` in `products/kith/web`, then immutable synthetic article bundle from exact checkout commit; Node/Git crash-recovery tests in `npm test`; `contents: read`; no private content, secrets or deploy |
| Edge Ops | `edge-ops-ci.yml` | `platform/edge-ops/**`, `.github/workflows/edge-ops-ci.yml` | Node 24.18.0 backend `npm ci`, `npm run typecheck`, `npm test`; root demo-chain `npm run check`; backend `npm run test:workerd` for local workerd/D1 HTTP smoke; Go 1.24.7 agent `gofmt` check, `go vet`, `go test -count=1 ./...`; web `npm ci`, React `npm run build`, Chromium installation and Playwright `npm run test:e2e`, with browser evidence retained; synthetic local resources, no Cloudflare credentials or deploy |
| cc-quota | `cc-quota-ci.yml` | `tools/cc-quota/**`, `.github/workflows/cc-quota-ci.yml` | Python 3 stdlib `unittest` offline suite (no network or credentials); `bash -n install.sh` |
| mkfk | `mkfk-ci.yml` | `systems/mkfk/**`, `.github/workflows/mkfk-ci.yml` | Go from `go.mod`: `make fmt-check vet test test-race test-model test-integration`; `make test-chaos CHAOS_PROFILE=short` with its output uploaded as an artifact; `make demo` (three-broker Compose on a locally built `FROM scratch` image, no registry pull, loopback-only ports) followed by `make demo-down DELETE_DATA=1` |
| Spring Pool | `spring-pool-ci.yml` | `platform/spring-pool/**`, `.github/workflows/spring-pool-ci.yml` | Pinned Node/Rust; native validation/export tests, type/format/build, compiled Wasm + local workerd/D1 integration, desktop/mobile browser journeys and responsive PNG/browser-health evidence; synthetic fixtures only, no Cloudflare token or deploy |

All listed workflows use `permissions.contents: read`. None introduce deploy, publish, or secret-backed jobs.

OpenViking context lab adds `.github/workflows/openviking-context-ci.yml`, scoped to
`labs/openviking-context/**` and its own workflow. Its native gate is
`make -C labs/openviking-context check`: stdlib offline contracts and a synthetic demo.
It does not install OpenViking, call models, or validate live-server behavior.

## Shared workflow static validation

`python3 .github/scripts/check_workflows.py` is the local and CI entrypoint.
It checks only enabled root `.github/workflows/*.yml` and `*.yaml` files;
component-local imported workflows remain dormant. Explicit file arguments can
check a regression fixture before a commit:

```sh
python3 .github/scripts/check_workflows.py --cache-dir /path/to/task/build/actionlint
python3 .github/scripts/check_workflows.py --cache-dir /path/to/task/build/actionlint .github/scripts/tests/fixtures/invalid-runner-job-env.yml
ACTIONLINT_ARCHIVE=/path/to/task/build/actionlint/actionlint_1.7.12_linux_amd64.tar.gz python3 -m unittest discover -s .github/scripts/tests -v
```

Use the shared build-workspace launcher where available: its `AGENT_BUILD_DIR`
supplies the cache location automatically. Otherwise give `--cache-dir` or
`ACTIONLINT_CACHE_DIR` explicitly, outside the checkout. No global install or
source-tree binary is created. The first check downloads an official release
archive; subsequent checks reuse that archive, verify its SHA256 every time and
extract a fresh private executable for the invocation. `--archive PATH` provides
an offline archive subject to the same digest check. Download/digest/platform
failures return 2; workflow diagnostics return 1, with file, line and column;
success returns 0. The checker never runs a workflow or changes its YAML.

[The pin manifest](../../.github/actionlint.json) records the exact
[official actionlint 1.7.12 release](https://github.com/rhysd/actionlint/releases/tag/v1.7.12),
download source and SHA256 values from its published checksum list for Linux and
macOS amd64/arm64. Version 1.7.7 was evaluated but rejects the valid
`macos-15-intel` matrix label in Flowshot; 1.7.12 accepts it without an exception.
Upgrades require reviewing the release/checksum source and rerunning fixtures
and all root workflows, rather than following a moving latest download.

The real negative fixture places `runner.temp` in job-level `env` and must fail.
Separate positive fixtures cover step-level runner context, writing through
`GITHUB_ENV`, and matrix/expression evaluation including the hosted Intel Mac
label. No workflow-specific ignores or custom runner exceptions are configured.
Actionlint validates expression availability and statically inferable matrix
types; generated runtime values are not executed or proven by this gate.
The optional ShellCheck/Pyflakes integrations are disabled explicitly with
`-shellcheck= -pyflakes=` to make the Actions validity check deterministic without
extra linters; YAML, context, expression, runner and action checks remain enabled
([upstream usage](https://github.com/rhysd/actionlint/blob/v1.7.12/docs/usage.md)).

`workflow-lint.yml` runs the entrypoint and real fixture suite only when root
workflows, the checker, its tests or actionlint configuration change (plus manual
dispatch). It uses a read-only checkout, contents-read permissions, cancellation
concurrency and a five-minute timeout. Existing component filters, product tests,
release behavior and workflow permissions/concurrency/timeouts are unchanged.

## Steps

1. Add this specification and make the root README identify root workflows as canonical.
2. Add selected root workflows with path filters, read-only permissions, cancellation, timeouts, setup, caching, and native gates.
3. Validate workflow syntax and static policy with pinned actionlint plus local representative native gates.

## Verification

- Shared `python3 .github/scripts/check_workflows.py` against enabled root workflows
- `ACTIONLINT_ARCHIVE=<verified-archive> python3 -m unittest discover -s .github/scripts/tests -v`
- Static assertions for triggers, path filters, permissions, concurrency, timeouts, and forbidden release/deploy/publish or credential use
- Representative native gates: shell syntax; clean web install/lint/build where dependencies are available; component build/test commands where runtime prerequisites are available
- `git diff --check`

## Memvid memory lab

`.github/workflows/memvid-lab-ci.yml` is scoped to `labs/memvid-lab/**` and itself.
It installs hash-pinned Python dependencies, runs actual SDK/CLI boundary regressions,
prepares fixed public model assets and a locked Rust 1.90.0 native Whisper helper,
then executes all eleven memory scenarios plus PDF, local text embeddings, native
CLIP and Whisper-to-memory under a process-local Linux seccomp network deny.
Whisper uses an explicit, reviewed patch to select its prepared model cache; the
patch does not alter inference. Downloads happen only during preparation. The job
has read-only permissions, a 20-minute timeout and no secret, deployment or publish
step. It retains only a compact JSON report for seven days.

## pg-jev router lab

`.github/workflows/pg-jev-router-ci.yml` is scoped to `labs/pg-jev-router/**` and itself.
It runs `make check` and `make integration`: PostgreSQL 16, PL/Python and pinned
pg-jev 0.2.1 against a deterministic loopback provider. The disposable container
runs with `--network none`; build-time public dependencies require network.
No secrets, paid model calls, host volumes, image publishing or deployment.

## open-compute runtime lab

`.github/workflows/open-compute-ci.yml` is scoped to `labs/open-compute/**` and
itself. It runs `make check` for the Python standard-library harness and
`make integration` on a fresh non-root Linux x64 runner. The integration gate
verifies the pinned original release, creates only a new owned scope, deploys a
trusted synthetic Worker, and checks D1 plus a durable Workflow through a normal
daemon restart. It does not accept existing scope data or use production
credentials, machine service installation, deployment, or release publishing.
Only a bounded sanitized report may be retained as a short-lived artifact.

## Mithril research local contracts

`.github/workflows/mithril-research-ci.yml` is scoped to
`labs/mithril-research/**` and itself. It runs `make check` with Python 3.11
standard-library fixture, private bundle and mock SSH contract tests, and
`make demo` through the real CLI with synthetic data
in a new private runner-temporary directory. Permissions
are `contents: read`, checkout does not persist credentials, and the job has a
five-minute timeout. It does not build upstream, run Redis/Mithril, connect SSH,
use credentials, change VPS state, publish an image or perform deployment.

## Guacamole lab

`.github/workflows/guacamole-lab-ci.yml` scopes to `labs/guacamole-lab/**` and
itself. On Node 24.18.0 and hosted Linux Docker Compose, `make check` verifies
offline state/configuration contracts. `make integration` creates a fresh owned
project, initializes the official Guacamole/PostgreSQL schema with random local
credentials, exercises real SSH and VNC WebSocket tunnels against synthetic
targets, checks denied access and SSH host identity, then checks persistence
through normal down/up. Its finally block removes only that integration project.
Public image/package preparation requires network; fixture runtime uses an
internal container network with only the web endpoint bound to loopback.
The job has contents-read permissions, no persisted checkout credentials and a
15-minute timeout. It prints only sanitized results; generated credentials,
tokens, Compose configuration and state are not uploaded. This gate does not
prove browser/mobile interaction, real private-VM access, RDP or deployment.

## Tiny Tactics

The path-scoped `tiny-tactics-ci.yml` checks the TypeScript build and deterministic battle rules on Node 24, then runs the five-round desktop journey in Chrome against a loopback Python server. The job retains screenshots and the playthrough receipt, including restart and missing-asset cases.

## Alma lab

`.github/workflows/alma-lab-ci.yml` is scoped to `labs/alma-lab/**` and itself.
It runs dependency-free Node24 `make check` and `make run` against three exact
MIT-licensed upstream modules on synthetic inputs. It verifies source hashes,
CLI parsing, subagent step/report behavior and in-memory thread reconciliation;
no upstream install, server, model, native dependency, secret, deploy or release.

## Middleware Observatory

Middleware Observatory adds `.github/workflows/middleware-observatory-ci.yml`,
scoped to `labs/middleware-observatory/**` and itself. Node 24.18.0 runs locked
`npm ci --ignore-scripts`, model/engine tests, adapter contract checks and a static
build, then six Chromium scenario journeys via Playwright Core 1.62.1. Desktop,
mobile, keyboard, replay and browser-health evidence is retained for seven days.
The ten-minute job has read-only permissions and no middleware daemon, secrets,
deployment or publishing. Dependency/browser preparation downloads publicly;
the UI test rejects non-loopback requests.

## DeepSeek Harness lab

`.github/workflows/deepseek-harness-lab-ci.yml` scopes to `labs/deepseek-harness-lab/**`
and itself. It runs dependency-free `make check` and `make run` on Node24.22.3,
matching the fixed upstream engine. Three unmodified MIT modules exercise synthetic
work accounting, bounded UTF8 output and atomic writes in fresh temporary directories.
No full harness/plugin runtime, model, native build, secret, deploy or release.

## OpenShell lab

`.github/workflows/openshell-lab-ci.yml` scopes to `labs/openshell-lab/**` and itself.
Python3.12 on Linuxx86_64 first prepares the checksum-pinned official OpenShell
CLI, then runs `make check` and `make run` on authored synthetic policies.
Only preparation downloads; runtime invokes offline `policy lint`, with no gateway,
sandbox, Docker, provider credential, model, deploy or release.

## CyDrive lab

`.github/workflows/cydrive-lab-ci.yml` scopes to `labs/cydrive-lab/**` and itself.
Python3.12 prepares a fixed MIT upstream commit and version-locked dependencies,
then runs source guards, the eleven original tests and nine real local protocol /
synthetic transport probes. Runtime outbound uses a Python audit loopback guard;
this is not OS isolation. Six passing probes reproduce known defects. No Telegram
credentials, cloud writes, mounts, registry edits, deployment or release.

## Portless lab

`.github/workflows/portless-lab-ci.yml` is scoped to `labs/portless-lab/**` and itself.
Node24.18.0 installs the exact npm dependency with `npm ci --ignore-scripts`, then
runs `npm run check` and `npm test` against the real Portless CLI, loopback HTTP
and temporary Git linked worktrees. Each run owns a fresh private state directory
and foreground proxy; hosts sync, TLS trust changes, LAN, tunnels, global installs
and deployment are outside this lab. Dependency preparation uses the registry;
runtime checks use synthetic local servers, not a mock proxy.

## Gemini DemoLab skills

`.github/workflows/gemini-demolab-ci.yml` scopes to `labs/gemini-demolab/**`
and itself. Node24.18.0 and runner Python3 run `make check`: exact upstream
file/hash/mode checks, skill and plugin contracts, Python/Node syntax checks
and negative snapshot cases. There is no npm install, provider key, image
generation, agent activation, browser launch, deployment or release step.
The workflow has read-only permissions and a five-minute timeout.

## Jev Chat workflow lab

`.github/workflows/jev-chat-jarvis-lab-ci.yml` scopes to
`labs/jev-chat-jarvis-lab/**` and itself. It runs Python standard-library source
integrity and workflow contract tests, then the synthetic offline demo. The fixed
MIT upstream context module is exercised directly. No model weights or packages
are downloaded by the lab checks, and no external provider, credential, real chat,
desktop interaction, deployment or release is used. Optional local decider inference
has a separate manual entrypoint; passing this CI does not certify its model quality,
latency or macOS integration.

## NOCA lab

`.github/workflows/noca-lab-ci.yml` scopes to `labs/noca-lab/**` and itself.
Python3.12 and uv0.13.9 prepare a fixed NVIDIA NOCA commit with its locked
dependencies, then run `make check` and `make run` against the actual Lite CLI
and a synthetic loopback HTTPS controller. Preparation downloads public sources;
runtime exercises sessions, routing, TLS and audit behavior without a model,
provider credential, real desktop controller, Codex binary, OpenShell, Docker,
deployment or release. The job uses read-only permissions and a ten-minute timeout.

## Learning dashboard design lab

`.github/workflows/learning-dashboard-design-ci.yml` scopes to
`labs/learning-dashboard-design/**` and itself. Node24.18.0 runs dependency-free
`npm run build`, `npm run check` and `npm run export`: shared synthetic data,
card/render contracts, HTTP and optional fixed-expiry behavior, and portable
HTML packaging. Browser/layout evidence is recorded separately in the lab;
these Node checks do not prove visual hierarchy or full accessibility.
The five-minute job has read-only permissions and no secrets, deployment,
release or package installation step.

## Codex Linux Worker lab

`.github/workflows/codex-linux-worker-lab-ci.yml` scopes to `labs/codex-linux-worker-lab/**` and itself. Runs Python 3.12 standard-library unit tests and two local fixture integration gates: pinned npm Playwright MCP with runner Chrome headless via stdio, and fixture-only MCP with Xvfb/xdotool/Tk/PNG. Node 24.18.0 and locked npm dependencies; hosted runner system GUI dependency installation only. Synthetic loopback page/private display, no account login, SSH, production daemon, credentials, model, deployment, or release. Real Codex/mobile composition remains pending.
