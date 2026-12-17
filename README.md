# E-Voting PILKETOS SMA Nusaputera Semarang (Nuxt.js)

Aplikasi E-Voting Pemilihan Ketua & Wakil Ketua OSIS (PILKETOS) SMA Nusaputera Semarang berbasis **Nuxt 3 + Vue 3 + Tailwind CSS v4**, menggunakan **Google Sheets** sebagai database ringan dan **Google Drive** sebagai penyimpanan foto pasangan calon, serta siap di-deploy ke **Vercel**.

## Fitur Utama

- **Publik (`/`, `/quick-count`, `/rekomendasi`):**
  - Beranda profil pasangan calon, modal visi/misi/program kerja/video YouTube & Vimeo yang tervalidasi, dan forum Tanya Jawab Paslon dengan filter kata terlarang.
  - Quick Count real-time dengan Chart.js (batang & doughnut), auto-refresh berkala, leaderboard partisipasi kelas, Pohon Harapan Siswa + fitur dukungan (`❤️`), dan modal pengumuman pemenang.
  - Kuis Rekomendasi 5 pertanyaan dinamis yang dibangun langsung dari data paslon.
- **Pemilih (`/masuk`, `/masuk/qr/[token]`, `/daftar`, `/bilik-suara`):**
  - Login token 16-karakter atau scan QR Code langsung.
  - Pendaftaran mandiri (`/daftar`) yang dapat diaktifkan/nonaktifkan oleh panitia.
  - Surat suara digital interaktif dengan konfirmasi SweetAlert2, audio Web Audio API, animasi confetti, tanda bukti pilih dengan kode verifikasi konsisten, dan formulir Pohon Harapan.
- **Portal Paslon (`/kandidat/login`, `/kandidat/dashboard`):**
  - Edit profil, motto, slogan, warna, link video, unggah foto (otomatis dikompresi di browser lalu disimpan ke Google Drive), pratinjau kartu, jawab pertanyaan siswa, dan ubah password.
- **Panel Admin & Panitia (`/admin/login`, `/admin/dashboard`, `/admin/candidates`, `/admin/voters`, `/admin/wishes`, `/admin/recap`, `/admin/settings`):**
  - Kontrol cepat buka/tutup pemilihan & pendaftaran mandiri.
  - CRUD Pasangan Calon + upload foto ke Google Drive.
  - Pengelolaan DPT lengkap: tambah/edit/hapus, Ban/Unban, Annul Vote, generator kuota kelas & 100 token batch, impor `.xlsx`/`.csv`/Copy-Paste Excel, ekspor `.xlsx` & template `.xlsx`/`.csv`, serta cetak kartu token + QR Code lokal (tanpa mengirim token ke layanan eksternal).
  - Moderasi Pohon Harapan, filter kata terlarang Q&A, Reset Kotak Suara bersih, dan Berita Acara Rekapitulasi siap cetak / PDF.

## Persyaratan Lingkungan

- **Node.js `>= 20.x`** (di mesin pengembangan ini tersedia di `C:\Users\Customer\.nodejs20\node.exe`).
- Google Cloud Service Account dengan **Google Sheets API** dan **Google Drive API** aktif, serta akses **Editor** pada Spreadsheet & Folder Drive target.

## Menjalankan Secara Lokal

```powershell
$env:PATH = "C:\Users\Customer\.nodejs20;$env:PATH"
npm install
npm run dev
```

Buka `http://localhost:3000`.

## Variabel Lingkungan (`.env` & Vercel)

Lihat `.env.example`:
- `GOOGLE_SPREADSHEET_ID`
- `GOOGLE_DRIVE_FOLDER_ID`
- `GOOGLE_DRIVE_UPLOAD_BRIDGE_URL` *(Web App URL dari `scripts/google-drive-bridge.gs` agar upload foto memakai kuota Drive pemilik)*
- `GOOGLE_DRIVE_UPLOAD_BRIDGE_SECRET` *(harus sama dengan `BRIDGE_SECRET` di Apps Script)*
- `GOOGLE_SERVICE_ACCOUNT_EMAIL`
- `GOOGLE_PRIVATE_KEY`
- `AUTH_SESSION_SECRET`

## Deploy ke Vercel

1. Push proyek ini ke repository GitHub/GitLab/Bitbucket (pastikan `.env` dan file `*.json` Service Account **tidak** ikut ter-commit; keduanya sudah tercakup di `.gitignore`).
2. Import repository di dashboard Vercel (Framework Preset: **Nuxt.js**).
3. Tambahkan kelima variabel lingkungan di atas ke **Project Settings → Environment Variables**.
4. Deploy.
