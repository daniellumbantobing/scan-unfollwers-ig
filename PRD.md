# Product Requirements Document (PRD)
## IG Unfollower & Relationship Tracer

- **Status:** Draft v1.0
- **Tanggal:** 22 Desember 2026
- **Target Awal:** Pemakaian Pribadi → Siap Dikembangkan untuk Publik
- **Pendekatan Pembangunan:** Chrome Extension dulu (Tahap 1), lalu Next.js Web Dashboard (Tahap 2)

---

## 1. Ringkasan Produk

**IG Unfollower & Relationship Tracer** adalah aplikasi web dan ekstensi browser untuk melacak hubungan *followers* dan *following* akun Instagram secara aman tanpa meminta password pengguna.

Berbeda dengan aplikasi sejenis yang hanya menampilkan akun yang tidak *follow back* saat ini, produk ini mendukung **Snapshot & History Tracking** sehingga pengguna bisa mengetahui dengan akurat **siapa yang baru saja unfollow**, **siapa follower baru**, serta **siapa yang mengganti username**.

### Prinsip Utama Produk
1. **Privacy-First:** Tidak pernah meminta password Instagram. Semua data diproses dan disimpan secara lokal di browser pengguna (*client-side*).
2. **Account-Safe (Read-Only):** Tidak melakukan *auto-unfollow* massal. Pengambilan data menggunakan jeda manusiawi (*adaptive rate-limiting*) untuk meminimalkan risiko *action block* atau *rate-limit* dari Instagram.
3. **Hybrid Data Source:** Mendukung pengambilan data praktis lewat **Chrome Extension** sekaligus *fallback* super aman lewat **Upload ZIP Export Resmi Instagram** (sangat penting saat nanti dibuka untuk publik).

---

## 2. Target Pengguna & Use Cases

| Fase | Target Pengguna | Kebutuhan Utama |
| :--- | :--- | :--- |
| **Fase 1 (Pribadi)** | Pemilik akun di desktop (Chrome) | Cek cepat siapa yang tidak follback & melacak siapa yang baru unfollow dari minggu ke minggu. |
| **Fase 2 (Publik)** | Pengguna umum IG (desktop & mobile) | Alat gratis yang aman, transparan, tanpa login IG, dengan tampilan rapi untuk bersih-bersih *following* dan memantau pertumbuhan akun. |

---

## 3. Arsitektur Sistem

Aplikasi dibagi menjadi dua modul utama dalam satu repositori (`extension/` dan `web/`) yang berkomunikasi menggunakan **kontrak format Snapshot JSON yang seragam**.

```mermaid
flowchart LR
    A["Chrome Extension (Manifest V3)"] -->|JSON Snapshot| C["Next.js Web Dashboard"]
    B["Upload ZIP Export IG (Fallback)"] -->|Parse Client-Side via JSZip| C
    C --> D["IndexedDB (Dexie.js) - Riwayat Snapshot Lokal"]
    D --> E["Diff Engine: Unfollowers Baru, Followers Baru, Ganti Username"]
    D --> F["Analisis: Not Follback, Fans, Mutuals, Whitelist, Statistik"]
```

### Struktur Direktori Rencana
```text
scan-unfllowers-ig/
├── PRD.md
├── extension/          # Chrome Extension (Manifest V3) - Tahap 1
└── web/                # Next.js (App Router) Dashboard - Tahap 2
```

---

## 4. Spesifikasi Fitur

### 4.1 Tahap 1 — Chrome Extension (Prioritas Utama)
Berjalan pada domain `instagram.com` menggunakan sesi login browser yang sudah aktif.

- **Deteksi Akun Otomatis**
  - Membaca sesi aktif (`ds_user_id` & `csrftoken`) tanpa meminta kredensial login.
  - Menampilkan `@username`, foto profil, total *followers*, dan total *following* akun yang terdeteksi.
- **Scanner Followers & Following**
  - Mengambil daftar *followers* dan *following* secara bertahap (pagination) langsung dari konteks tab `instagram.com`.
  - Menyimpan `id` unik (`pk`), `username`, `fullName`, `isVerified`, dan `avatarUrl`.
