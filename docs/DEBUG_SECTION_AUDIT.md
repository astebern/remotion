# Audit Section Debug / Developer-Only pada UI ReMotion

Hasil audit seluruh halaman web ReMotion untuk menemukan section yang bersifat debugging dan **seharusnya tidak ditampilkan ke pengguna akhir** (pasien / fisioterapis).

> [!IMPORTANT]
> Halaman **Progress.tsx** sudah bersih — tidak ditemukan section debug.

---

## Session.tsx — 6 Section Debug

| # | Section | Baris | Isi | Rekomendasi |
|---|---------|-------|-----|-------------|
| 1 | **Debug Data IMU** | 1463–1541 | Raw ax/ay/az, gx/gy/gz, pitch/roll, rep count, motion status | 🔴 Hapus |
| 2 | **IMU Hardware / Koneksi ESP32** | 1671–1841 | Input IP ESP32, Connect/Disconnect, Set Baseline, status WebSocket, packet counters | 🟡 Sembunyikan (tetap perlu untuk developer) |
| 3 | **Prosesor WebSocket** | 1770–1812 | processedCount, postedCount, ignoredCount, latest processed summary | 🔴 Hapus |
| 4 | **Fallback Demo IMU** | 1814–1841 | Tombol "Simulasi IMU 3 Repetisi" untuk injeksi data palsu | 🔴 Hapus |
| 5 | **Status Validasi Latihan IMU** | 1842–1901 | Tabel checklist status hardware per exercise type | 🔴 Hapus |
| 6 | **Info Prosesor IMU** | 1902–1935 | Deskripsi teknis pipeline prosesor (complementary filter, threshold, dsb.) | 🔴 Hapus |

### Detail:
- **Debug Data IMU**: Label-nya sendiri mengandung kata "Debug". Menampilkan telemetri sensor mentah (`ax: 0.0400`, `gy: 0.120000`) plus catatan developer *"Jika angka akselerasi/gyro berubah tetapi repetisi tetap 0, kemungkinan threshold..."*
- **Koneksi ESP32**: Berisi konsep teknis ("WebSocket port 81", "Serial Monitor", "IP ESP32") yang tidak relevan untuk pasien. Tombol Set Baseline mungkin berguna tapi perlu disederhanakan.
- **Fallback Demo IMU**: Tombol untuk mengirim data sensor palsu ke backend — murni tool testing developer.
- **Status Validasi**: Checklist development seperti *"Firmware & prosesor siap"* vs *"Menunggu validasi hardware"*.
- **Info Prosesor**: Paragraf arsitektur teknis tentang complementary filter dan streaming rate 20 Hz.

---

## Dashboard.tsx — 4 Section Debug

| # | Section | Baris | Isi | Rekomendasi |
|---|---------|-------|-----|-------------|
| 1 | **Mode Data** badge | 764–817 | "Mode Backend" / "Mode Mock" indicator + penjelasan teknis | 🔴 Hapus |
| 2 | **Sumber Data Aktif** | 823–873 | Badge status sensor (live/baseline/demo/pending/missing) | 🔴 Hapus |
| 3 | **Penjelasan teknis** | 840–852 | Paragraf tentang MediaPipe, IMU baseline, sensor fusion | 🔴 Hapus |
| 4 | **Record count** | ~875–880 | *"Backend menyimpan X catatan sensor."* | 🔴 Hapus |

### Detail:
- **Mode Data**: Pasien tidak perlu tahu apakah app pakai "FastAPI backend" atau "mock data".
- **Sumber Data Aktif**: State seperti `live`, `baseline`, `demo`, `pending` adalah terminologi internal sensor fusion.

---

## Results.tsx — 4 Section Debug

| # | Section | Baris | Isi | Rekomendasi |
|---|---------|-------|-----|-------------|
| 1 | **Sumber Data** | 630–680 | Badge status IMU/Posture/Finger Extension (live/baseline/demo) | 🔴 Hapus |
| 2 | **Rincian Skor** | 700–760 | Skor komponen individual (repetition_score, rom_score, extension_score, posture_score) | 🟡 Sederhanakan |
| 3 | **Kepercayaan Hasil** | ~780–810 | Badge "high/medium/low" confidence + penjelasan kalkulasi | 🔴 Hapus |
| 4 | **Penjelasan teknis** | ~730–745 | *"Repetisi dan ROM membutuhkan data sensor IMU..."* | 🔴 Hapus |

### Detail:
- **Kepercayaan Hasil**: Memberitahu pasien bahwa hasil mereka "medium confidence karena sensor pakai baseline data" itu membingungkan.
- **Rincian Skor**: Konsepnya bisa berguna, tapi menampilkan "Extension Score: null" jelas bukan untuk pengguna akhir.

---

## Exercises.tsx — 1 Section Minor

| # | Section | Baris | Isi | Rekomendasi |
|---|---------|-------|-----|-------------|
| 1 | **Mode sensor** badge | 200–213 | Label teknis "imu" / "flex_sensor" pada kartu latihan | 🟡 Ganti ke nama ramah pengguna |

---

## Ringkasan

| Halaman | Section Debug | Severity |
|---------|-------------|----------|
| Session.tsx | 6 | 🔴 Terbanyak |
| Dashboard.tsx | 4 | 🟠 Banyak |
| Results.tsx | 4 | 🟠 Banyak |
| Exercises.tsx | 1 (minor) | 🟡 Sedikit |
| Progress.tsx | 0 | ✅ Bersih |

> [!TIP]
> Section yang ditandai 🟡 (Sembunyikan/Sederhanakan) sebaiknya tetap ada di kode tapi disembunyikan di balik toggle "Mode Developer" atau dihapus dari tampilan default.
