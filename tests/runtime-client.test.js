const assert = require("node:assert/strict");
const test = require("node:test");
const {
  PROTOCOL_VERSION,
  RuntimeClient,
  diagnosticFromLegacy
} = require("../src/runtime/runtime-client.js");

function backend(overrides = {}) {
  const calls = [];
  const target = { calls };
  for (const name of ["syncProject", "loadEditor", "setLua", "startRuntime", "rerun", "reset", "setActive", "setPaused", "resizeDisplay"]) {
    target[name] = (...args) => calls.push([name, ...args]);
  }
  return Object.assign(target, overrides);
}

test("runtime client reports its protocol and delegates lifecycle commands", () => {
  const target = backend();
  const client = new RuntimeClient(target, { capabilities: ["browser.fengari"] });
  client.syncProject({ project: {} });
  client.loadEditor("_draw = function() end");
  client.startRuntime();
  client.setActive(1);
  client.setPaused(0);
  client.resizeDisplay();
  assert.deepEqual(client.getProtocolInfo(), { protocolVersion: PROTOCOL_VERSION, capabilities: ["browser.fengari"] });
  assert.deepEqual(target.calls.map(call => call[0]), ["syncProject", "loadEditor", "startRuntime", "setActive", "setPaused", "resizeDisplay"]);
  assert.equal(target.calls[2][1], "run");
  assert.equal(target.calls[3][1], true);
  assert.equal(target.calls[4][1], false);
});

test("runtime client publishes ready, state, and structured diagnostic events", () => {
  const client = new RuntimeClient(backend(), { capabilities: ["browser.fengari"] });
  const ready = [];
  const states = [];
  const diagnostics = [];
  client.on("runtime.ready", event => ready.push(event));
  const stop = client.on("runtime.state", event => states.push(event));
  client.on("runtime.diagnostic", event => diagnostics.push(event));
  client.setActive(true);
  client.setPaused(true);
  stop();
  client.setPaused(false);
  client.captureLegacyDiagnostic("_draw error: main.lua:4: boom");
  assert.deepEqual(ready, [{ protocolVersion: 1, capabilities: ["browser.fengari"] }]);
  assert.deepEqual(states, [{ active: true, paused: false }, { active: true, paused: true }]);
  assert.equal(diagnostics[0].phase, "draw");
  assert.equal(diagnostics[0].line, 4);
});

test("runtime client rejects non-serializable project snapshots", () => {
  const client = new RuntimeClient(backend());
  const project = {};
  project.circular = project;
  assert.throws(() => client.syncProject(project), /transport-serializable/);
});

test("legacy errors become structured diagnostics without losing their text", () => {
  const message = "Compile error: main.lua:17: unexpected symbol";
  assert.deepEqual(diagnosticFromLegacy(message), {
    protocolVersion: 1,
    phase: "compile",
    severity: "error",
    message,
    source: "main.lua",
    line: 17
  });
});

test("missing required backend operations fail at the boundary", () => {
  assert.throws(() => new RuntimeClient({}), /syncProject/);
});
