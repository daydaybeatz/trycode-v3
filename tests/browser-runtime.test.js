const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadBrowserRuntimeModule() {
  const context = vm.createContext({ globalThis: {} });
  const source = fs.readFileSync(path.join(__dirname, "../src/runtime/browser-runtime.js"), "utf8");
  vm.runInContext(source, context, { filename: "browser-runtime.js" });
  return context.globalThis.TryCodeRuntime;
}

test("browser runtime module registers without editor globals", () => {
  const api = loadBrowserRuntimeModule();
  assert.equal(typeof api.createBrowserRuntime, "function");
});

test("browser runtime reports its explicit missing dependencies before touching the DOM", () => {
  const api = loadBrowserRuntimeModule();
  assert.throws(
    () => api.createBrowserRuntime({}),
    /Browser runtime dependencies missing:.*defaultProject.*runtimeVars/
  );
});
