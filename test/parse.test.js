import assert from "node:assert/strict";
import test from "node:test";
import { parseEnv } from "../src/index.js";

test("parseEnv reads common dotenv syntax", () => {
  const parsed = parseEnv(`
# comment
PORT=3000
export API_URL=https://example.com#anchor
EMPTY=
QUOTED="hello world"
ESCAPED="line\\nnext"
SINGLE='raw value'
COMMENTED=value # human note
`, { filename: ".env" });

  assert.equal(parsed.diagnostics.length, 0);
  assert.equal(parsed.variables.get("PORT").value, "3000");
  assert.equal(parsed.variables.get("API_URL").value, "https://example.com#anchor");
  assert.equal(parsed.variables.get("EMPTY").value, "");
  assert.equal(parsed.variables.get("QUOTED").value, "hello world");
  assert.equal(parsed.variables.get("ESCAPED").value, "line\nnext");
  assert.equal(parsed.variables.get("SINGLE").value, "raw value");
  assert.equal(parsed.variables.get("COMMENTED").value, "value");
});

test("parseEnv reports malformed and duplicate keys", () => {
  const parsed = parseEnv(`
GOOD=true
BAD LINE
1_BAD=false
GOOD=false
`, { filename: ".env" });

  assert.deepEqual(parsed.diagnostics.map((item) => item.type), [
    "malformed",
    "malformed",
    "duplicate"
  ]);
  assert.equal(parsed.variables.get("GOOD").value, "false");
});
