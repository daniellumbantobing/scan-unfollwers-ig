"use client";

import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import type { StoredSnapshot, WhitelistEntry } from "@/lib/types";

export interface AccountSummary {
  accountId: string;
  username: string;
  snapshotCount: number;
  lastScannedAt: string;
}

function resolveGroupKey(snap: StoredSnapshot): string {
  const uname = (snap.account?.username || "").trim().toLowerCase();
  if (uname && !uname.startsWith("ig_")) {
    return uname;
  }
  return snap.accountId || snap.account?.id || "default";
}

export function useTracerData() {
  const [selectedOverride, setSelectedOverride] = useState<string>("");

  useEffect(() => {
    function onAccountChanged(e: Event) {
      const custom = e as CustomEvent<string>;
      if (typeof custom.detail === "string") {
        setSelectedOverride(custom.detail);
      }
    }
    window.addEventListener("ig-tracer-account-changed", onAccountChanged);
    return () =>
      window.removeEventListener("ig-tracer-account-changed", onAccountChanged);
  }, []);

  const allSnapshots = useLiveQuery(
    () => db.snapshots.orderBy("scannedAt").reverse().toArray(),
    []
  );

  const activeAccountSetting = useLiveQuery(
    () => db.settings.get("activeAccountId"),
    []
  );

  const accounts = useMemo<AccountSummary[]>(() => {
    if (!allSnapshots) return [];
    const map = new Map<string, AccountSummary>();
    for (const snap of allSnapshots) {
      const key = resolveGroupKey(snap);
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          accountId: key,
          username: snap.account.username || key,
          snapshotCount: 1,
          lastScannedAt: snap.scannedAt,
        });
      } else {
        existing.snapshotCount += 1;
      }
    }
    return Array.from(map.values());
  }, [allSnapshots]);

  const activeAccountId = useMemo(() => {
    if (
      selectedOverride &&
      accounts.some((a) => a.accountId === selectedOverride)
    ) {
      return selectedOverride;
    }
    if (
      activeAccountSetting?.value &&
      accounts.some((a) => a.accountId === activeAccountSetting.value)
    ) {
      return activeAccountSetting.value;
    }
    return accounts[0]?.accountId || "";
  }, [selectedOverride, activeAccountSetting, accounts]);

  const snapshots = useMemo<StoredSnapshot[]>(() => {
    if (!allSnapshots || !activeAccountId) return [];
    return allSnapshots.filter((s) => resolveGroupKey(s) === activeAccountId);
  }, [allSnapshots, activeAccountId]);

  const whitelist = useLiveQuery(
    () =>
      activeAccountId
        ? db.whitelist.where("accountId").equals(activeAccountId).toArray()
        : Promise.resolve<WhitelistEntry[]>([]),
    [activeAccountId]
  );

  const whitelistSet = useMemo(() => {
    const set = new Set<string>();
    for (const item of whitelist || []) {
      set.add(item.targetKey);
      if (item.targetUsername) {
        set.add(item.targetUsername.toLowerCase());
      }
    }
    return set;
  }, [whitelist]);

  const isLoading = allSnapshots === undefined;

  return {
    isLoading,
    accounts,
    activeAccountId,
    snapshots,
    latestSnapshot: snapshots[0] || null,
    previousSnapshot: snapshots[1] || null,
    whitelist: whitelist || [],
    whitelistSet,
  };
}
