# Implementation Plan
## IG Unfollower & Relationship Tracer

Dokumen ini adalah rencana implementasi teknis dari [PRD.md](./PRD.md), dibagi menjadi 4 Milestone yang dapat dieksekusi dan diuji secara bertahap.

---

## Ringkasan Urutan Eksekusi

1. **Milestone 1 (`extension/`):** Chrome Extension Manifest V3 (Scanner IG + Adaptive Rate-Limit + Popup UI + Export JSON).
2. **Milestone 2 (`web/`):** Next.js App Router Dashboard + IndexedDB (`Dexie.js`) + Import dari Extension/JSON + Analisis Saat Ini & Whitelist.
3. **Milestone 3 (`web/`):** Snapshot Diff Engine (New Unfollowers, New Followers, Username Changes) + Grafik Statistik + Export CSV.
4. **Milestone 4 (`web/` + `extension/`):** Fallback Upload ZIP Export Resmi IG (`JSZip`) + Integrasi langsung Extension → Web Dashboard + Public Polish.

---

## Milestone 1 — Chrome Extension MVP (`extension/`)

**Target:** Extension siap di-*Load Unpacked* di Chrome tanpa proses build rumit (Vanilla JS ES Modules + HTML/CSS modern), mampu scan 100% *followers* & *following* akun yang sedang login dengan aman, dan menghasilkan file `snapshot.json` berformat `v1`.

### 1.1 Struktur File `extension/`
```text
extension/
├── manifest.json          # Manifest V3 config, permissions, host_permissions
├── icons/                 # Ikon 16, 48, 128 px
├── background.js          # Service worker: kelola state scan lintas popup tertutup/terbuka
├── content.js             # Berjalan di instagram.com: eksekusi fetch API IG & baca cookie/CSRF
├── lib/
│   ├── ig-api.js          # Wrapper endpoint IG (profile info, followers, following)
│   ├── rate-limiter.js    # Engine adaptive delay (jitter, cooldown per 450 akun, 429 guard)
│   └── snapshot.js        # Builder format Snapshot JSON v1 + kalkulator ringkasan cepat
└── popup/
    ├── popup.html         # UI Popup (status akun, mode kecepatan, progress, hasil cepat)
    ├── popup.css          # Styling bersih & modern (dark/light friendly)
    └── popup.js           # Controller UI, komunikasi dengan background/content script
```

### 1.2 Detail Teknis Utama
- **Permissions (`manifest.json`):**
  - `permissions`: `["storage", "tabs", "downloads"]`
  - `host_permissions`: `["https://www.instagram.com/*"]`
  - `externally_connectable` (disiapkan untuk Tahap 2 agar bisa kirim langsung ke `http://localhost:3000/*` dan domain produksi).
- **Deteksi Sesi & Endpoint IG (`content.js` & `lib/ig-api.js`):**
  - Ambil `ds_user_id` dan `csrftoken` dari `document.cookie` pada tab `https://www.instagram.com/`.
  - Header wajib request internal IG: `x-ig-app-id: 936619743392459`, `x-csrftoken`, `x-requested-with: XMLHttpRequest`, `credentials: "include"`.
  - Endpoint profil: `/api/v1/users/{userId}/info/` (atau fallback web profile info) untuk mendapatkan `username`, `full_name`, `follower_count`, `following_count`.
  - Endpoint daftar akun:
    - Followers: `/api/v1/friendships/{userId}/followers/?count=50&max_id={nextMaxId}`
    - Following: `/api/v1/friendships/{userId}/following/?count=50&max_id={nextMaxId}`
- **Adaptive Rate-Limiting & State Machine (`lib/rate-limiter.js`):**
  - State: `IDLE` → `SCANNING_FOLLOWERS` → `COOLDOWN` → `SCANNING_FOLLOWING` → `COMPLETED` (dengan transisi `PAUSED` dan `RATE_LIMITED` / `ERROR`).
  - Parameter mode:
    - **Normal:** batch `50`, delay acak `2000–4000 ms`, cooldown `15–20 detik` setiap `450` akun.
    - **Safe:** batch `30`, delay acak `4000–7000 ms`, cooldown `25–35 detik` setiap `300` akun.
  - **Auto-Pause Guard:** jika status HTTP `429`, `401`, atau body mengandung `challenge_required` / `checkpoint_required`, langsung masuk state `PAUSED` dengan pesan peringatan jelas agar user tidak kehilangan progres yang sudah terambil.
  - Simpan checkpoint progres (`nextMaxId`, data sementara) di `chrome.storage.local` sehingga **Pause/Resume** tetap jalan walau popup ditutup.
