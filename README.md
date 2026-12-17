# Daftar Aplikasi Penghasil Uang

Situs statis: beranda dengan pencarian langsung, plus halaman Tentang, Disclaimer, Kontak, dan Sitemap.
Hasil build ada di folder `dist/`.

## Deploy di Cloudflare Pages

Di pengaturan project (Settings, Builds):

- Build command: `npm install && npm run build`
- Build output directory: `dist`

Setiap commit ke repo akan membangun ulang situs otomatis.
Kalau tidak mau memakai build, upload isi folder `dist/` saja. Cara ini bekerja, tapi ikon yang kamu tambah tidak ikut terbaca.

## Menambah ikon aplikasi

1. Taruh file ikon (png, jpg, atau webp) di folder `icons/`.
2. Nama file harus sama dengan nama aplikasi, misalnya `Ocean Merge.png` atau `ocean-merge.webp`.
   Daftar nama yang dipakai ada di `icons/_DAFTAR-NAMA-FILE.txt`.
3. Commit. Build otomatis mengecilkan ikon jadi WebP 112 px dan memasangnya.
   Aplikasi tanpa file ikon tetap memakai ikon piksel.

## Menambah atau mengubah aplikasi

Edit `games.csv`. Kolomnya: No, Nama Game, Publisher/Developer, Link. Link boleh kosong.

## Mengubah email, domain, atau tanggal

Edit `site.json`. Isinya dipakai di halaman Kontak, Disclaimer, `sitemap.xml`, dan tautan kanonis.

## Build di komputer sendiri

```
npm install
npm run build
```

Perlu Node.js 18 atau lebih baru.
