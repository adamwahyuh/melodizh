import { BookOpen } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { guidanceUrl } from '../api'
import { TENSES } from '../lyrics'

// In-app copy of docs/Panduan_Guru.md and docs/Panduan_Murid.md; keep both in step when one changes.
// Each section: id (anchor), title, gif (file in backend/Data/GuidanceAssets), intro, steps, tips.

const TEACHER = [
  {
    id: 'masuk', title: 'Masuk sebagai guru', gif: 'guru-01-login.gif',
    steps: [
      <>Buka halaman MELODiZH, lalu klik <b>Masuk</b>.</>,
      <>Klik <b>Saya guru</b>. Halaman berubah menjadi <b>Halaman Guru</b>.</>,
      <>Isi <b>Username</b> dan <b>Password</b> guru, lalu klik <b>Masuk</b>.</>,
    ],
    tips: ['Akun guru dibuat oleh admin sekolah. Halaman login murid tidak menerima akun guru, begitu juga sebaliknya.'],
  },
  {
    id: 'murid', title: 'Siapkan kelas dan akun murid', gif: 'guru-02-kelas-murid.gif',
    intro: <>Murid <b>tidak bisa mendaftar sendiri</b>. Semua akun murid dibuat oleh guru di menu <b>Murid</b>.</>,
    steps: [
      <>Tulis nama kelas di kotak <b>Kelas baru, mis. 3A</b>, lalu klik <b>+ Kelas</b>. Klik nama kelas untuk menampilkan murid kelas itu saja.</>,
      <>Isi formulir <b>Tambah murid</b>: nama lengkap, username (tanpa spasi, mis. <code>budi.s</code>), dan password. Klik <b>Buatkan</b> agar password dibuat otomatis.</>,
      <>Pilih <b>Kelas</b>, lalu klik <b>Buat akun</b>.</>,
      <>Klik <b>Salin semua</b> dan berikan username serta password kepada murid.</>,
    ],
    tips: [
      <><b>Ubah</b> mengganti nama lengkap, kelas, atau memberi password baru. Username tidak bisa diubah.</>,
      <><b>Ganti nama</b> / <b>Hapus kelas</b> ada di atas daftar murid. Murid di kelas yang dihapus menjadi &ldquo;Tanpa kelas&rdquo;.</>,
      'Menghapus murid ikut menghapus semua jawaban, poin, dan pertemanannya, dan tidak bisa dikembalikan.',
      'Saat pertama kali masuk, murid wajib mengisi tanggal lahir dan jenis kelamin sebelum bisa bermain.',
    ],
  },
  {
    id: 'tambah-lagu', title: 'Menambah lagu', gif: 'guru-03-tambah-lagu.gif',
    steps: [
      <>Buka <b>Daftar Lagu</b>, klik <b>Tambah lagu</b>.</>,
      <>Tempel <b>Link video YouTube</b>. Judul, penyanyi, dan kategori terisi otomatis dan boleh diubah. Kategori boleh lebih dari satu, pisahkan dengan koma.</>,
      <>Klik <b>Tambah lagu</b>. Lirik diambil dari caption bahasa Inggris video, dan satu kata kerja per baris dijadikan soal.</>,
    ],
    tips: [
      'Pilih video yang punya caption bahasa Inggris, dengan lirik jelas dan tidak terlalu cepat.',
      'Pastikan isi lagu pantas untuk anak.',
      'Lagu atau video yang sama tidak bisa ditambahkan dua kali.',
    ],
  },
  {
    id: 'edit-lagu', title: 'Mengedit dan menghapus lagu', gif: 'guru-04-edit-lagu.gif',
    steps: [
      <>Klik ikon pensil di kartu lagu, ubah <b>Judul</b>, <b>Penyanyi</b>, atau <b>Kategori</b>, lalu <b>Simpan</b>.</>,
      'Ikon tempat sampah menghapus lagu dari daftar murid. Jawaban dan poin murid dari lagu itu tetap tersimpan.',
    ],
  },
  {
    id: 'atur-waktu', title: 'Mengatur waktu lirik', gif: 'guru-05-atur-waktu.gif',
    intro: <>Kalau video berhenti terlalu cepat atau terlambat, buka <b>Atur waktu lirik</b> di bawah kartu lagu.</>,
    steps: [
      <>Klik <b>Mulai rekam dari awal</b>.</>,
      <>Tekan <kbd>Spasi</kbd> (atau tombol <b>Tandai</b>) saat setiap baris mulai dinyanyikan, dan saat kata yang dikosongkan dinyanyikan.</>,
      'Jangan klik videonya saat merekam, supaya Spasi tetap berfungsi.',
      <>Klik <b>Simpan</b>.</>,
    ],
    tips: [<>Untuk menyetel satu baris saja, pakai tombol <b>−</b> / <b>+</b> dan <b>Dengar</b> di daftar lirik, lalu <b>Simpan</b>. Jawaban murid tetap aman.</>],
  },
  {
    id: 'pengumuman', title: 'Pengumuman', gif: 'guru-06-pengumuman.gif',
    steps: [
      <>Buka <b>Pengumuman</b>, klik <b>Tulis pengumuman</b>.</>,
      <>Isi <b>Judul</b> dan <b>Isi pengumuman</b>.</>,
      <>Pada <b>Untuk siapa?</b> pilih <b>Semua kelas</b>, atau <b>Pilih kelas</b> lalu centang kelas tujuan.</>,
      <>Klik <b>Kirim pengumuman</b>. Klik <b>Dibaca</b> untuk melihat siapa yang sudah membaca dan siapa yang belum.</>,
    ],
  },
  {
    id: 'pantau', title: 'Memantau murid', gif: 'guru-07-pantau.gif',
    intro: <>Menu <b>Pantau</b> menampilkan murid yang sedang online dan lagu yang sedang mereka mainkan. Halaman ini diperbarui otomatis, cocok dipakai saat kegiatan di kelas.</>,
  },
  {
    id: 'peringkat', title: 'Melihat hasil belajar', gif: 'guru-08-peringkat.gif',
    steps: [
      <>Di <b>Peringkat</b>, pilih kelas lalu urutkan berdasarkan <b>Poin</b> atau <b>Streak</b>. Tab <b>Global</b> menampilkan semua murid.</>,
      'Klik nama murid untuk melihat poin, level, lencana, dan lagu yang sudah tamat.',
    ],
    tips: [
      'Jawaban benar pertama di sebuah soal mendapat 5 × streak poin (5, 10, 15, ...). Jawaban salah memulai streak lagi.',
      'Lagu yang sudah tamat bisa dimainkan lagi untuk latihan, tetapi tidak menambah poin.',
      'Setiap 200 poin, murid naik satu level.',
    ],
  },
  {
    id: 'perawatan', title: 'Perawatan', gif: 'guru-09-perawatan.gif',
    intro: 'Kalau murid sudah menjawab semua soal sebuah lagu tetapi lagunya belum tercatat tamat (mis. koneksi putus):',
    steps: [
      <>Buka <b>Perawatan</b>, klik <b>Cek sekarang</b>.</>,
      <>Kalau ada lagu yang bermasalah, klik <b>Perbaiki</b>. Kalau muncul &ldquo;Semua data sudah benar.&rdquo;, tidak ada yang perlu dilakukan.</>,
    ],
  },
]

