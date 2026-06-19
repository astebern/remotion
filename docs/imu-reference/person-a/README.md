# ReMotion IMU - Integrasi ESP32 ke Full-Stack Dashboard

Dokumen ini berisi semua konteks yang dibutuhkan untuk memindahkan logika pengolahan data IMU (dari ESP32) ke dalam *full-stack dashboard* yang baru. Anda akan menemukan struktur data JSON dari ESP32, arsitektur pemrosesan data di *client-side* (browser), dan panduan langkah demi langkah (khususnya untuk *AI Vibecoding*) dalam menyalin logika kalkulasi dari `index.html`.

---

## 1. Arsitektur Komunikasi

- **Perangkat Keras:** ESP32 yang terhubung ke sensor MPU6050 (I2C bus) dan layar OLED.
- **Koneksi:** ESP32 bertindak sebagai WebSocket server pada port `81`. Dashboard terhubung via WebSocket (`ws://<IP_ESP32>:81`). *(Catatan: Di versi `arduinoIDE.cpp` sebelumnya data dikirim lewat Serial, tetapi antarmuka pengolah sekarang sudah berbasis WebSocket).*
- **Frekuensi Data:** ESP32 mengirimkan data sensor (Raw IMU) pada interval tertentu (diatur pada 20 Hz / setiap 50 ms).

---

## 2. Struktur Data JSON dari ESP32

Data yang dikirimkan oleh ESP32 (lewat WebSocket) berwujud *stringified JSON*. Terdapat dua jenis JSON berdasarkan `source`-nya:

### A. System Status (Notifikasi)
Digunakan saat inisialisasi awal perangkat (apakah MPU/OLED gagal atau berhasil berjalan).
```json
{
  "source": "system",
  "status": "raw_stream_ready" // status lain: "oled_failed", "mpu_failed"
}
```

### B. IMU Raw Data (Data Sensor)
Ini adalah data utama yang dikirim secara terus-menerus (20 kali per detik). Di dashboard, data inilah yang diparsing.
```json
{
  "source": "imu_raw",
  "timestamp_ms": 123456,
  "ax": 0.0520,         // Akselerometer X (g)
  "ay": -0.0120,        // Akselerometer Y (g)
  "az": 9.8100,         // Akselerometer Z (g)
  "gx": 0.001234,       // Gyroscope X (rad/s)
  "gy": -0.005678,      // Gyroscope Y (rad/s)
  "gz": 0.000123,       // Gyroscope Z (rad/s)
  "temperature": 36.50  // Suhu sensor (Celcius)
}
```

---

## 3. Alur Pemrosesan IMU (Pipeline)

Data Raw yang ditangkap harus melalui beberapa tahap *matematika dan filter* di browser sebelum menjadi "Hitungan Repetisi" (Rep Counter). Berikut tahapannya:

1. **Parse JSON**: Terima pesan WebSocket, `JSON.parse(event.data)`.
2. **Kalkulasi Angle (Akselerometer)**:
   Gunakan fungsi `Math.atan2` untuk mencari `accPitch` dan `accRoll`.
3. **Filter Komplementer (Complementary Filter)**:
   Menggabungkan angle akselerometer dengan integrasi Gyroscope (`gx`, `gy` dikali `dt` atau selisih waktu dari timestamp sebelumnya). Ini menghasilkan `pitch` dan `roll` yang lebih halus dan stabil.
4. **Baseline Subtraction**:
   Nilai `pitch` dan `roll` dikurangi dengan `baselinePitch` dan `baselineRoll` (yang diambil ketika pengguna menekan tombol "Set Baseline" saat posisi awal statis). Hasilnya disebut `deltaPitch` dan `deltaRoll`.
5. **Ekstraksi Sinyal Spesifik Latihan**:
   Berdasarkan jenis latihan (misal: "Front Raise" fokus di Pitch, "Side Raise" fokus di Roll), ambil sinyal yang relevan (`deltaPitch` atau `deltaRoll`).
6. **Signal Smoothing (Deadband & Filter)**:
   Sinyal dilewatkan pada *Low-pass filter* atau *deadband* untuk menghilangkan *noise* / getaran mikroskopik tangan.
