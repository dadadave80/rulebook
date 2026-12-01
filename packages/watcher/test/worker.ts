import { writeSync } from "node:fs";
import { join } from "node:path";
import { Store } from "../src/store.ts";
import { tick } from "../src/index.ts";
import { config, FixtureChain } from "./chain.ts";

const [dir, mode] = process.argv.slice(2);
const paths = {
  feed: join(dir, "feed.json"),
  legacy: join(dir, "legacy.json"),
  submissions: join(dir, "submissions.json"),
};
const store = new Store(join(dir, "watcher.sqlite"));
if (mode === "crash") {
  const save = store.page.bind(store);
  store.page = (s, events, at) => {
    save(s, events, at);
    if (s.through === 11) {
      // Parent sends SIGKILL after all second-page writes, before COMMIT.
      writeSync(1, "kill now\n");
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);
    }
  };
}
try {
  await tick(store, new FixtureChain(), config(), paths);
} finally {
  store.close();
}
