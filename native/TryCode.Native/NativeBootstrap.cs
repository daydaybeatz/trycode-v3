namespace TryCode.Native;

internal static class NativeBootstrap
{
    public const string Script = """
(() => {
  const pending = new Map();
  let sequence = 0;
  const listeners = new Map();
  const webview = globalThis.chrome?.webview;
  if (!webview) return;
  webview.addEventListener('message', ({data}) => {
    if (data.type === 'reply' && data.id && pending.has(data.id)) {
      const item = pending.get(data.id); pending.delete(data.id);
      data.error ? item.reject(new Error(data.error)) : item.resolve(data.payload);
      return;
    }
    (listeners.get(data.type) || []).forEach(fn => fn(data.payload, data.error));
  });
  globalThis.tryCodeNative = Object.freeze({
    available: true,
    invoke(action, payload = {}) {
      const id = `native-${++sequence}`;
      return new Promise((resolve, reject) => {
        pending.set(id, {resolve, reject});
        webview.postMessage({id, action, payload});
      });
    },
    on(type, listener) {
      const group = listeners.get(type) || [];
      group.push(listener); listeners.set(type, group);
      return () => listeners.set(type, group.filter(item => item !== listener));
    }
  });
  dispatchEvent(new CustomEvent('trycode:native-ready'));
})();
""";
}
