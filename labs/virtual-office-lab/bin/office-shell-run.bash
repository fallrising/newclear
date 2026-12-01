#!/bin/bash
set -u

runtime=$1 origin=$2 host=$3 executable=$4
shift 4
bin=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P) || exit 2

case "$host" in
  claude) seat=content ;;
  codex) seat=codex ;;
  *) exit 2 ;;
esac

runtime_mode=$(stat -c '%a' -- "$runtime" 2>/dev/null) || exit 2
if [[ ! -d $runtime || ! -O $runtime ]] || (( (8#$runtime_mode & 077) != 0 )); then
  printf '%s\n' 'Office attach requires an owner-only runtime directory.' >&2
  exit 2
fi

lock=$runtime/$seat.session.lock
if [[ -L $lock || ( -e $lock && ! -f $lock ) ]]; then
  printf '%s\n' 'Office attach requires a regular seat lock file.' >&2
  exit 2
fi

# Hold the lock in this wrapper. The provider and its descendants inherit only
# the TTY and the caller's other file descriptors.
original_umask=$(umask)
umask 077
exec {lock_fd}>>"$lock" || exit 2
if ! command flock -n "$lock_fd"; then
  printf 'The %s seat is already in use or its lock is unavailable.\n' "$host" >&2
  exit 1
fi

for name in "${!OFFICE_@}"; do
  unset "$name"
done
token=$runtime/$seat.token

# During a foreground command Bash defers these traps until the child exits.
# Leave the TTY and foreground process group in place for the native CLI.
trap ':' INT TERM HUP

if [[ $host == codex ]]; then
  umask "$original_umask"
  OFFICE_URL=$origin OFFICE_TOKEN_FILE=$token command node "$bin/office-codex-interactive.mjs" \
    -- "$executable" "$@" {lock_fd}>&-
  exit $?
fi

run=$(mktemp -d -- "$runtime/session.XXXXXXXX") || exit 2
trap 'command rm -rf -- "$run"' EXIT
OFFICE_URL=$origin OFFICE_TOKEN_FILE=$token command node --disable-warning=ExperimentalWarning \
  "$bin/office-claude.mjs" settings-interactive "$run" "$seat" {lock_fd}>&- || exit $?
umask "$original_umask"

# The sourced classifier bypasses explicit settings flags. Prepending the
# generated option also keeps it before any caller-supplied "--".
command node --disable-warning=ExperimentalWarning "$bin/office-claude-presence.mjs" \
  "$run" -- "$executable" --settings "$run/settings.json" "$@" {lock_fd}>&-
status=$?
command node --disable-warning=ExperimentalWarning \
  "$bin/office-claude.mjs" finish-interactive "$run" "$status" {lock_fd}>&-
exit "$status"
