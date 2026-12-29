PYTHON ?= python3

.PHONY: check demo

check:
	$(PYTHON) -B lab.py verify-upstream
	$(PYTHON) -B -m unittest discover -s tests -v

demo:
	$(PYTHON) -B lab.py demo
