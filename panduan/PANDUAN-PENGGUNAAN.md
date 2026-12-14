# Panduan Penggunaan Lengkap — OTW Supply
**Sistem Distribusi Bahan Baku B2B · PT. OTW Maju Bersama × 15 Mitra UMKM Tahu Go! Surabaya**

- **Link Online (Publik):** https://otw-supply.vercel.app
- **Offline (Lokal):** klik dua kali `../index.html` langsung di Chrome, Edge, atau Firefox.

---

## 1. Gambaran Umum & Tujuan Sistem

**OTW Supply** adalah website *Business-to-Business* (B2B) khusus yang menghubungkan gudang distribusi **PT. OTW Maju Bersama** (Depo Surabaya — Jl. Nginden Semolo No.90) dengan **15 outlet mitra franchise UMKM Tahu Go! di Surabaya**.

Fitur inti yang disediakan:
1. **Pemesanan & Validasi Stok Real-Time:** mencegah salah jumlah pesan dan bentrok stok antar outlet.
2. **Manajemen Kedaluwarsa (*Expired*) & Metode FEFO (*First Expired, First Out*):** bahan segar seperti tahu putih mentah (masa simpan 2 hari) dan cabai rawit (3 hari) dikelola per kode batch; stok terdekat expired otomatis keluar duluan, dan stok kadaluwarsa otomatis diblokir dari katalog.
3. **Jadwal Pengambilan Barang & Pengantaran Armada:** mengatur sesi ambil di Depo Surabaya (*Pagi / Siang / Sore*, maks. 5 outlet/sesi) serta rute armada per zona Surabaya.
4. **Alarm Sistem Otomatis:** memantau 3 pemicu (**Stok Menipis/Habis**, **Bahan Segera/Sudah Expired**, **Jadwal Pengambilan Dekat/Terlewat**) dengan tampilan peringatan visual & bunyi audio (Web Audio API).
5. **Pembatasan Hak Akses 4 Peran (RBAC):** memisahkan akses dan privasi data antara **Mitra Reseller**, **Admin Operasional**, **Petugas Gudang**, dan **Manajemen**.

---

## 2. Daftar Kredensial Akun & Matriks Hak Akses

### A. Akun Internal PT. OTW Maju Bersama
| Peran | Nama Akun | Email | Kata Sandi | Wewenang Utama |
|---|---|---|---|---|
| **Admin Operasional** | Sinta Permata | `admin@otwmajubersama.id` | `admin123` | Katalog & harga jual, konfirmasi & reservasi FEFO, batal pesanan, 15 mitra, laporan/CSV, reset simulasi |
| **Petugas Gudang Depo** | Eko Santoso | `gudang@otwmajubersama.id` | `gudang123` | Barang masuk/keluar, batch FEFO & musnahkan expired, tandai siap & check-in serah terima jadwal, simulasi alarm |
| **Manajer Operasional** | Budi Hartono | `manajemen@otwmajubersama.id` | `manajemen123` | Mode pantau (**Read-Only**): dashboard, stok gudang, 15 mitra, alarm, ekspor CSV & cetak laporan |

### B. Akun 15 Mitra UMKM Tahu Go! Surabaya
| Kode | Nama Outlet | Kecamatan / Zona | PIN Outlet |
|---|---|---|:---:|
| `TG-01` | Tahu Go UPN | Kec. Rungkut (Surabaya Timur) | `1001` |
| `TG-02` | Tahu Go! Pandugo | Kec. Rungkut (Surabaya Timur) | `1002` |
| `TG-03` | TAHU GO! Depo Surabaya | Kec. Sukolilo (Surabaya Timur) | `1003` |
| `TG-04` | Tahu Go! Pucang Anom - Surabaya | Kec. Gubeng (Surabaya Tengah) | `1004` |
| `TG-05` | Tahu Go! Kutisari | Kec. Tenggilis Mejoyo (Surabaya Selatan) | `1005` |
| `TG-06` | TAHU GO KLAMPIS | Kec. Sukolilo (Surabaya Timur) | `1006` |
| `TG-07` | Tahu Go Ketintang | Kec. Wonokromo (Surabaya Selatan) | `1007` |
| `TG-08` | TAHU GO! KEPUTIH | Kec. Sukolilo (Surabaya Timur) | `1008` |
| `TG-09` | Tahu Go Dinoyo Surabaya | Kec. Tegalsari (Surabaya Tengah) | `1009` |
| `TG-10` | Tahu Go! Putro Agung Surabaya | Kec. Tambaksari (Surabaya Utara & Barat) | `1010` |
| `TG-11` | Tahu Go Kodam Brawijaya | Kec. Wonokromo (Surabaya Selatan) | `1011` |
| `TG-12` | Tahu Go! Tanjung Perak Surabaya | Kec. Pabean Cantian (Surabaya Utara & Barat) | `1012` |
| `TG-13` | Tahu GO! SMAN9 Sby | Kec. Genteng (Surabaya Tengah) | `1013` |
| `TG-14` | Tahu Go! Siwalankerto | Kec. Wonocolo (Surabaya Selatan) | `1014` |
| `TG-15` | Tahu go! Kupang jaya | Kec. Sukomanunggal (Surabaya Utara & Barat) | `1015` |

---

## 3. Panduan Fitur & Tangkapan Layar (Screenshot)

### 3.1 Layar Masuk Portal B2B & Pop-Up Daftar Akun Demo
- Pilih tab **Mitra Reseller (UMKM)** untuk masuk dengan outlet & PIN, atau **Distributor (PT. OTW)** untuk masuk dengan email & kata sandi.
- Klik **Daftar Akun Demo** di kiri bawah untuk melihat semua akun dan memakai tombol **Isi Form** saat demo.

