PYTHON ?= python3
NODE ?= node

.PHONY: check verify syntax test

check: verify syntax test

verify:
	$(PYTHON) -B scripts/verify_snapshot.py

syntax:
	$(PYTHON) -B -c "import ast; from pathlib import Path; paths = sorted(Path('.').rglob('*.py')); [ast.parse(p.read_text(encoding='utf-8'), filename=str(p)) for p in paths]; print(f'Python syntax: {len(paths)} files passed')"
	$(NODE) --check vendor/demolab/skills/nano-banana-parallax/scripts/layer_pipeline.mjs
	$(NODE) --check vendor/demolab/skills/nano-banana-parallax/scripts/qa_capture.mjs

test:
	$(PYTHON) -B -m unittest discover -s tests -v