const STUDENT = [
  {
    id: 'masuk', title: 'Masuk', gif: 'murid-01-login.gif',
    steps: [
      <>Buka MELODiZH, klik <b>Masuk</b>.</>,
      <>Tulis <b>Username</b> dan <b>Password</b> dari gurumu, lalu klik <b>Masuk</b>.</>,
    ],
    tips: ['Belum punya akun? Minta gurumu membuatkannya ya. Jangan beri tahu password-mu ke teman.'],
  },
  {
    id: 'profil-awal', title: 'Pertama kali masuk', gif: 'murid-02-profil.gif',
    steps: [
      <>Pilih <b>Tanggal lahir</b>: tahun, bulan, lalu hari.</>,
      <>Pilih <b>Jenis kelamin</b>. Sekolah dan email boleh dikosongkan.</>,
      'Pilih foto profil dan perasaanmu hari ini.',
      <>Klik <b>Ayo mulai!</b></>,
    ],
  },
  {
    id: 'pilih-lagu', title: 'Memilih lagu', gif: 'murid-03-pilih-lagu.gif',
    steps: [
      <>Klik <b>Daftar Lagu</b> di menu.</>,
      <>Cari lewat kotak <b>Judul</b>, atau saring dengan penyanyi, kategori, dan tense.</>,
      <>Klik <b>Mulai</b> pada lagu yang kamu suka.</>,
    ],
  },
  {
    id: 'bermain', title: 'Cara bermain', gif: 'murid-04-bermain.gif',
    steps: [
      <>Klik <b>Mulai Bernyanyi!</b>. Videonya diputar dan liriknya berjalan.</>,
      <>Saat video berhenti, muncul <b>Kata apa yang hilang?</b> Lihat petunjuk tense-nya, lalu klik jawaban yang benar.</>,
      'Video langsung lanjut. Kalau benar, kamu dapat poin!',
      <>Setelah semua soal terjawab, muncul <b>Tamat!</b> dan ringkasan hasilmu.</>,
    ],
    tips: [
      'Melompati bagian video tidak bisa melewatkan soal.',
      'Jawaban benar mendapat 5 × streak poin: 5, 10, 15, dan seterusnya. Kalau salah, streak mulai lagi.',
      'Setiap 200 poin kamu naik 1 level. Lagu yang sudah tamat tidak menambah poin lagi.',
    ],
    tenses: true,
  },
  {
    id: 'progres', title: 'Progres dan lencana', gif: 'murid-05-progres.gif',
    intro: <>Buka <b>Progres</b> untuk melihat level, soal benar, lagu tamat, streak, dan lencanamu, dari <b>Mudah</b> sampai <b>Legenda</b>.</>,
  },
  {
    id: 'peringkat', title: 'Peringkat', gif: 'murid-06-peringkat.gif',
    intro: <>Di <b>Peringkat</b> kamu bisa melihat posisimu di <b>Kelas</b>, <b>Global</b>, atau di antara <b>Teman</b>, diurutkan menurut <b>Poin</b> atau <b>Streak</b>.</>,
  },
  {
    id: 'teman', title: 'Teman', gif: 'murid-07-teman.gif',
    steps: [
      <>Buka <b>Teman</b>, ketik nama temanmu (minimal 2 huruf), lalu klik <b>Cari</b>.</>,
      <>Klik <b>Tambah teman</b>. Statusnya <b>Menunggu</b> sampai temanmu menerima.</>,
      <>Kalau ada yang mengajakmu berteman, angka muncul di menu <b>Teman</b>. Pilih <b>Terima</b> atau <b>Tolak</b>.</>,
    ],
  },
  {
    id: 'pengumuman', title: 'Pengumuman', gif: 'murid-08-pengumuman.gif',
    intro: <>Angka di ikon lonceng atau menu <b>Pengumuman</b> berarti ada pengumuman baru dari gurumu.</>,
  },
  {
    id: 'pengaturan', title: 'Profil dan pengaturan', gif: 'murid-09-profil-pengaturan.gif',
    steps: [
      <>Di <b>Pengaturan</b>, ganti nama, foto, atau perasaanmu, lalu klik <b>Simpan profil</b>.</>,
      <>Untuk ganti password, buka <b>Ganti password</b>, isi password lama dan baru, lalu <b>Simpan password</b>.</>,
    ],
    tips: ['Lupa password? Minta gurumu menggantinya.'],
  },
]

