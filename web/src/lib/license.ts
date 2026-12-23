import { db } from "./db";
import type { StoredSnapshot, WhitelistEntry } from "./types";

export interface ProLicenseState {
  isPro: boolean;
  maskedKey: string;
  provider: string;
  activatedAt: string;
}

export const LICENSE_SETTING_KEY = "proLicenseState";

export const DEFAULT_LICENSE_STATE: ProLicenseState = {
  isPro: false,
  maskedKey: "",
  provider: "",
  activatedAt: "",
};

export function parseLicenseState(raw?: string): ProLicenseState {
  if (!raw) return DEFAULT_LICENSE_STATE;
  try {
    const parsed = JSON.parse(raw) as Partial<ProLicenseState>;
    return {
      isPro: Boolean(parsed.isPro),
      maskedKey: String(parsed.maskedKey || ""),
      provider: String(parsed.provider || ""),
      activatedAt: String(parsed.activatedAt || ""),
    };
  } catch {
    return DEFAULT_LICENSE_STATE;
  }
}

export async function activateProLicense(licenseKey: string): Promise<{
  ok: boolean;
  message: string;
}> {
  const res = await fetch("/api/license/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      licenseKey: licenseKey.trim(),
      instanceName: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 60) : "web",
    }),
  });

  const data = await res.json();
  if (!data?.valid) {
    return {
      ok: false,
      message: data?.message || "License Key tidak valid.",
    };
  }

  const state: ProLicenseState = {
    isPro: true,
    maskedKey: data.maskedKey || "PRO-****",
    provider: data.provider || "manual",
    activatedAt: new Date().toISOString(),
  };

  await db.settings.put({
    key: LICENSE_SETTING_KEY,
    value: JSON.stringify(state),
  });

  return {
    ok: true,
    message: data.message || "Lifetime Pro berhasil diaktifkan!",
  };
}

export async function deactivateProLicense(): Promise<void> {
  await db.settings.delete(LICENSE_SETTING_KEY);
}

export interface LocalBackupPayload {
  backupVersion: 1;
  exportedAt: string;
  snapshots: StoredSnapshot[];
  whitelist: WhitelistEntry[];
}

export async function exportLocalBackup(): Promise<void> {
  const [snapshots, whitelist] = await Promise.all([
    db.snapshots.toArray(),
    db.whitelist.toArray(),
  ]);

  const payload: LocalBackupPayload = {
    backupVersion: 1,
    exportedAt: new Date().toISOString(),
    snapshots,
    whitelist,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ig-tracer-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function restoreLocalBackup(rawJson: unknown): Promise<{
  snapshotsAdded: number;
  whitelistAdded: number;
}> {
  if (!rawJson || typeof rawJson !== "object") {
    throw new Error("File backup tidak valid.");
  }
  const data = rawJson as Partial<LocalBackupPayload>;
  if (data.backupVersion !== 1 || !Array.isArray(data.snapshots)) {
    throw new Error("Format file backup tidak dikenali (harus backupVersion: 1).");
  }

  let snapshotsAdded = 0;
  for (const snap of data.snapshots) {
    const { dbId: _omit, ...rest } = snap;
    void _omit;
    await db.snapshots.add(rest as StoredSnapshot);
    snapshotsAdded += 1;
  }

  let whitelistAdded = 0;
  if (Array.isArray(data.whitelist)) {
    for (const item of data.whitelist) {
      const { dbId: _omit, ...rest } = item;
      void _omit;
      await db.whitelist.put(rest as WhitelistEntry);
      whitelistAdded += 1;
    }
  }

  return { snapshotsAdded, whitelistAdded };
}
