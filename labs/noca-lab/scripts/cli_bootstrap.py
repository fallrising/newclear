"""Run the genuine upstream CLI with a process-local loopback audit guard.

This guards Python socket events only; it is not an OS sandbox.
"""

import ipaddress
from pathlib import Path
import sys


def loopback(host):
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def guard(event, args):
    if event == "socket.getaddrinfo" and not loopback(args[0]):
        raise PermissionError("lab permits loopback DNS only")
    if event in {"socket.connect", "socket.connect_ex"}:
        address = args[1]
        if not isinstance(address, tuple) or not loopback(address[0]):
            raise PermissionError("lab permits loopback sockets only")


source = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(source / "agent/src"))
sys.addaudithook(guard)
from noca_agent.cli import main

raise SystemExit(main(sys.argv[2:]))
