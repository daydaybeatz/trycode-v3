(function attachRuntimeClient(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TryCodeRuntime = Object.assign(root.TryCodeRuntime || {}, api);
})(typeof globalThis !== "undefined" ? globalThis : this, function runtimeClientFactory() {
  "use strict";

  const PROTOCOL_VERSION = 1;
  const DIAGNOSTIC_PHASES = new Set([
    "bridge", "dependency", "helper", "compile", "init", "update", "draw",
    "tick", "runtime", "protocol", "project", "lifecycle", "unknown"
  ]);
  const REQUIRED_METHODS = [
    "syncProject", "loadEditor", "setLua", "startRuntime", "rerun", "reset",
    "setActive", "setPaused", "resizeDisplay"
  ];

  function assertSerializable(value, label) {
    try {
      const encoded = JSON.stringify(value);
      if (encoded === undefined) throw new TypeError("value cannot be encoded as JSON");
      return encoded;
    } catch (error) {
      throw new TypeError(`${label} must be transport-serializable: ${error.message}`);
    }
  }

  function diagnosticFromLegacy(message, details) {
    const text = String(message || "").trim();
    const options = details && typeof details === "object" ? details : {};
    const prefix = text.match(/^([A-Za-z_]+)(?: error)?:\s*/i);
    const inferredPhase = prefix ? prefix[1].toLowerCase().replace(/^_+/, "") : "unknown";
    const location = text.match(/(?:^|\s|\[string [^\]]+\])([^\s:]+\.lua)?:(\d+):/i);
    const phase = DIAGNOSTIC_PHASES.has(options.phase)
      ? options.phase
      : (DIAGNOSTIC_PHASES.has(inferredPhase) ? inferredPhase : "unknown");
    return Object.freeze({
      protocolVersion: PROTOCOL_VERSION,
      phase,
      severity: options.severity || "error",
      message: text,
      source: options.source || (location && location[1]) || null,
      line: Number.isInteger(options.line) ? options.line : (location ? Number(location[2]) : null)
    });
  }

  class RuntimeClient {
    constructor(backend, options) {
      if (!backend || typeof backend !== "object") {
        throw new TypeError("RuntimeClient requires a backend object");
      }
      this.backend = backend;
      this.options = options || {};
      this.lastDiagnostic = null;
      this.capabilities = Object.freeze([...(this.options.capabilities || [])]);
      this.listeners = new Map();
      this.runtimeState = { active: false, paused: false };
      this.validateBackend();
    }

    validateBackend() {
      const missing = REQUIRED_METHODS.filter(name => typeof this.backend[name] !== "function");
      if (missing.length) throw new TypeError(`Runtime backend is missing: ${missing.join(", ")}`);
    }

    call(method, args) {
      try {
        return this.backend[method](...(args || []));
      } catch (error) {
        const diagnostic = this.captureLegacyDiagnostic(
          `Bridge error: ${error && error.message ? error.message : String(error)}`,
          { phase: "bridge" }
        );
        throw error;
      }
    }

    on(eventName, listener) {
      if (typeof listener !== "function") throw new TypeError("runtime event listener must be a function");
      const listeners = this.listeners.get(eventName) || new Set();
      listeners.add(listener);
      this.listeners.set(eventName, listeners);
      if (eventName === "runtime.ready") listener(this.getProtocolInfo());
      return () => listeners.delete(listener);
    }

    emit(eventName, payload) {
      for (const listener of this.listeners.get(eventName) || []) listener(payload);
      if (eventName === "runtime.diagnostic" && typeof this.options.onDiagnostic === "function") {
        this.options.onDiagnostic(payload);
      }
    }

    captureLegacyDiagnostic(message, details) {
      this.lastDiagnostic = message ? diagnosticFromLegacy(message, details) : null;
      if (this.lastDiagnostic) this.emit("runtime.diagnostic", this.lastDiagnostic);
      return this.lastDiagnostic;
    }

    getLastDiagnostic() { return this.lastDiagnostic; }
    getProtocolInfo() {
      return { protocolVersion: PROTOCOL_VERSION, capabilities: [...this.capabilities] };
    }

    syncProject(project) { assertSerializable(project, "project"); return this.call("syncProject", [project]); }
    loadEditor(source) { return this.call("loadEditor", [String(source || "")]); }
    setLua(source) { return this.call("setLua", [String(source || "")]); }
    startRuntime(mode) { return this.call("startRuntime", [mode || "run"]); }
    rerun(source) { return this.call("rerun", source == null ? [] : [String(source)]); }
    reset(source) { return this.call("reset", source == null ? [] : [String(source)]); }
    setActive(active) {
      this.runtimeState.active = Boolean(active);
      const result = this.call("setActive", [this.runtimeState.active]);
      this.emit("runtime.state", { ...this.runtimeState });
      return result;
    }
    setPaused(paused) {
      this.runtimeState.paused = Boolean(paused);
      const result = this.call("setPaused", [this.runtimeState.paused]);
      this.emit("runtime.state", { ...this.runtimeState });
      return result;
    }
    resizeDisplay() { return this.call("resizeDisplay"); }
  }

  const PASSTHROUGH_METHODS = [
    "isPaused", "hasActiveDialog", "renderInspectorOverlay", "toggleInspector",
    "setInspectorEnabled", "isInspectorEnabled", "setProfilerPanelOpen",
    "getRuntimeCpuMetric", "hasLayoutEdits", "getLayoutOverrideCount",
    "flushLayoutToProject", "markLayoutSaved", "resetLayoutEdits",
    "getRuntimeVariables", "setRuntimeVariable", "getInspectorVariables",
    "setInspectorVariable", "goToInspectorSelection", "getInspectorPointerInfo",
    "handleInspectorKey", "stopInspectorKeyNudge"
  ];
  for (const method of PASSTHROUGH_METHODS) {
    RuntimeClient.prototype[method] = function passthrough(...args) {
      const target = this.backend[method];
      return typeof target === "function" ? target.apply(this.backend, args) : undefined;
    };
  }

  function createRuntimeClient(backend, options) {
    return new RuntimeClient(backend, options);
  }

  return { PROTOCOL_VERSION, RuntimeClient, createRuntimeClient, diagnosticFromLegacy, assertSerializable };
});
