#!/bin/sh
set -eu
umask 077
printf credentials > /tmp/fixture-stage
test -n "${SSH_PASSWORD:-}"
printf 'fixture:%s\n' "$SSH_PASSWORD" | chpasswd
unset SSH_PASSWORD
printf ssh > /tmp/fixture-stage
if [ ! -f /keys/ssh_host_ed25519_key ]; then
    ssh-keygen -q -t ed25519 -N '' -f /keys/ssh_host_ed25519_key
fi
/usr/sbin/sshd
printf display > /tmp/fixture-stage
Xvfb :99 -screen 0 1024x768x24 -nolisten tcp > /tmp/xvfb.log 2>&1 &
export DISPLAY=:99
tries=0
until xdotool getdisplaygeometry >/dev/null 2>&1; do
    tries=$((tries + 1))
    test "$tries" -lt 100
    sleep 0.1
done
printf terminal > /tmp/fixture-stage
runuser -u fixture -- xterm -geometry 120x40+0+0 -title guacamole-fixture -e /bin/bash --noprofile --norc > /tmp/xterm.log 2>&1 &
tries=0
# XSetInputFocus requires a viewable window; title creation can precede mapping.
until window=$(xdotool search --onlyvisible --name guacamole-fixture 2>/dev/null); do
    tries=$((tries + 1))
    test "$tries" -lt 100
    sleep 0.1
done
printf focus > /tmp/fixture-stage
xdotool windowfocus "$window"
# No password: synthetic desktop only; Compose restricts it to guacd's internal network.
printf vnc > /tmp/fixture-stage
exec x11vnc -display :99 -forever -shared -nopw -rfbport 5900 -quiet
