# Melodizh

Aplikasi belajar tenses bahasa Inggris lewat lagu untuk anak-anak.
Lagu diputar dari YouTube, berhenti di baris yang punya kata kosong, anak memilih jawaban, progres tersimpan per akun.

- `backend/`: ASP.NET Core (.NET 10) + EF Core + PostgreSQL + Identity (login pakai bearer token)
- `frontend/`: React + Vite + React Router

Daftar lengkap fitur ada di [list-feature.md](list-feature.md).

## Menjalankan

```bash
cd backend && dotnet run        # http://localhost:5148 (database & migrasi dibuat otomatis)
cd frontend && npm install && npm run dev   # http://localhost:5173
```

Akun guru dibuat otomatis (seed) dari `backend/appsettings.json` bagian `Teachers` (default `guru` / `guru1234`; **ganti password-nya**).
Boleh lebih dari satu guru. Seed hanya membuat akun yang belum ada; password guru yang sudah ada tidak diubah.

- **Guru** masuk di `/login/teacher`, lalu buka menu **Murid** untuk membuat kelas dan akun murid
  (nama lengkap, username, password), memindahkan murid antar kelas, mengganti password, atau menghapus akun.
- **Murid** masuk di `/login`. Murid **tidak bisa mendaftar sendiri**; akunnya dibuat oleh guru.

## Menambah lagu

Cara termudah: login sebagai guru, buka **Daftar Lagu**, klik **Tambah lagu**, lalu isi judul, penyanyi, link video YouTube, dan kategori.
Server mengambil lirik dari teks (captions) bahasa Inggris video itu, memilih kata kerja untuk soal beserta tense dan pilihan jawabannya,
lalu menyimpannya sebagai file `<judul>.json` di folder lagu (`SONGS_DIR`, default `backend/Data/songs/`). Lagu langsung bisa dimainkan, tanpa restart.
Soal yang tidak punya waktu per kata muncul di awal barisnya; rapikan dengan **Atur waktu lirik** kalau perlu.
Server perlu `yt-dlp` dan `node` (dipakai yt-dlp untuk YouTube) di PATH.

Lagu juga bisa ditulis manual:

1. Buat file baru `backend/Data/songs/<nama-lagu>.json`:

```json
{
  "title": "Jack and Jill",
  "artist": "Mother Goose Club",
  "youtubeId": "GeAHlhAfw2E",
  "category": "Lagu Anak",
  "lines": [
    { "t": 49300, "text": "Jack and Jill went up the hill",
      "blank": { "word": 3, "at": 50640, "answer": "went", "tense": "SimplePast", "options": ["go", "goes", "went", "gone"] } },
    { "t": 51900, "text": "To fetch a pail of water" }
  ]
}
```

   - `category`: kelompok lagu (bebas, misalnya `Lagu Anak`, `Lagu Klasik`, `Pop`). Bisa lebih dari satu, pisahkan dengan koma: `"Pop, Movie"`. Murid bisa memfilter daftar lagu per kategori. Kalau kosong, masuk `Lainnya`.
   - `t`: waktu mulai baris (milidetik).
   - `at`: waktu kata soal dinyanyikan (milidetik). Video berhenti **tepat sebelum** kata itu (0,2 detik). Harus di antara `t` baris itu dan `t` baris berikutnya.
     Waktu boleh dikira-kira dulu, lalu dirapikan di Mode Guru.
   - Satu baris hanya boleh punya satu soal. Kalau mau dua soal, pecah barisnya (misal "Jack fell down" / "and broke his crown").
   - `word`: urutan kata yang dikosongkan, mulai dari 0 (tanda baca diabaikan).
   - `tense`: `SimplePresent`, `SimplePast`, `PresentPerfect`, `PresentContinuous`, `PastContinuous`, `SimpleFuture`.
2. Restart backend. Kalau file salah (misalnya `word` tidak menunjuk ke `answer`), backend menolak start dan menyebut letak kesalahannya.
3. Login sebagai guru, klik **⏱ Atur waktu lirik** di kartu lagu, lalu putar dan tekan Spasi di awal tiap baris
   dan (untuk baris bersoal) tepat saat kata `___` dinyanyikan, kemudian Simpan.
   Waktu langsung tersimpan ke file JSON-nya.

Mengedit file lagu (lirik/jawaban/waktu) aman: progres anak tidak hilang selama baris yang punya kata kosong tidak dihapus.

## Test

```bash
cd frontend && npm test     # logika lirik (node:test)
```

## Mengubah model database

```bash
cd backend && dotnet tool restore && dotnet ef migrations add <NamaPerubahan>
```
Migrasi dijalankan otomatis saat backend start.

## Lisensi

Hak cipta © ADAM WAHYU HARIYADI dan Kelompok D, Universitas Utpadaka Swastika.

- **Hak kekayaan intelektual**: hak cipta atas aplikasi tetap dimiliki oleh pencipta, ADAM WAHYU HARIYADI dan Kelompok D bersama Universitas Utpadaka Swastika. Pihak Kedua diberikan lisensi pakai non-eksklusif dan bebas royalti untuk menggunakan dan memelihara aplikasi.
- **Kode sumber**: dilisensikan di bawah [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0).
- **Dokumentasi** (`README.md`, `docs/`): dilisensikan di bawah [Creative Commons Attribution 4.0 International](LICENSE-DOCS) (CC BY 4.0).
