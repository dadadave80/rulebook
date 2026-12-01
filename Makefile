.PHONY: demo demo-local demo-reserves
demo demo-local demo-reserves:
	npm ci --prefix packages/watcher --no-audit --no-fund
	stellar contract build --locked
	node packages/watcher/demo.mjs $@