- **Adaptive Rate-Limiting (Keamanan Akun)**
  - Ukuran batch kecil (~50 akun per request).
  - Jeda acak (*jitter*) antar request (misal 2–4 detik pada mode *Normal*, 4–7 detik pada mode *Safe*).
  - **Auto-Cooldown:** Jeda istirahat otomatis (15–25 detik) setiap ~400–500 akun yang terambil.
  - **Auto-Pause on Warning:** Otomatis berhenti dan memberi notifikasi jika Instagram mengembalikan HTTP `429 (Too Many Requests)` atau respon `challenge_required`.
- **Kontrol & Progress Real-Time**
  - Pilihan mode kecepatan (*Safe* / *Normal*).
  - Tombol **Start**, **Pause / Resume**, dan **Stop**.
  - Progress bar, jumlah akun terambil, dan estimasi sisa waktu.
- **Output Sementara & Integrasi Web**
  - Ringkasan cepat langsung di popup (*Not Following Back*, *Fans*, *Mutuals*).
  - Tombol **Export Snapshot (.json)**.
  - Tombol **Kirim ke Dashboard Next.js** (diaktifkan saat Tahap 2 siap).

---

### 4.2 Tahap 2 — Next.js Web Dashboard
Aplikasi web responsif untuk analisis mendalam dan pelacakan histori.

- **Manajemen Snapshot & Integrasi Data**
  - Menerima data otomatis dari Chrome Extension.
  - Mendukung import manual file `.json` hasil export extension.
  - Mendukung drag-and-drop file `.zip` export resmi dari Meta Accounts Center (diproses 100% di browser dengan `JSZip`).
- **Analisis Hubungan Saat Ini (Current Snapshot)**
  - **Not Following Back:** Akun yang kita follow, tetapi tidak follow balik.
  - **Fans (Not Followed Back):** Akun yang follow kita, tetapi belum kita follow balik.
  - **Mutuals:** Akun yang saling follow.
  - Pencarian (`search`), filter (misal sembunyikan akun *verified* / *whitelist*), pengurutan (`sort`), dan tombol langsung membuka `https://instagram.com/<username>`.
- **Unfollower Tracer (Snapshot Diff Engine)**
  - Membandingkan dua snapshot (default: Snapshot Terbaru vs Snapshot Sebelumnya, atau pilih rentang tanggal manual).
  - Menampilkan daftar:
    - **New Unfollowers:** Ada di `followers` lama, hilang di `followers` baru.
    - **New Followers:** Tidak ada di `followers` lama, muncul di `followers` baru.
    - **Username Changes:** `id` (`pk`) sama, tetapi `username` berubah (mencegah *false positive* dianggap unfollow).
    - **Recently Unfollowed by You:** Perubahan pada daftar `following`.
- **Whitelist / Safe List**
  - Pengguna bisa menandai akun tertentu (artis, brand, teman dekat) agar dikecualikan dari daftar *Not Following Back*.
- **Statistik & Export**
  - Grafik tren jumlah *followers*, *following*, dan rasio dari waktu ke waktu.
  - Export daftar hasil filter ke **CSV** atau **JSON**.

---

### 4.3 Tahap 3 — Skalabilitas Publik (Opsional / Masa Depan)
- **Multi-Account Support:** Kelola riwayat snapshot untuk lebih dari satu akun IG di dashboard yang sama.
- **Panduan Interaktif:** Tutorial visual cara pakai Extension dan cara download ZIP resmi dari IG.
- **Opsional Cloud Sync (Supabase):** Login opsional untuk sinkronisasi histori snapshot dan whitelist antar perangkat.

---

## 5. Kontrak Data (Data Schema)

### 5.1 Format Snapshot JSON (`v1`)
Format baku yang dihasilkan baik oleh Chrome Extension maupun parser ZIP IG:

