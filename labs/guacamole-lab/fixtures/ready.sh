#!/bin/sh
set -eu
test -f /keys/ssh_host_ed25519_key.pub
kill -0 "$(cat /run/sshd.pid)"
DISPLAY=:99 xdotool search --name guacamole-fixture >/dev/null
grep -q ':170C ' /proc/net/tcp
