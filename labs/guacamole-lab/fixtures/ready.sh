#!/bin/sh
set -eu
fail() {
    printf '%s\n' "$1"
    exit 1
}
test -f /keys/ssh_host_ed25519_key.pub || fail host_key_missing
kill -0 "$(cat /run/sshd.pid 2>/dev/null)" 2>/dev/null || fail sshd_not_running
DISPLAY=:99 xdotool search --onlyvisible --name guacamole-fixture >/dev/null 2>&1 || fail terminal_not_present
grep -q ':170C ' /proc/net/tcp || fail vnc_not_listening
printf 'ready\n'
