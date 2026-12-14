import type { CommitteeMember } from "@/types/database";

export const TOP_LEADERS_GROUP_LABEL = "আহ্বায়ক ও সদস্য সচিব";

export function isTopLeaderDesignation(designation: string): boolean {
  const normalized = designation.trim();
  return normalized === "আহ্বায়ক" || normalized === "সদস্য সচিব";
}

/**
 * Places আহ্বায়ক first and সদস্য সচিব immediately beside them,
 * while preserving the exact relative order of all other members.
 */
export function sortTopPairFirst(members: CommitteeMember[]): CommitteeMember[] {
  const convener = members.filter((m) => m.designation.trim() === "আহ্বায়ক");
  const secretary = members.filter((m) => m.designation.trim() === "সদস্য সচিব");
  const others = members.filter((m) => !isTopLeaderDesignation(m.designation));
  return [...convener, ...secretary, ...others];
}

export function formatTelHref(phone: string): string {
  const cleaned = phone.replace(/[^+\d]/g, "");
  return `tel:${cleaned}`;
}

/**
 * Checks whether a stored phone value contains a callable number
 * (e.g., excludes masked placeholders like "01**********").
 */
export function isCallablePhone(phone: string | null | undefined): boolean {
  if (!phone || phone.includes("*")) return false;
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 6;
}

export function findOfficeSecretary(
  members: CommitteeMember[]
): CommitteeMember | null {
  return (
    members.find((m) => m.designation.trim() === "দপ্তর সম্পাদক") ??
    members.find(
      (m) =>
        m.designation.includes("দপ্তর সম্পাদক") &&
        !m.designation.includes("সহ-")
    ) ??
    null
  );
}
