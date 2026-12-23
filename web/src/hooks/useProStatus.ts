"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import {
  DEFAULT_LICENSE_STATE,
  LICENSE_SETTING_KEY,
  parseLicenseState,
  type ProLicenseState,
} from "@/lib/license";

export function useProStatus(): ProLicenseState & { isLoading: boolean } {
  const entry = useLiveQuery(
    () => db.settings.get(LICENSE_SETTING_KEY),
    []
  );

  const state = useMemo(() => {
    if (!entry) return DEFAULT_LICENSE_STATE;
    return parseLicenseState(entry.value);
  }, [entry]);

  return {
    ...state,
    isLoading: entry === undefined && false,
  };
}
