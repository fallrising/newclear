PYTHON ?= python3
RUNTIME ?= .venv/bin/python

.PHONY: prepare check run demo
prepare:
	$(PYTHON) lab.py prepare
check:
	$(RUNTIME) lab.py verify
	$(RUNTIME) -m unittest discover -s tests -v
	$(RUNTIME) lab.py upstream
run:
	$(RUNTIME) probe.py
demo:
	$(RUNTIME) lab.py demo
