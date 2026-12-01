# Source this file in an interactive Bash to attach the two native TUIs.
if [[ ${BASH_SOURCE[0]} == "$0" || $- != *i* ]]; then
  printf '%s\n' 'Source office-shell.bash in an interactive Bash.' >&2
  return 2 2>/dev/null || exit 2
fi

if (( $# > 2 )); then
  printf '%s\n' 'Usage: source office-shell.bash [runtime-directory] [office-origin]' >&2
  return 2
fi

if alias claude &>/dev/null || alias codex &>/dev/null ||
   declare -F claude >/dev/null || declare -F codex >/dev/null || declare -F office_detach >/dev/null ||
   declare -F _office_shell_dispatch >/dev/null || declare -F _office_shell_interactive >/dev/null ||
   [[ -v _office_shell_runtime || -v _office_shell_origin || -v _office_shell_bin ]]; then
  printf '%s\n' 'Office attach needs unclaimed shell command names. Use office_detach to remove existing Office wrappers.' >&2
  return 2
fi

if ! _office_shell_runtime=$(CDPATH= cd -- "${1:-${OFFICE_RUNTIME_DIR:-/dev/null}}" 2>/dev/null && pwd -P); then
  unset _office_shell_runtime
  printf '%s\n' 'Supply a private Office runtime directory or set OFFICE_RUNTIME_DIR.' >&2
  return 2
fi
if ! _office_shell_bin=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P); then
  unset _office_shell_runtime _office_shell_bin
  return 2
fi
_office_shell_origin=${2:-${OFFICE_URL:-http://127.0.0.1:8787}}

# Allow a single prompt and known TUI options. Unknown options, subcommands,
# and alternate reporting configurations stay on the original provider path.
_office_shell_interactive() {
  local host=$1 option positional=0
  shift
  while (( $# )); do
    option=$1
    shift
    case "$host:$option" in
      claude:--model|claude:--permission-mode|claude:--effort|claude:--name|claude:-n|\
      codex:--model|codex:-m|codex:--sandbox|codex:-s|codex:--ask-for-approval|codex:-a|\
      codex:--config|codex:-c|codex:--cd|codex:-C)
        (( $# )) && [[ $1 != -* ]] || return 1
        shift
        ;;
      claude:--model=*|claude:--permission-mode=*|claude:--effort=*|claude:--name=*|\
      codex:--model=*|codex:--sandbox=*|codex:--ask-for-approval=*|\
      codex:--config=*|codex:--cd=*)
        [[ -n ${option#*=} ]] || return 1
        ;;
      claude:--tools)
        (( $# )) && [[ -z $1 ]] || return 1
        shift
        ;;
      claude:--continue|claude:-c|claude:--restricted|claude:--strict-mcp-config|claude:--tools=|\
      codex:--no-alt-screen|codex:--strict-config)
        ;;
      claude:--|codex:--)
        (( $# + positional <= 1 ))
        return
        ;;
      *:-*|\
      claude:agents|claude:attach|claude:auth|claude:auto-mode|claude:doctor|claude:gateway|\
      claude:import|claude:install|claude:kill|claude:logs|claude:mcp|claude:plugin|claude:plugins|\
      claude:remote-control|claude:purge|claude:respawn|claude:rm|claude:setup-token|claude:stop|claude:ultrareview|\
      claude:update|claude:upgrade|claude:help|\
      codex:agents|codex:exec|codex:e|codex:review|codex:login|codex:logout|codex:mcp|\
      codex:mcp-server|codex:plugin|codex:app-server|codex:remote-control|codex:completion|codex:update|\
      codex:sandbox|codex:debug|codex:apply|codex:a|codex:resume|codex:queue|codex:archive|\
      codex:delete|codex:migrate-rollouts|codex:migrate-nfs-db|codex:unarchive|codex:fork|\
      codex:cloud|codex:exec-server|codex:features|codex:help|codex:doctor)
        return 1
        ;;
      *)
        (( positional == 0 )) || return 1
        positional=1
        ;;
    esac
  done
  return 0
}

_office_shell_dispatch() {
  local host=$1 executable
  shift
  if [[ ! -t 0 || ! -t 1 || ! -t 2 ]] || ! _office_shell_interactive "$host" "$@"; then
    command "$host" "$@"
    return
  fi
  executable=$(type -P -- "$host") || {
    printf 'Office attach cannot find %s on PATH.\n' "$host" >&2
    return 127
  }
  [[ $executable == /* ]] || executable=$PWD/$executable
  "${BASH}" "$_office_shell_bin/office-shell-run.bash" \
    "$_office_shell_runtime" "$_office_shell_origin" "$host" "$executable" "$@"
}

function claude { _office_shell_dispatch claude "$@"; }
function codex { _office_shell_dispatch codex "$@"; }
function office_detach {
  unset -f claude codex _office_shell_dispatch _office_shell_interactive office_detach
  unset _office_shell_runtime _office_shell_origin _office_shell_bin
}

# Keep the opt-in scoped to this Bash even under "set -a".
export -n _office_shell_runtime _office_shell_origin _office_shell_bin
export -n -f claude codex _office_shell_dispatch _office_shell_interactive office_detach
