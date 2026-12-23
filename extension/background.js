const SNAPSHOT_KEY = "ig_tracer_last_snapshot";
const PENDING_IMPORT_KEY = "ig_tracer_pending_dashboard_import";
const DEFAULT_DASHBOARD_URL = "http://localhost:3000/import?from=extension";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (message.type === "GET_IG_COOKIES") {
      try {
        const [dsUserCookie, csrfCookie, sessionIdCookie] = await Promise.all([
          chrome.cookies.get({ url: "https://www.instagram.com/", name: "ds_user_id" }),
          chrome.cookies.get({ url: "https://www.instagram.com/", name: "csrftoken" }),
          chrome.cookies.get({ url: "https://www.instagram.com/", name: "sessionid" }),
        ]);
        sendResponse({
          ok: true,
          userId: dsUserCookie?.value || "",
          csrfToken: csrfCookie?.value || "",
          hasSession: Boolean(sessionIdCookie?.value || dsUserCookie?.value),
        });
      } catch (err) {
        sendResponse({
          ok: false,
          userId: "",
          csrfToken: "",
          hasSession: false,
          error: err?.message || "Gagal membaca cookies Instagram",
        });
      }
      return;
    }

    if (message.type === "DOWNLOAD_LAST_SNAPSHOT") {
      const res = await chrome.storage.local.get([SNAPSHOT_KEY]);
      const snapshot = res[SNAPSHOT_KEY];
      if (!snapshot) {
        sendResponse({ ok: false, error: "Belum ada snapshot tersimpan." });
        return;
      }

      const username = (snapshot.account?.username || "instagram").replace(/[^a-zA-Z0-9._-]/g, "_");
      const dateStr = new Date(snapshot.scannedAt).toISOString().slice(0, 10);
      const filename = `ig-snapshot-${username}-${dateStr}.json`;
      const jsonStr = JSON.stringify(snapshot, null, 2);
      const dataUrl = `data:application/json;charset=utf-8,${encodeURIComponent(jsonStr)}`;

      chrome.downloads.download(
        {
          url: dataUrl,
          filename,
          saveAs: true,
        },
        (downloadId) => {
          if (chrome.runtime.lastError) {
            sendResponse({ ok: false, error: chrome.runtime.lastError.message });
          } else {
            sendResponse({ ok: true, downloadId, filename });
          }
        }
      );
      return;
    }

    if (message.type === "OPEN_IN_DASHBOARD") {
      const res = await chrome.storage.local.get([SNAPSHOT_KEY]);
      const snapshot = res[SNAPSHOT_KEY];
      if (!snapshot) {
        sendResponse({ ok: false, error: "Belum ada snapshot untuk dikirim ke dashboard." });
        return;
      }

      await chrome.storage.local.set({ [PENDING_IMPORT_KEY]: snapshot });
      const targetUrl = message.dashboardUrl || DEFAULT_DASHBOARD_URL;
      await chrome.tabs.create({ url: targetUrl });
      sendResponse({ ok: true });
      return;
    }

    if (message.type === "CONSUME_PENDING_SNAPSHOT") {
      const res = await chrome.storage.local.get([PENDING_IMPORT_KEY, SNAPSHOT_KEY]);
      const snapshot = res[PENDING_IMPORT_KEY] || res[SNAPSHOT_KEY] || null;
      if (res[PENDING_IMPORT_KEY]) {
        await chrome.storage.local.remove([PENDING_IMPORT_KEY]);
      }
      sendResponse({ ok: true, snapshot });
      return;
    }
  })();

  return true;
});
