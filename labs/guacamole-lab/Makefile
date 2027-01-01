.PHONY: check integration

check:
	python3 -m unittest discover -s tests -v
	python3 lab.py check
	node --check scripts/tunnel-smoke.mjs
	sh -n fixtures/start.sh fixtures/ready.sh

integration:
	python3 lab.py integration
