import Dexie, { type Table } from "dexie";
import type { SettingEntry, SnapshotV1, StoredSnapshot, WhitelistEntry } from "./types";

class IGTracerDatabase extends Dexie {
  snapshots!: Table<StoredSnapshot, number>;
  whitelist!: Table<WhitelistEntry, number>;
  settings!: Table<SettingEntry, string>;

  constructor() {
    super("IGUnfollowerTracerDB");
    this.version(1).stores({
      snapshots: "++dbId, accountId, scannedAt, source",
      whitelist: "++dbId, &[accountId+targetKey], accountId, targetUsername",
      settings: "key",
    });
  }
}

export const db = new IGTracerDatabase();

export function getAccountKey(snapshot: SnapshotV1): string {
  const uname = (snapshot.account.username || "").trim().toLowerCase();
  if (uname && !uname.startsWith("ig_")) {
    return uname;
  }
  return snapshot.account.id || uname || "default";
}

export async function saveSnapshot(snapshot: SnapshotV1): Promise<number> {
  const accountId = getAccountKey(snapshot);
  const record: StoredSnapshot = {
    ...snapshot,
    accountId,
    account: {
      ...snapshot.account,
      followersCount: snapshot.followers.length,
      followingCount: snapshot.following.length,
    },
  };
  const id = await db.snapshots.add(record);
  await db.settings.put({ key: "activeAccountId", value: accountId });
  return id;
}

export async function deleteSnapshot(dbId: number): Promise<void> {
  await db.snapshots.delete(dbId);
}

export async function addToWhitelist(entry: Omit<WhitelistEntry, "dbId" | "addedAt">): Promise<void> {
  await db.whitelist.put({
    ...entry,
    addedAt: new Date().toISOString(),
  });
}

export async function removeFromWhitelist(accountId: string, targetKey: string): Promise<void> {
  await db.whitelist.where("[accountId+targetKey]").equals([accountId, targetKey]).delete();
}

export async function setActiveAccountId(accountId: string): Promise<void> {
  await db.settings.put({ key: "activeAccountId", value: accountId });
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("ig-tracer-account-changed", { detail: accountId })
    );
  }
}