export default function GuidePage() {
  const me = useOutletContext()
  const sections = me.isTeacher ? TEACHER : STUDENT

  return (
    <>
      <section className="page-head">
        <h1><BookOpen className="title-icon" /> Panduan {me.isTeacher ? 'Guru' : 'Murid'}</h1>
        <p className="muted">{me.isTeacher
          ? 'Langkah-langkah menyiapkan kelas, lagu, dan pengumuman untuk murid.'
          : 'Cara bermain dan belajar tense bahasa Inggris lewat lagu.'}</p>
      </section>

      <nav className="card guide-toc" aria-label="Daftar isi panduan">
        <ol>
          {sections.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}
        </ol>
      </nav>

      {sections.map((s, i) => (
        <section key={s.id} id={s.id} className="card guide-section">
          <h2><span className="guide-num">{i + 1}</span> {s.title}</h2>
          {s.intro && <p>{s.intro}</p>}
          {s.steps && <ol className="guide-steps">{s.steps.map((step, j) => <li key={j}>{step}</li>)}</ol>}
          <img className="guide-gif" src={guidanceUrl(s.gif)} alt={`Animasi: ${s.title}`} loading="lazy" />
          {s.tenses && (
            <ul className="guide-tenses">
              {Object.entries(TENSES).map(([key, t]) => (
                <li key={key}><span className={`chip tense-${key}`}>{t.label}</span> {t.hint}</li>
              ))}
            </ul>
          )}
          {s.tips && <ul className="guide-tips">{s.tips.map((tip, j) => <li key={j}>{tip}</li>)}</ul>}
        </section>
      ))}
    </>
  )
}