![Layar Masuk Portal B2B](screenshots/01-login-mitra.png)

![Pop-Up Daftar Akun Demo](screenshots/02-daftar-akun-demo.png)

### 3.2 Portal Mitra Reseller — Ringkasan Outlet
Menampilkan alarm aktif outlet, alamat lengkap outlet, 4 KPI, tiket pengambilan dengan pelacak 4 tahap, dan stok FEFO outlet.

![Ringkasan Outlet Reseller](screenshots/03-reseller-dashboard.png)

### 3.3 Portal Mitra Reseller — Katalog, Validasi Stok & Jadwal Pengambilan
Jika jumlah pesanan melebihi stok bebas gudang, sistem menampilkan peringatan merah dan mengunci tombol kirim. Panel kanan menyediakan pilihan **Ambil di Depo** (kuota maks. 5 outlet/sesi) atau **Diantar Armada**.

![Katalog & Validasi Stok Real-Time](screenshots/04-reseller-katalog-validasi.png)

### 3.4 Portal Mitra Reseller — Pesanan & Jadwal Saya
Memantau status 4 tahap, kode tiket, alokasi batch FEFO, cetak nota/tiket, ubah jadwal, batalkan pesanan (sebelum kirim/ambil), serta **Konfirmasi Diterima**.

![Pesanan & Jadwal Reseller](screenshots/05-reseller-pesanan-jadwal.png)

### 3.5 Portal Mitra Reseller — Stok & Expired Outlet (FEFO)
Pesanan yang selesai diterima otomatis memindahkan batch dan tanggal kedaluwarsa ke halaman ini, diurutkan dari expired terdekat. Tersedia aksi **Pakai 1**, **Habis**, **Musnahkan**, dan **Pesan Ulang**.

![Stok & Expired Outlet FEFO](screenshots/06-reseller-stok-expired.png)

### 3.6 Portal Admin PT. OTW — Dashboard Operasional
Menampilkan KPI pesanan masuk, stok minimum, batch expired/H-2, jadwal hari ini, antrean konfirmasi FEFO cepat, kesehatan umur simpan gudang, dan grafik permintaan bahan & zona Surabaya.

![Dashboard Operasional Admin](screenshots/07-admin-dashboard.png)

### 3.7 Portal Admin PT. OTW — Antrean Pesanan & Reservasi FEFO
Menampilkan validasi stok ulang otomatis, tombol **Konfirmasi & Reservasi FEFO**, **Tolak / Batalkan & Rilis Stok**, dan cetak **Surat Jalan / Nota**.

![Antrean Pesanan Admin](screenshots/08-admin-antrean-pesanan.png)

### 3.8 Portal Admin PT. OTW — Direktori 15 Mitra Tahu Go! Surabaya
Menampilkan seluruh 15 outlet Surabaya dengan filter zona, pencarian alamat/kecamatan, PIC, dan ringkasan transaksi (akun tiap mitra tetap terisolasi tanpa tombol impersonasi).

![Direktori 15 Mitra Surabaya](screenshots/09-admin-direktori-15-mitra.png)

### 3.9 Portal Petugas Gudang — Manajemen Gudang, Batch & Expired (FEFO)
Petugas Gudang mencatat **Barang Masuk** (tanggal expired otomatis terisi), **Keluar Manual**, dan **Musnahkan** batch kadaluwarsa yang otomatis diblokir dari katalog.

![Gudang Batch & Expired FEFO](screenshots/10-gudang-batch-expired-fefo.png)

### 3.10 Portal Petugas Gudang — Jadwal Pengambilan Depo & Rute Armada
Menampilkan kapasitas 3 sesi pengambilan di Depo Nginden Semolo (*Pagi/Siang/Sore*) beserta aksi **Tandai Siap** dan **Check-In Selesai**.

![Jadwal Pengambilan Depo](screenshots/11-gudang-jadwal-pengambilan.png)

### 3.11 Pusat Alarm Sistem
Memantau 3 kondisi otomatis dari data nyata (**Stok Minimum**, **Expired / FEFO**, **Jadwal Ambil**), lengkap dengan ringkasan status (Kritis/Waspada), pengaturan ambang batas hari/menit, kontrol bunyi alarm (Web Audio API), dan aksi *Tunda 30 mnt* / *Tandai Selesai*.

![Pusat Alarm Sistem](screenshots/12-gudang-pusat-alarm-simulasi.png)

### 3.12 Portal Manajemen — Mode Pantau (Read-Only)
Akun Manajemen hanya dapat memantau data operasional secara real-time tanpa tombol pengubah transaksi/stok.

![Dashboard Manajemen Read-Only](screenshots/13-manajemen-dashboard-readonly.png)

### 3.13 Portal Manajemen — Laporan, Analitik, Export CSV & Cetak
Menyajikan omzet, pemantauan limbah *expired*, grafik peringkat outlet & bahan baku, riwayat transaksi, **Export CSV (Excel)**, dan **Cetak Laporan**.

![Laporan & Analitik Manajemen](screenshots/14-manajemen-laporan-analitik.png)

### 3.14 Tampilan Responsif Smartphone (Mobile)
Layout otomatis menyesuaikan layar HP tanpa *horizontal scroll* sehingga mudah digunakan di lapangan.

![Tampilan Mobile Reseller](screenshots/15-tampilan-mobile.png)
