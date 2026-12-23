import type { IGUser } from "./types";

function escapeCsv(val: string): string {
  if (/[",\n]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function exportUsersToCsv(users: IGUser[], filename: string): void {
  const header = ["username", "full_name", "is_verified", "profile_url", "user_id"];
  const rows = users.map((u) => [
    escapeCsv(u.username),
    escapeCsv(u.fullName || ""),
    u.isVerified ? "true" : "false",
    `https://instagram.com/${u.username}`,
    escapeCsv(u.id || ""),
  ]);

  const csvContent = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
