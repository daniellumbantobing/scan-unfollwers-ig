import type { SnapshotV1 } from "./types";

export function createDemoSnapshots(): SnapshotV1[] {
  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;

  const snap1: SnapshotV1 = {
    version: 1,
    scannedAt: new Date(now - weekMs).toISOString(),
    source: "demo",
    account: {
      id: "demo-1001",
      username: "akun_demo",
      fullName: "Akun Demo",
      followersCount: 6,
      followingCount: 6,
    },
    followers: [
      { id: "101", username: "rina.k", fullName: "Rina Kusuma", isVerified: false, avatarUrl: "" },
      { id: "102", username: "budi_dev", fullName: "Budi Santoso", isVerified: false, avatarUrl: "" },
      { id: "103", username: "siti_lama", fullName: "Siti Rahma", isVerified: false, avatarUrl: "" },
      { id: "104", username: "doni_unfollow", fullName: "Doni Pratama", isVerified: false, avatarUrl: "" },
      { id: "105", username: "fan_setia", fullName: "Andi Wijaya", isVerified: false, avatarUrl: "" },
      { id: "106", username: "maya.photo", fullName: "Maya Lestari", isVerified: false, avatarUrl: "" },
    ],
    following: [
      { id: "101", username: "rina.k", fullName: "Rina Kusuma", isVerified: false, avatarUrl: "" },
      { id: "102", username: "budi_dev", fullName: "Budi Santoso", isVerified: false, avatarUrl: "" },
      { id: "103", username: "siti_lama", fullName: "Siti Rahma", isVerified: false, avatarUrl: "" },
      { id: "104", username: "doni_unfollow", fullName: "Doni Pratama", isVerified: false, avatarUrl: "" },
      { id: "201", username: "artis_indo", fullName: "Artis Terkenal", isVerified: true, avatarUrl: "" },
      { id: "202", username: "toko_gadget", fullName: "Toko Gadget ID", isVerified: false, avatarUrl: "" },
    ],
  };

  const snap2: SnapshotV1 = {
    version: 1,
    scannedAt: new Date(now).toISOString(),
    source: "demo",
    account: {
      id: "demo-1001",
      username: "akun_demo",
      fullName: "Akun Demo",
      followersCount: 6,
      followingCount: 7,
    },
    followers: [
      { id: "101", username: "rina.k", fullName: "Rina Kusuma", isVerified: false, avatarUrl: "" },
      { id: "102", username: "budi_dev", fullName: "Budi Santoso", isVerified: false, avatarUrl: "" },
      // id 103 changed username from siti_lama -> siti_baru!
      { id: "103", username: "siti_baru", fullName: "Siti Rahma", isVerified: false, avatarUrl: "" },
      // id 104 (doni_unfollow) unfollowed!
      { id: "105", username: "fan_setia", fullName: "Andi Wijaya", isVerified: false, avatarUrl: "" },
      { id: "106", username: "maya.photo", fullName: "Maya Lestari", isVerified: false, avatarUrl: "" },
      // id 107 is a new follower
      { id: "107", username: "fajar_new", fullName: "Fajar Nugroho", isVerified: false, avatarUrl: "" },
    ],
    following: [
      { id: "101", username: "rina.k", fullName: "Rina Kusuma", isVerified: false, avatarUrl: "" },
      { id: "102", username: "budi_dev", fullName: "Budi Santoso", isVerified: false, avatarUrl: "" },
      { id: "103", username: "siti_baru", fullName: "Siti Rahma", isVerified: false, avatarUrl: "" },
      { id: "104", username: "doni_unfollow", fullName: "Doni Pratama", isVerified: false, avatarUrl: "" },
      { id: "201", username: "artis_indo", fullName: "Artis Terkenal", isVerified: true, avatarUrl: "" },
      { id: "202", username: "toko_gadget", fullName: "Toko Gadget ID", isVerified: false, avatarUrl: "" },
      { id: "203", username: "akun_tidak_follback", fullName: "Reza Kurniawan", isVerified: false, avatarUrl: "" },
    ],
  };

  return [snap1, snap2];
}
