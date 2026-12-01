# Antigravity offline HTTP acceptance

This terminal-only check uses the existing gateway router with synthetic credentials,
temporary SQLite storage and a non-forwarding loopback fake server. It requires no
desktop, login, Docker, new dependency or real provider access. Scope and fixed
acceptance: [T-0434 / #702](tasks/T-0434-antigravity-isolation.md).

The normal binary has no Antigravity demo mode. Inference, project discovery
and Google refresh construct fixed official URLs; a base override alone does not
confine them. The native test executable contains an explicit per-instance transport
that maps only those operations (including the exact streamGenerateContent SSE URL)
to an already-bound loopback fixture.
Its mandatory proxy never resolves or forwards, rejects unknown destinations and
CONNECT, and does not follow redirects. Production OAuth allowlists and behavior stay
unchanged. Admin refresh/refresh-all, connection probes, host import and login are
outside this harness.

## Build and preserve the test executable

From `gateways/pokercase`, use Rust1.99.0 and Python3.11 or later. This fail-stop shell
block compiles without running tests, selects the reported test artifact, and verifies
its digest before and after copying to a separate file. This detects replacement
during the copy; the preserved file is then checked before every execution. Keep `agy-evidence` in a durable
working directory if the reports must survive temporary-file cleanup.

```sh
set -eu
mkdir -p agy-evidence
cargo +1.99.0 test --locked --bin thinrouter --no-run --message-format=json > agy-evidence/build.jsonl
python3 - <<'PY'
import hashlib, json, shutil
from pathlib import Path
root = Path('agy-evidence')
artifacts = [json.loads(line) for line in (root / 'build.jsonl').read_text().splitlines()]
paths = [a['executable'] for a in artifacts
         if a.get('reason') == 'compiler-artifact'
         and a.get('target', {}).get('name') == 'thinrouter'
         and a.get('profile', {}).get('test') and a.get('executable')]
assert len(paths) == 1, 'expected exactly one thinrouter test executable'
source, target = Path(paths[0]), root / 'thinrouter-tests'
digest = lambda p: hashlib.file_digest(p.open('rb'), 'sha256').hexdigest()
before = digest(source)
shutil.copy2(source, target)
assert digest(source) == digest(target) == before, 'build output changed during copy'
(root / 'test.sha256').write_text(before + '\n')
PY
python3 scripts/antigravity_http_check.py \
  --test-binary agy-evidence/thinrouter-tests \
  --expected-test-sha256 "$(cat agy-evidence/test.sha256)" \
  --output-dir agy-evidence/results
```

Rerun the final Python command with the same preserved executable and digest. Check
is the default and only mode. The launcher clears inherited credentials/proxy/provider
configuration, verifies the executable before each launch, requires every transport
proof test to pass, then runs the exact HTTP acceptance test. A mismatch, failure,
timeout or interruption returns nonzero; it never proceeds from failed isolation to
HTTP acceptance. It owns and terminates its child process group.

## Read the report

The printed `report.json` contains transport proof identities/results and seven HTTP
stages: unrelated-provider refusal, buffered conversion/usage, discovery/cache,
proactive and bounded401 refresh, errors/fallback, existing stream forwarding/cleanup,
and reopen/reuse. Each actual fixture request records its sequence, method, exact local
destination and synthetic auth/body validation. Counts reconcile to those records;
reports retain no token values or request content. Cleanup requires joined servers,
released listeners, zero active streams and removed temporary data.

The initial acceptance observed37 inference sends,3 discovery calls and7 refresh calls,
with0 unexpected destinations;37 client inference requests and169 local admin requests
are separate counts. There were36 legacy usage rows, including failure rows. These are
fixture observations, not development-model usage or billing. Buffered15case checks
compare actual SQLite, admin JSON and CSV counters/costs. Source fixtures retain the
original `usageMetadata` shapes; that initial isolation slice did not add raw provenance.

Stream tests prove opaque byte forwarding and cleanup, including client drop and the
existing post-output stall limit. They do not prove Gemini streaming protocol support,
terminal success or durable stream accounting in the original T-0434 slice. At that
snapshot, malformed successful JSON returned400 with no usage row. The AS continuation
below addresses accounting; the original report remains historical evidence. Reopen checks
preserve routes, keys and history without replay, then serve a new request.

T-0428's historical synthetic request reached the official endpoint and returned401.
No real credential/private database was read and no successful inference was observed,
but that event was not zero outbound. It is preserved and never repeated by this check.
Current proof is confinement of this reviewed application call tree, not a machine-wide
egress assertion. Real client/version/provider acceptance remains outstanding.

## Existing-HTTP settlement continuation

[AS-1–AS-5](tasks/T-0432-antigravity-settlement.md) reuse the same closed transport and
preserve the original entry. After building and preserving the current native test
executable with the block above, run:

```sh
python3 scripts/antigravity_settlement_check.py \
  --test-binary agy-evidence/thinrouter-tests \
  --expected-test-sha256 "$(cat agy-evidence/test.sha256)" \
  --output-dir agy-evidence/settlement-results
```

This checker runs all transport proofs before the exact settlement HTTP test and
rejects missing/duplicate attempts, unfinalized rows, inconsistent dispatch counts,
failed cleanup or unsupported opaque-stream success/usage claims. Its report includes
per-inference identities, original HTTP status, terminal outcome, raw-adapter source,
usage quality and local timing, alongside exact fake destinations/counts. The
launcher clears inherited credentials/provider/proxy configuration and verifies the
preserved binary before each execution. Retain both this script and
`antigravity_http_check.py` with the binary when preserving a runnable copy.

Buffered counts come from original `usageMetadata`, including wrapped/unwrapped
responses. A supported single text candidate with raw STOP or MAX_TOKENS supplies
succeeded or incomplete evidence; missing/unsupported/ambiguous terminals stay
unknown. Configured estimates require valid complete counters/rates and are not
provider bills. A malformed200 response now has a durable failed attempt while its
existing client400 behavior stays unchanged.

Legacy opaque stream forwarding deliberately does not parse bytes, including Chat-looking
finish/usage records. EOF finalizes unknown; known local error, cancellation or stall
records failed/cancelled/timeout. Counts, cost and semantic first-output remain null.
Pending attempts recover as interrupted under the existing exclusive serving owner,
once, without replay. The following check covers a separate native text path.

## Real Pi CLI, synthetic Antigravity text (#1289)

Use Pi **1.7.0** (`@earendil-works/pi-coding-agent`), Node **24.14.0** and
Linux Bubblewrap with working user/network namespaces. Install the fixed package
separately; never use a real Pi profile or upstream login. Preserve the Rust 1.99.0
native test executable using the build block above. From `gateways/pokercase`:

```sh
python3 scripts/antigravity_pi_check.py \
  --test-binary agy-evidence/thinrouter-tests \
  --expected-test-sha256 "$(cat agy-evidence/test.sha256)" \
  --node "$(command -v node)" \
  --pi-package /path/to/installed/@earendil-works/pi-coding-agent \
  --source-tree "$(git rev-parse 'HEAD^{tree}')" \
  --report agy-evidence/pi.json
```

Use the tree of the actual build (not HEAD if the build used uncommitted source).
The launcher is fail-closed: it mounts only the required runtime files, starts in a
new network namespace and ephemeral work directory, clears the environment, verifies
versions in that namespace, and requires both case reports. The actual gateway
router uses the existing closed test transport. It is not a second gateway, a
production `thinrouter serve`, or a test against an official provider.

The Pi case selects `pi-fixture/fixture-model` via `openai-completions` with a
synthetic gateway key. Tools and client retries are off. Compare JSON `message_end`
`stopReason`: `stop` for exact reconstructed text; `error` for EOF after text but
before the upstream finish. Pi 1.7.0 JSON mode can exit 0 in both cases. Each case
requires one discovery and exactly one selected inference, with no refresh/retry/
fallback and one matching finalized attempt. The absent token counts and costs
remain null. Run the original HTTP/settlement entries separately to exercise
synthetic refresh and legacy behavior. The regular Rust suite covers the HTTP text
adapter and 401 no-replay; the pinned Pi check is opt-in.

The #1289 text cases are scoped to Chat Completions streaming for an explicit
Antigravity `connection/model` selection (not a named route). Buffered inference,
other client protocols and legacy named/bare-model paths are unchanged. See [the
text acceptance record](tasks/T-1289-pi-antigravity.md).

## One synthetic Pi tool round-trip (#1293)

Use the same isolated command above with `--scenario read` and a separate report
file. Pi enables only the built-in `read` tool, and the fake calls it with the
name of a synthetic file placed in the disposable workspace before launch. The
check requires that Pi reads it once; the fake verifies the result, name and call
ID on the continuation. Exactly two finalized attempts belong to the same
selected connection/model, and the final Pi text and `stop` are checked.

The native Chat adapter supports one declared function and one completed,
correlated call/result per transcript. A tool call is withheld until a valid
upstream STOP; incomplete, signed, ID-less, multiple and unexpected calls are
not converted into executable tool events. The result must follow and match the
assistant call in the supplied transcript; the gateway does not execute tools or
authenticate past conversation contents. This fixture only exercises an unsigned
call with an explicit ID; it does not establish live provider compatibility, a
second account, arbitrary tooling or billing. See [the tool acceptance record](tasks/T-1293-pi-antigravity-tool.md).

## Explicit two-connection Pi matrix (#1300)

Run the same launcher with `--scenario matrix` and a separate report file. The
pinned Pi CLI sends one text turn each to `matrix-a/fixture-one`,
`matrix-a/fixture-two`, and `matrix-b/fixture-two`, with tools and retries off.
The closed fake validates account-specific synthetic auth and project metadata,
selected upstream models, and exactly one send per case. Distinct raw token
counters must match the finalized selected connection/model rows and admin
JSON/CSV, with no estimated costs. This is separate from tool round-trip scope,
real account limits and provider qualification. See [the matrix record](tasks/T-1300-pi-antigravity-matrix.md).