- **UI Popup (`popup/`):**
  - Jika tab aktif bukan `instagram.com` → tampilkan tombol *"Buka Instagram"* dan status belum terhubung.
  - Jika terhubung → tampilkan `@username`, total followers/following, pilihan mode (*Safe* / *Normal*), tombol **Start / Pause / Resume / Stop**, progress bar + estimasi waktu.
  - Setelah `COMPLETED` → tampilkan 3 kartu ringkasan (*Not Following Back*, *Fans*, *Mutuals*) + tombol **Download Snapshot JSON**.

### 1.3 Verifikasi Milestone 1
- [ ] Load folder `extension/` via `chrome://extensions` (*Developer Mode → Load Unpacked*) tanpa error manifest.
- [ ] Buka `instagram.com`, pastikan popup mendeteksi `@username` dan jumlah followers/following dengan akurat.
- [ ] Uji **Start → Pause → Resume** saat scan berjalan.
- [ ] Uji scan sampai selesai dan verifikasi file `.json` yang di-download sesuai schema Snapshot `v1` di [PRD.md](./PRD.md#51-format-snapshot-json-v1).

---

## Milestone 2 — Next.js Dashboard MVP (`web/`)

**Target:** Web dashboard Next.js (App Router + TypeScript + Tailwind CSS) dengan penyimpanan lokal `IndexedDB` (`Dexie.js`), mampu menerima Snapshot JSON, menampilkan analisis hubungan saat ini, dan mengelola Whitelist.

### 2.1 Setup & Dependencies (`web/`)
- Inisialisasi: `npx create-next-app@latest web --typescript --tailwind --eslint --app --src-dir`
- Library utama:
  - `dexie` + `dexie-react-hooks` (IndexedDB reactive di React)
  - `lucide-react` (ikon UI)
  - `recharts` (grafik statistik — dipakai di Milestone 3)
  - `jszip` (parser ZIP IG — dipakai di Milestone 4)

### 2.2 Struktur File `web/src/`
```text
web/src/
├── app/
│   ├── layout.tsx               # Shell aplikasi (sidebar/navbar + account switcher)
│   ├── page.tsx                 # Overview Dashboard (KPI, ringkasan snapshot terakhir, quick import)
│   ├── relationships/page.tsx   # Tab: Not Following Back, Fans, Mutuals + Search/Filter/Sort
│   ├── history/page.tsx         # Riwayat Snapshot & Diff Tracer (Milestone 3)
│   ├── whitelist/page.tsx       # Manajemen akun yang di-whitelist
│   └── import/page.tsx          # Import Snapshot JSON / ZIP IG + Status Extension
├── lib/
│   ├── db.ts                    # Schema Dexie.js (snapshots, whitelist, settings)
│   ├── types.ts                 # TypeScript interfaces (SnapshotV1, IGUser, DiffResult)
│   ├── analyzer.ts              # Kalkulasi Not Following Back, Fans, Mutuals
│   ├── diff-engine.ts           # Engine perbandingan 2 snapshot (Milestone 3)
│   └── ig-zip-parser.ts         # Parser ZIP Export Resmi IG (Milestone 4)
└── components/
    ├── UserRow.tsx              # Komponen baris akun (avatar, username, badge verified, tombol IG & Whitelist)
    ├── SnapshotUploader.tsx     # Dropzone JSON / ZIP
    └── StatsCards.tsx           # Kartu KPI
```

### 2.3 Schema IndexedDB (`web/src/lib/db.ts`)
- `snapshots`: `++id, accountId, scannedAt, source` (menyimpan full `SnapshotV1`).
- `whitelist`: `++id, [accountId+targetKey], accountId, targetId, targetUsername, note, addedAt`.
- `settings`: `key, value` (akun aktif terakhir, preferensi filter, tema).

### 2.4 Verifikasi Milestone 2
- [ ] `npm run build` dan `npm run lint` lolos tanpa error TypeScript.
- [ ] Import file `snapshot.json` hasil Milestone 1 berhasil tersimpan ke IndexedDB dan tetap ada setelah refresh halaman.
- [ ] Daftar *Not Following Back*, *Fans*, dan *Mutuals* akurat, fitur search/filter/sort berjalan responsif.
- [ ] Menambahkan akun ke *Whitelist* langsung menyembunyikannya dari tab *Not Following Back* (dengan toggle *"Tampilkan Whitelist"*).

---

## Milestone 3 — Snapshot Diff Engine & Analytics (`web/`)

**Target:** Fitur inti **"Tracing Unfollowers"** bekerja akurat dengan membandingkan dua snapshot berbeda, termasuk deteksi perubahan username dan visualisasi grafik tren.

### 3.1 Algoritma Diff Engine (`web/src/lib/diff-engine.ts`)
Diberikan `oldSnapshot` dan `newSnapshot`:
1. **Penentuan Kunci Pencocokan:**
   - Jika kedua snapshot memiliki `user.id` valid (dari Extension) → cocokkan berdasarkan `id`.
   - Jika salah satu berasal dari ZIP Export IG (tanpa `id`) → fallback cocokkan berdasarkan `username.toLowerCase()`.
2. **Klasifikasi Perubahan Followers:**
   - **New Unfollowers:** Ada di `old.followers`, tidak ada di `new.followers`.
   - **New Followers:** Tidak ada di `old.followers`, ada di `new.followers`.
   - **Username Changes:** `id` ada di `old` dan `new`, tetapi `old.username !== new.username` (ditampilkan di bagian khusus: `@lama → @baru`, **tidak** dianggap unfollower).
3. **Klasifikasi Perubahan Following:**
   - **You Unfollowed:** Ada di `old.following`, hilang di `new.following`.
   - **You Followed:** Baru muncul di `new.following`.

### 3.2 UI History & Export (`web/src/app/history/page.tsx`)
- Pemilih pasangan snapshot (*Snapshot A* vs *Snapshot B*, default: 2 snapshot terbaru).
- Tab hasil diff: **Baru Unfollow**, **Follower Baru**, **Ganti Username**, **Kamu Unfollow**.
- Grafik garis (`Recharts`) menampilkan tren jumlah *Followers*, *Following*, dan rasio dari seluruh snapshot yang tersimpan.
- Tombol **Export CSV** untuk mengunduh daftar *Not Following Back* atau *New Unfollowers*.

### 3.3 Verifikasi Milestone 3
- [ ] Unit test (atau skenario uji dengan 2 mock JSON) memverifikasi:
  - Akun yang hilang terdeteksi di *New Unfollowers*.
  - Akun dengan `id` sama tapi `username` beda terdeteksi di *Username Changes* (bukan *New Unfollowers*).
  - Fallback pencocokan via `username` berjalan jika `id` kosong.
- [ ] Grafik tren merender dengan benar untuk ≥ 2 snapshot dan menampilkan *empty state* informatif jika baru ada 1 snapshot.

---

## Milestone 4 — Hybrid ZIP Upload, Integrasi Extension ↔ Web & Public Polish

**Target:** Web siap dipakai publik (termasuk pengguna tanpa Extension / pengguna HP) dan integrasi 1-klik dari Chrome Extension ke Next.js Dashboard berjalan mulus.

### 4.1 Integrasi 1-Klik Extension → Next.js Web
- Tambahkan *content bridge* atau `externally_connectable` pada `extension/manifest.json` untuk origin Next.js (`http://localhost:3000/*` + domain produksi).
- Di Popup Extension, tombol **"Buka di Dashboard"** membuka tab `/import?from=extension` dan mengirimkan payload `SnapshotV1` langsung ke Next.js, yang otomatis menyimpannya ke IndexedDB dan redirect ke halaman hasil.

### 4.2 Parser ZIP Export Resmi IG (`web/src/lib/ig-zip-parser.ts`)
- Menggunakan `JSZip` sepenuhnya di browser (zero upload ke server).
- Mendeteksi struktur folder standar Meta Export:
  - `connections/followers_and_following/followers_1.json` (dan `followers_2.json`, dst. jika dipecah oleh IG).
  - `connections/followers_and_following/following.json`.
- Menormalisasi ke format `SnapshotV1` (`source: "ig-export-zip"`, `id: ""`, `username` dari `string_list_data[0].value`).

### 4.3 Public Polish
- Halaman panduan bergambar/step-by-step cara:
  1. Menggunakan Chrome Extension.
  2. Download data JSON resmi dari Meta Accounts Center (untuk pengguna HP / akun besar).
- Banner transparansi privasi (*"100% diproses lokal di browser Anda"*).
- Pengujian tampilan responsif desktop & mobile, lalu persiapan deploy `web/` ke Vercel.

### 4.4 Verifikasi Milestone 4
- [ ] Klik **"Buka di Dashboard"** dari Chrome Extension langsung memuat snapshot baru di Next.js tanpa perlu download/upload manual.
- [ ] Upload file `.zip` asli (atau struktur mock `.zip` Meta Export) berhasil diparsing dan masuk ke IndexedDB dengan format `SnapshotV1`.
- [ ] Build produksi (`npm run build`) sukses tanpa warning/error.

---

## Catatan Risiko & Keputusan Terbuka
1. **Stabilitas Endpoint Internal IG:** Instagram sewaktu-waktu dapat mengubah struktur field JSON atau header pada `/api/v1/friendships/`. Semua logika fetch diisolasi di `extension/lib/ig-api.js` agar perbaikan cukup di satu file.
2. **Batas Ukuran Penyimpanan:** Untuk akun dengan puluhan ribu followers, 1 snapshot berukuran ~2–5 MB JSON; `IndexedDB` aman menampung ratusan MB, namun di fase publik bisa ditambahkan tombol *"Hapus Snapshot Lama"* untuk manajemen storage.
