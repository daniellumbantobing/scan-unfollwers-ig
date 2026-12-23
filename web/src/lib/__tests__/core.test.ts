import { describe, it } from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { analyzeRelationships } from "../analyzer.ts";
import { diffSnapshots } from "../diff-engine.ts";
import { parseInstagramExportZip } from "../ig-zip-parser.ts";
import { createDemoSnapshots } from "../mock-data.ts";
import type { SnapshotV1 } from "../types.ts";

describe("Core IG Tracer Engine", () => {
  it("analyzes notFollowingBack, fans, and mutuals accurately", () => {
    const [, snap2] = createDemoSnapshots();
    const res = analyzeRelationships(snap2);

    assert.equal(res.totalFollowers, 6);
    assert.equal(res.totalFollowing, 7);
    assert.deepEqual(
      res.notFollowingBack.map((u) => u.username).sort(),
      ["akun_tidak_follback", "artis_indo", "doni_unfollow", "toko_gadget"]
    );
    assert.deepEqual(
      res.fans.map((u) => u.username).sort(),
      ["fajar_new", "fan_setia", "maya.photo"]
    );
    assert.deepEqual(
      res.mutuals.map((u) => u.username).sort(),
      ["budi_dev", "rina.k", "siti_baru"]
    );
  });

  it("diffs snapshots by user ID and separates username changes from real unfollowers", () => {
    const [snap1, snap2] = createDemoSnapshots();
    const diff = diffSnapshots(snap1, snap2);

    assert.equal(diff.matchedBy, "id");
    assert.deepEqual(
      diff.newUnfollowers.map((u) => u.username),
      ["doni_unfollow"]
    );
    assert.deepEqual(
      diff.newFollowers.map((u) => u.username),
      ["fajar_new"]
    );
    assert.equal(diff.usernameChanges.length, 1);
    assert.equal(diff.usernameChanges[0].oldUsername, "siti_lama");
    assert.equal(diff.usernameChanges[0].newUsername, "siti_baru");
    assert.deepEqual(
      diff.youFollowed.map((u) => u.username),
      ["akun_tidak_follback"]
    );
  });

  it("falls back to username matching when IDs are missing (IG Export ZIP)", () => {
    const oldZipSnap: SnapshotV1 = {
      version: 1,
      scannedAt: "2026-12-01T00:00:00.000Z",
      source: "ig-export-zip",
      account: { id: "", username: "me", fullName: "me", followersCount: 2, followingCount: 1 },
      followers: [
        { id: "", username: "Alice", fullName: "", isVerified: false, avatarUrl: "" },
        { id: "", username: "bob", fullName: "", isVerified: false, avatarUrl: "" },
      ],
      following: [
        { id: "", username: "alice", fullName: "", isVerified: false, avatarUrl: "" },
      ],
    };

    const newZipSnap: SnapshotV1 = {
      ...oldZipSnap,
      scannedAt: "2026-12-10T00:00:00.000Z",
      followers: [
        { id: "", username: "alice", fullName: "", isVerified: false, avatarUrl: "" },
        { id: "", username: "charlie", fullName: "", isVerified: false, avatarUrl: "" },
      ],
    };

    const diff = diffSnapshots(oldZipSnap, newZipSnap);
    assert.equal(diff.matchedBy, "username");
    assert.deepEqual(diff.newUnfollowers.map((u) => u.username), ["bob"]);
    assert.deepEqual(diff.newFollowers.map((u) => u.username), ["charlie"]);
  });

  it("parses Meta Instagram Export ZIP with split followers_1.json & followers_2.json", async () => {
    const zip = new JSZip();
    zip.file(
      "connections/followers_and_following/followers_1.json",
      JSON.stringify([{ string_list_data: [{ value: "user_one" }] }])
    );
    zip.file(
      "connections/followers_and_following/followers_2.json",
      JSON.stringify([{ string_list_data: [{ value: "user_two" }] }])
    );
    zip.file(
      "connections/followers_and_following/following.json",
      JSON.stringify({
        relationships_following: [
          { string_list_data: [{ value: "user_one" }] },
          { string_list_data: [{ value: "not_follback" }] },
        ],
      })
    );

    const buf = await zip.generateAsync({ type: "uint8array" });
    const snap = await parseInstagramExportZip(buf, "my_ig");

    assert.equal(snap.source, "ig-export-zip");
    assert.equal(snap.account.username, "my_ig");
    assert.equal(snap.followers.length, 2);
    assert.equal(snap.following.length, 2);
    const analysis = analyzeRelationships(snap);
    assert.deepEqual(analysis.notFollowingBack.map((u) => u.username), ["not_follback"]);
  });

  it("parses newer Meta Export ZIP where following uses title + /_u/ href without value", async () => {
    const zip = new JSZip();
    zip.file(
      "connections/followers_and_following/followers_1.json",
      JSON.stringify([
        {
          title: "",
          string_list_data: [
            { href: "https://www.instagram.com/mutual_user", value: "mutual_user", timestamp: 1700000000 },
          ],
        },
      ])
    );
    zip.file(
      "connections/followers_and_following/following.json",
      JSON.stringify({
        relationships_following: [
          {
            title: "mutual_user",
            string_list_data: [
              { href: "https://www.instagram.com/_u/mutual_user", timestamp: 1700000000 },
            ],
          },
          {
            title: "",
            string_list_data: [
              { href: "https://www.instagram.com/_u/href_only_user", timestamp: 1700000000 },
            ],
          },
        ],
      })
    );

    const buf = await zip.generateAsync({ type: "uint8array" });
    const snap = await parseInstagramExportZip(buf, "my_ig");
    const analysis = analyzeRelationships(snap);

    assert.equal(snap.followers.length, 1);
    assert.equal(snap.following.length, 2);
    assert.deepEqual(analysis.mutuals.map((u) => u.username), ["mutual_user"]);
    assert.deepEqual(analysis.notFollowingBack.map((u) => u.username), ["href_only_user"]);
  });
});