```json
{
  "version": 1,
  "scannedAt": "2026-12-22T08:15:00.000Z",
  "source": "chrome-extension",
  "account": {
    "id": "12345678",
    "username": "nama_akun",
    "fullName": "Nama Akun",
    "followersCount": 1250,
    "followingCount": 840
  },
  "followers": [
    {
      "id": "999001",
      "username": "budi",
      "fullName": "Budi Santoso",
      "isVerified": false,
      "avatarUrl": "https://..."
    }
  ],
  "following": [
    {
      "id": "999002",
      "username": "andi",
      "fullName": "Andi Pratama",
      "isVerified": false,
      "avatarUrl": "https://..."
    }
  ]
}
```

> **Catatan:** Untuk data yang berasal dari *Upload ZIP Export Resmi IG* (yang tidak menyertakan `id`/`pk`), pencocokan *diff* akan otomatis menggunakan `username` (lowercase) sebagai fallback key.

### 5.2 Penyimpanan Lokal (`IndexedDB`)
- `snapshots`: Menyimpan riwayat lengkap snapshot per `account.id` dan `scannedAt`.
- `whitelist`: Menyimpan daftar `{ accountId, targetId, targetUsername, note, addedAt }`.
- `settings`: Preferensi tampilan, tema, dan mode rate-limit default.

---

## 6. Keamanan, Privasi & Mitigasi Risiko

| Risiko | Dampak | Mitigasi |
| :--- | :--- | :--- |
| Rate-limit / Action Block dari IG | Akun sementara dibatasi atau diminta verifikasi | Adaptive delay (*jitter*), auto-cooldown per 400–500 akun, auto-pause pada HTTP `429`/`challenge`, dan tidak ada fitur auto-unfollow. |
| Perubahan Endpoint Internal IG | Scanner extension gagal mengambil data | Pisahkan modul *IG API fetcher* di satu file khusus agar mudah diperbarui; sediakan *Upload ZIP* sebagai fallback permanen. |
| Kekhawatiran Privasi Pengguna | Pengguna ragu memakai aplikasi | 100% pemrosesan lokal di browser, tanpa server perantara di MVP, tanpa permintaan password IG. |

---

## 7. Tech Stack

- **Chrome Extension (`extension/`):** Manifest V3, JavaScript/TypeScript, HTML/CSS modern.
- **Web Dashboard (`web/`):**
  - Framework: **Next.js (App Router)** + **TypeScript**
  - Styling: **Tailwind CSS**
  - Local Database: **IndexedDB** via **Dexie.js**
  - ZIP Parsing: **JSZip**
  - Visualisasi Grafik: **Recharts**

---

## 8. Roadmap & Milestones

1. **Milestone 1 — Chrome Extension MVP**
   - Setup Manifest V3, deteksi akun aktif, fetcher followers & following dengan *adaptive rate-limiting*, UI popup + progress bar + Pause/Resume, dan export JSON Snapshot.
2. **Milestone 2 — Next.js Dashboard MVP**
   - Setup proyek Next.js, penyimpanan IndexedDB, terima data dari Extension & import JSON, halaman analisis (*Not Following Back*, *Fans*, *Mutuals*, Search/Filter, Whitelist).
3. **Milestone 3 — Snapshot Diff & Analytics**
   - Engine perbandingan 2 snapshot (*New Unfollowers*, *New Followers*, *Username Changes*) dan grafik histori pertumbuhan akun.
4. **Milestone 4 — Public-Ready Polish**
   - Fitur drag-and-drop Upload ZIP Export Resmi IG, panduan pengguna, responsive mobile UI, dan deployment (Vercel).

---

## 9. Kriteria Keberhasilan (Acceptance Criteria MVP)

- [ ] Extension mampu mengambil 100% daftar *followers* & *following* akun uji tanpa memicu *rate-limit* / *logout* dari Instagram.
- [ ] Fitur Pause/Resume dan Auto-Pause saat terjadi error `429` berjalan dengan baik.
- [ ] Data JSON dari Extension bisa langsung dimuat di Next.js Dashboard dan tersimpan permanen di `IndexedDB`.
- [ ] Dashboard mampu menampilkan daftar *Not Following Back*, *Fans*, *Mutuals*, dan membandingkan minimal 2 snapshot untuk mendeteksi *New Unfollowers* secara akurat.
