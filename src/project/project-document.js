(function attachProjectDocument(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TryCodeProject = Object.assign(root.TryCodeProject || {}, api);
})(typeof globalThis !== "undefined" ? globalThis : this, function projectDocumentFactory() {
  "use strict";

  const REQUIRED_COLLECTIONS = ["palette", "spriteFolders", "sounds", "music", "codeFiles", "maps"];

  function validateProjectDocument(project, options) {
    const allowLegacy = Boolean(options && options.allowLegacy);
    const errors = [];
    if (!project || typeof project !== "object" || Array.isArray(project)) {
      return { valid: false, errors: ["project must be an object"] };
    }
    if (!project.project || typeof project.project !== "object") errors.push("project.project must be an object");
    for (const key of REQUIRED_COLLECTIONS) {
      if (!Array.isArray(project[key])) errors.push(`project.${key} must be an array`);
    }
    if (!project.tileDefs || typeof project.tileDefs !== "object" || Array.isArray(project.tileDefs)) {
      errors.push("project.tileDefs must be an object");
    }
    if (!allowLegacy && (!project.settings || typeof project.settings !== "object")) {
      errors.push("project.settings must be an object");
    }
    for (const [index, file] of (project.codeFiles || []).entries()) {
      if (!file || typeof file.name !== "string" || typeof file.content !== "string") {
        errors.push(`project.codeFiles[${index}] must contain string name and content`);
      }
    }
    return { valid: errors.length === 0, errors };
  }

  function roundTripProjectDocument(project) {
    return JSON.parse(JSON.stringify(project));
  }

  return { REQUIRED_COLLECTIONS, validateProjectDocument, roundTripProjectDocument };
});
