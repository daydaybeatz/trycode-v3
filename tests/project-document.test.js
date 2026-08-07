const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { validateProjectDocument, roundTripProjectDocument } = require("../src/project/project-document.js");

function fixture(name) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8"));
}

test("default project fixture is valid and round-trips exactly", () => {
  const project = fixture("default-project.json");
  assert.deepEqual(validateProjectDocument(project), { valid: true, errors: [] });
  assert.deepEqual(roundTripProjectDocument(project), project);
});

test("representative pre-settings project remains accepted as legacy", () => {
  const project = fixture("legacy-project.json");
  assert.equal(validateProjectDocument(project).valid, false);
  assert.deepEqual(validateProjectDocument(project, { allowLegacy: true }), { valid: true, errors: [] });
  assert.deepEqual(roundTripProjectDocument(project), project);
});
