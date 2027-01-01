FROM debian:bookworm-20261218-slim
RUN apt-get update \
    && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends openssh-server xvfb x11vnc xterm xdotool xfonts-base \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --shell /bin/bash fixture \
    && mkdir -p /run/sshd /keys \
    && printf '%s\n' 'PermitRootLogin no' 'PasswordAuthentication yes' 'KbdInteractiveAuthentication no' 'UsePAM no' 'AllowUsers fixture' 'HostKey /keys/ssh_host_ed25519_key' > /etc/ssh/sshd_config
COPY start.sh /usr/local/bin/fixture-start
COPY ready.sh /usr/local/bin/fixture-ready
RUN chmod 755 /usr/local/bin/fixture-start /usr/local/bin/fixture-ready
ENTRYPOINT ["/usr/local/bin/fixture-start"]
