# OTW Supply — Prototipe Website B2B PT. OTW Maju Bersama × Tahu Go! Surabaya

Prototipe sistem pemesanan bahan baku, manajemen persediaan **FEFO & kedaluwarsa (expired)**, **jadwal pengambilan barang**, **alarm sistem**, dan **pembatasan hak akses 4 peran (RBAC)** untuk menghubungkan distributor **PT. OTW Maju Bersama** dengan **15 outlet mitra UMKM Tahu Go! di Surabaya**.

Dibangun menggunakan **HTML5, CSS3, JavaScript murni, dan LocalStorage** sesuai rancangan dokumen asistensi (tanpa memerlukan backend server maupun instalasi Node.js).

---

## Cara Menjalankan
- **Online:** buka `https://otw-supply.vercel.app` dari browser HP/laptop mana saja.
- **Offline (Lokal):** klik dua kali file **`index.html`** langsung di Chrome, Edge, atau Firefox.

---

## Daftar Akun Demo (Pembatasan 4 Peran sesuai PDF hal. 4–5)

Di layar login juga tersedia tombol **Daftar Akun Demo** untuk mengisi form secara otomatis saat presentasi.

### 1. Portal Distributor — PT. OTW Maju Bersama
| Peran | Email | Kata Sandi | Hak Akses Utama |
|---|---|---|---|
| **Admin Operasional** | `admin@otwmajubersama.id` | `admin123` | Kelola produk & harga, konfirmasi pesanan & reservasi FEFO, tolak/batal pesanan, lihat 15 mitra, laporan & reset simulasi |
| **Petugas Gudang** | `gudang@otwmajubersama.id` | `gudang123` | Catat barang masuk/keluar, batch FEFO & musnahkan expired, tandai siap diambil/dikirim & check-in serah terima jadwal (tanpa akses ubah harga/laporan omzet) |
| **Manajemen** | `manajemen@otwmajubersama.id` | `manajemen123` | Pantau dashboard, stok gudang, 15 mitra, alarm, serta ekspor CSV & cetak laporan (**Read-Only** — tidak bisa mengubah transaksi/stok) |

### 2. Portal Mitra Reseller — 15 Outlet Tahu Go! Surabaya
Setiap outlet hanya dapat mengakses pesanan, jadwal pengambilan, alarm, dan stok *expired* milik outletnya sendiri:
- `TG-01` Tahu Go UPN — PIN **`1001`**
- `TG-02` Tahu Go! Pandugo — PIN **`1002`**
- `TG-03` TAHU GO! Depo Surabaya — PIN **`1003`**
- `TG-04` s.d. `TG-15` — PIN berurutan **`1004`** s.d. **`1015`**

---

## Alur Demo Presentasi ke Dosen
1. **Bukti Pembatasan Hak Akses:** Coba masukkan PIN/sandi salah → ditolak oleh sistem. Lalu masuk sebagai **Mitra `TG-01` Tahu Go UPN (PIN `1001`)** — tunjukkan tidak ada tombol pindah ke Distributor/outlet lain (data terisolasi).
2. **Pemesanan & Validasi Stok (Mitra):** Buka **Katalog & Pesan**, uji input melebihi stok bebas (tombol kirim terkunci), lalu buat pesanan & pilih slot **Ambil di Depo Surabaya** atau **Diantar Armada** → klik **Keluar / Ganti Akun**.
3. **Konfirmasi & Reservasi FEFO (Admin):** Masuk sebagai **`admin@otwmajubersama.id`** → buka **Antrean Pesanan** → klik **Konfirmasi & Reservasi FEFO** (tunjukkan kode batch FEFO otomatis terpilih dan stok berpindah ke *Reservasi*) → **Keluar**.
4. **Penyiapan, Expired & Check-In Pickup (Petugas Gudang):** Masuk sebagai **`gudang@otwmajubersama.id`** → tandai **Siap Diambil**, lalu buka **Jadwal Pengambilan** → klik **Check-In Selesai**. Tunjukkan juga tab **Batch & Expired FEFO** untuk memusnahkan batch tahu kedaluwarsa dan **Pusat Alarm Sistem** (menampilkan data alarm otomatis stok minimum, expired, dan jadwal) → **Keluar**.
5. **Sinkronisasi Expired Outlet (Mitra):** Masuk kembali sebagai **`TG-01` Tahu Go UPN** → buka **Stok & Expired Outlet** → batch yang baru diterima otomatis tercatat beserta sisa hari *expired*.
6. **Pantau & Laporan (Manajemen):** Masuk sebagai **`manajemen@otwmajubersama.id`** → tunjukkan mode *Read-Only*, grafik permintaan, **Export CSV**, dan **Cetak Laporan**.
