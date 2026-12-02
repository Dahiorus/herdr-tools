// herdr-app check refuses imports outside the mod's folder: these files are copies of start-work's, kept identical.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const f of ["profile.js", "github.js", "start.js", "actions.js", "fake.js"]) {
  const read = (dir) => readFileSync(new URL(`../${dir}/${f}`, import.meta.url), "utf8");
  assert.equal(read("pr-panel"), read("start-work"), `mods/pr-panel/${f} diffère de mods/start-work/${f} : recopie start-work/${f}`);
}
console.log("copies.test.js ok");
