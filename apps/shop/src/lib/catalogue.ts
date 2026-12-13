"use client";

import { useEffect, useState } from "react";
import { departmentAvailability, type DepartmentAvailability, type DepartmentKey } from "@quincestone/types/catalogue-taxonomy";
import { supabase } from "./supabase";

/** Shop presentation copy per department. Keys, labels and grouping come from the shared taxonomy. */
export const departmentLines: Readonly<Record<DepartmentKey, string>> = {
  drive: "Things that make movement better.",
  living: "Things that earn their space at home.",
  travel: "Things worth taking with you.",
  work: "Things that make focused work easier.",
  tech: "Things that keep you powered and connected.",
};

/**
 * Department availability from the public catalogue (published products only,
 * enforced by RLS). Until the read succeeds, and on any error, every department
 * is unavailable, so navigation shows "Soon" rather than an unproven link.
 */
export function useDepartmentAvailability(): DepartmentAvailability[] {
  const [collections, setCollections] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    void (async () => {
      if (!supabase) return;
      const { data, error } = await supabase.from("commerce_catalog").select("collection");
      if (!active || error) return;
      setCollections((data || []).map((row: { collection: string | null }) => row.collection ?? ""));
    })();
    return () => { active = false; };
  }, []);
  return departmentAvailability(collections);
}
