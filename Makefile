.PHONY: demo demo-local
demo demo-local:
	npm ci --prefix packages/watcher --no-audit --no-fund
	stellar contract build --locked
	node scripts/demo-v2.mjs $@
