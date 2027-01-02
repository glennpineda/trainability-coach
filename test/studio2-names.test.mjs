import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { oldKey } from "../server/restore/studio2.js";

/*
 * The old exercise names, however their spaces fall (Glenn, 2 Jan 2027: "Not in the library yet: Bosu burpee, Bosu
 * mountain climber, T bar squat, Bosu scisor, Box step up to jump"): the third file kept fifteen names with a space at
 * an end, and the file from his computer trims every name, so the lookup missed them.
 */
test("old names compare without their stray spaces, and the files keep none", () => {
  assert.equal(oldKey(" Bosu burpee "), "Bosu burpee");
  assert.equal(oldKey("T bar  squat\t"), "T bar squat");
  assert.equal(oldKey(null), "");
  for (const f of ["studio2-library.json", "studio2-library-2.json", "studio2-library-3.json"]) {
    const links = JSON.parse(fs.readFileSync(new URL(`../server/restore/${f}`, import.meta.url), "utf8")).links;
    for (const k of Object.keys(links)) assert.equal(k, oldKey(k), `${f}: "${k}"`);
  }
  const third = JSON.parse(fs.readFileSync(new URL("../server/restore/studio2-library-3.json", import.meta.url), "utf8")).links;
  for (const n of ["Bosu burpee", "Bosu mountain climber", "T bar squat", "Bosu scisor", "Box step up to jump"]) assert.ok(third[n], n);
});
