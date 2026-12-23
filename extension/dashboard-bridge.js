(() => {
  // Bridge between Chrome Extension and Next.js Web Dashboard
  window.postMessage({ type: "IG_TRACER_EXTENSION_READY", version: "1.0.0" }, window.location.origin);

  async function deliverPendingSnapshot() {
    try {
      const res = await chrome.runtime.sendMessage({ type: "CONSUME_PENDING_SNAPSHOT" });
      if (res?.ok && res.snapshot) {
        window.postMessage(
          {
            type: "IG_TRACER_SNAPSHOT_PAYLOAD",
            snapshot: res.snapshot,
          },
          window.location.origin
        );
      }
    } catch {
      // Extension context may be invalidated on reload
    }
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    if (event.data?.type === "IG_TRACER_REQUEST_SNAPSHOT") {
      deliverPendingSnapshot();
    }
  });

  const params = new URLSearchParams(window.location.search);
  if (params.get("from") === "extension") {
    setTimeout(deliverPendingSnapshot, 400);
  }
})();
