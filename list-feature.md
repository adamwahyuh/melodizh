# Daftar Fitur Melodizh

Aplikasi belajar tenses bahasa Inggris lewat lagu untuk anak-anak. Lihat [README.md](README.md) untuk cara menjalankan dan menambah lagu.

## Akun & login

- Murid masuk di `/login`, guru masuk di `/login/teacher`. Setiap halaman login menolak peran yang lain.
- Murid **tidak bisa mendaftar sendiri**; akunnya dibuat oleh guru.
- Akun guru dibuat otomatis (seed) dari `appsettings.json`.
- Semua pengguna bisa mengganti password sendiri di **Pengaturan**.

## Belajar lewat lagu (murid)

- **Daftar lagu** dengan progres tiap lagu, poin, dan saran "lagu berikutnya".
- **Pemutar lagu**: video YouTube berhenti tepat sebelum kata yang dikosongkan, lalu murid memilih bentuk kata kerja yang benar.
  - Pertanyaan tidak bisa dilewati dengan melompati video.
  - Subtitle YouTube selalu dimatikan supaya jawaban tidak terlihat.
  - Tombol putar dan timeline sendiri (kontrol YouTube disembunyikan).
  - Petunjuk tenses dalam bahasa Indonesia, konfeti, suara, dan pesan semangat.
- **Ringkasan** setelah lagu selesai.
- Jawaban dicek di server; kunci jawaban tidak pernah dikirim ke browser.

## Poin, streak & level

- Poin hanya untuk jawaban benar pertama di setiap soal: 5 × streak saat itu (5, 10, 15, ...).
- Lagu yang sudah pernah diselesaikan tidak memberi poin lagi.
- **Streak** berlanjut antar lagu dan hanya putus kalau jawaban salah. Streak terbaik disimpan.
- **Level** naik setiap 200 poin.

## Progres & lencana

- Halaman **Progres** menampilkan hasil per tenses.
- Sekitar 100 **lencana** (achievement) dalam beberapa grup dan tingkat (Mudah sampai Legenda), termasuk lencana streak dan "lagu sempurna".

## Peringkat

- **Kelas**: peringkat murid di kelasnya sendiri.
- **Global**: semua murid dari semua kelas, beserta nama kelasnya.
- **Teman**: aku dan teman-temanku.
- Bisa diurutkan berdasarkan **Poin** atau **Streak**.
- Setiap nama bisa diklik untuk membuka profilnya.

## Teman (murid)

- Cari murid lain berdasarkan nama.
- Kirim, terima, tolak, atau batalkan permintaan pertemanan.
- Hapus teman (dengan konfirmasi).
- Tanda jumlah permintaan baru di menu.

## Pengumuman

- Guru menulis pengumuman (judul + isi) dan memilih siapa yang bisa melihat: **semua kelas** atau kelas tertentu (boleh lebih dari satu).
- Murid melihat pengumuman untuk kelasnya di menu **Pengumuman**; yang belum pernah dilihat diberi tanda **Baru** dan jumlahnya muncul di menu.
- Setiap kali murid membuka halaman pengumuman, waktu terakhir dilihat dicatat (dilihat lagi = waktunya diperbarui).
- Guru melihat "Dilihat x/y murid" dan daftar murid beserta kapan terakhir melihat, atau "Belum dilihat".
- Guru bisa menghapus pengumuman (dengan konfirmasi).

## Profil

- Profil berisi foto, mood, nama, kelas, ID 8 digit, poin, dan streak.
- Murid bisa melihat profil murid lain; guru bisa melihat semua profil.
- Username hanya terlihat oleh pemiliknya dan guru.
- **Pengaturan profil**: nama tampilan, foto (pilihan gambar), mood, tanggal lahir, jenis kelamin, sekolah, dan email.
  - Tanggal lahir dipilih lewat dropdown tahun → bulan → hari; paling lambat 3 tahun yang lalu.
  - Tanggal lahir dan email tidak pernah tampil di profil.
- Saat pertama masuk, murid wajib melengkapi profil (foto, mood, tanggal lahir, jenis kelamin) sebelum bisa memakai aplikasi.

## Fitur guru

- **Kelola murid & kelas** (`/students`): buat kelas, buat akun murid, pindahkan murid antar kelas, ganti password murid, hapus akun.
- Melihat peringkat kelas mana pun.
- **Alat sinkron waktu** (`/songs/:id/sync`): guru menekan Spasi di awal setiap baris dan di setiap kata kosong untuk mengatur waktu lirik. Hasilnya langsung disimpan ke file JSON lagu.

## Konten lagu

- Lagu disimpan sebagai file JSON di `backend/Data/songs/` dan diimpor otomatis setiap server dijalankan.
- File lagu dicek saat impor; kesalahan (jawaban tidak ada di pilihan, waktu tidak urut, dll.) langsung ditampilkan beserta nama file dan barisnya.
- Mengubah waktu atau teks lirik tidak menghapus progres murid.
