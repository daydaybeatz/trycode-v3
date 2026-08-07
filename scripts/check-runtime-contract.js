const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { PROTOCOL_VERSION } = require("../src/runtime/runtime-client.js");

const root = path.resolve(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "protocol/runtime-v1.json"), "utf8"));
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

assert.equal(manifest.version, PROTOCOL_VERSION, "manifest and client protocol versions differ");
assert.match(html, /src\/runtime\/runtime-client\.js/, "editor does not load RuntimeClient");
assert.match(html, /src\/runtime\/browser-runtime\.js/, "editor does not load the browser backend module");
assert.match(html, /TryCodeRuntime\.createRuntimeClient\(nextRuntime/, "legacy backend is not adapted at startup");
assert.doesNotMatch(html, /function makeRuntime\s*\(/, "browser runtime implementation is still inline");

for (const command of Object.values(manifest.commands)) {
  assert.equal(typeof command.method, "string");
  assert.equal(typeof command.arguments, "object");
}

console.log(`runtime contract v${manifest.version}: ${Object.keys(manifest.commands).length} commands, ${Object.keys(manifest.events).length} events`);