7. **Repetition State Machine**:
   Memeriksa apakah sinyal naik melewati batas awal (Start Threshold), mencapai puncak (Peak Threshold), dan kembali ke posisi semula (Return Threshold) dengan durasi waktu yang masuk akal.

---

## 4. Panduan Vibecoding untuk Integrasi AI

Untuk AI *full-stack developer*, berikan instruksi step-by-step berikut untuk memindahkan logika dari `index.html` lama ke *codebase* baru (misal: React/Vue/Svelte):

### Step 1: Pindahkan Konfigurasi "DEFAULT_EXERCISES"
- Cari array `DEFAULT_EXERCISES` di `index.html`.
- Ekspor config ini ke dalam satu file tersendiri, misalnya `config/exercises.js`. Konfigurasi ini menyimpan properti setiap gerakan olahraga (contoh: *threshold* naik, *threshold* puncak, rasio pergerakan, dan sumbu utama).

### Step 2: Pindahkan Global State & Variabel
- Di `index.html`, ada banyak variabel let global di bawah komentar `// State` (seperti `pitch`, `roll`, `baselinePitch`, `repState`, `repCount`, dsb).
- Pindahkan ini ke state management yang digunakan (React `useState`/`useRef`, Vue `ref`, atau Pinia/Redux). **Saran:** Gunakan `useRef` atau variabel *mutable* non-reaktif untuk menampung aliran data sensor berkecepatan tinggi agar tidak memicu re-render UI berlebihan (60Hz re-render bisa merusak performa *browser*).

### Step 3: Implementasi WebSocket Hook / Service
- Buat *Class* atau *Hook* (seperti `useIMUWebSocket`) yang menghubungkan UI ke `ws://[IP_ESP32]:81`.
- Dalam event `onmessage`, *parse* JSON-nya. Jika `source === "imu_raw"`, teruskan nilainya ke fungsi kalkulasi utama (analog dengan `processRawImu` pada `index.html`).

### Step 4: Migrasi Fungsi Matematika Inti
Salin fungsi-fungsi perhitungan ini mentah-mentah ke *utility file* (contoh: `utils/imuMath.js`):
- `calculateAccelAngles(ax, ay, az)`
- Blok kode **Complementary Filter** di dalam `processRawImu` (yang melibatkan `alpha`, `gyroOffsetX/Y/Z`).
- `getExerciseSignal(...)`
- `getFilteredSignal(...)`

### Step 5: Migrasi State Machine Repetisi
- Salin fungsi `updateRepLogic(signal, timestampMs)`. Ini adalah detak jantung dari algoritma.
- Fungsi ini mengelola fase pergerakan olahraga: `IDLE -> START -> PEAK -> RETURN -> IDLE`.
- Perhatikan bagaimana `repCount` bertambah saat fase kembali ke `IDLE`, dan fungsi `addLog(...)` dipanggil. Hubungkan *event* rep berhasil ke notifikasi / *toast* / elemen UI dari *framework* yang Anda gunakan.

### Step 6: Tombol Kontrol (Session Control)
Pastikan UI memiliki *binding* ke fungsi berikut:
- **Set Baseline:** Menyimpan `pitch` dan `roll` saat ini menjadi `baselinePitch` dan `baselineRoll`.
- **Calibrate Gyro:** Mengumpulkan *sample* gyro (diam statis) untuk menghitung `gyroOffset`.
- **Toggle Session (Start/Stop):** Boolean untuk mengizinkan atau mengabaikan masuknya data ke fungsi pemrosesan.

### Step 7: Optimasi Rendering Grafik (Opsional tapi Penting)
- Jika versi *full-stack* menggunakan grafik (Chart.js / Recharts / Canvas), jangan kirim setiap data dari WebSocket (20Hz) langsung ke *state* grafik. Gunakan teknik *throttling* atau *requestAnimationFrame* untuk proses merender grafik di layer yang terpisah agar web tidak *lag*.

Dengan langkah-langkah di atas, pemindahan algoritma dari versi *Vanilla JS / HTML* menjadi aplikasi Web Modern akan berjalan mulus dan minim *bugs*.
