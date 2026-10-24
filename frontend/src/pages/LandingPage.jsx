import { ArrowRight, BarChart3, Brain, Check, Flame, Gamepad2, GraduationCap, Headphones, Medal, MessageCircleQuestion, Music, Star, Trophy, Users, HeartHandshake } from 'lucide-react'
import { motion } from 'motion/react'
import { Link } from 'react-router'
import { APP_NAME } from '../config'
import FloatingNotes from './FloatingNotes'
import MascotArt from './MascotArt'
import ThemeSwitch from './ThemeSwitch'

export function Logo() {
  return <Link to="/" className="logo"><span className="logo-note"><Music size={26} strokeWidth={2.5} /></span> {APP_NAME}</Link>
}

const PILLARS = [
  [Headphones, 'Dengarkan', 'Putar lagu favoritmu dan ikuti liriknya.', 'c-purple'],
  [Brain, 'Pikirkan', 'Pilih bentuk kata kerja yang tepat dan pahami cara kerja tenses.', 'c-blue'],
  [Gamepad2, 'Mainkan', 'Jaga streak, kumpulkan poin, dan buka lencana.', 'c-pink'],
]
const STEPS = [
  [Music, 'Pilih Lagu', 'Pilih lagu yang ingin kamu mainkan.'],
  [Headphones, 'Dengar & Main', 'Dengarkan lagunya dan ikuti liriknya.'],
  [Brain, 'Isi yang Kosong', 'Saat lagu berhenti, pilih kata kerja yang benar.'],
  [Trophy, 'Naik Level', 'Dapat poin, jaga streak, dan buka lencana.'],
]
const FEATURES = [
  [Music, 'Belajar Lewat Lagu', 'Belajar tenses dari lagu dengan lirik interaktif.', 'c-purple'],
  [MessageCircleQuestion, 'Tantangan Interaktif', 'Video berhenti sebelum kata yang hilang, lalu kamu memilih jawabannya.', 'c-blue'],
  [Flame, 'Sistem Streak', 'Jaga streak jawaban benarmu agar tetap semangat.', 'c-pink'],
  [Star, 'Poin & Level', 'Dapat poin dari jawaban benar dan naik level.', 'c-yellow'],
  [Medal, 'Lencana', 'Kumpulkan sekitar 100 lencana, dari Mudah sampai Legenda.', 'c-orange'],
  [BarChart3, 'Pantau Progres', 'Lihat kemajuanmu untuk setiap tense.', 'c-purple'],
  [Trophy, 'Papan Peringkat', 'Bandingkan dengan teman sekelas atau semua murid.', 'c-blue'],
  [HeartHandshake, 'Teman', 'Cari teman, kirim permintaan, dan lihat profil mereka.', 'c-purple'],
]
const FOR_STUDENTS = ['Belajar lewat lagu', 'Bangun streak', 'Kumpulkan poin', 'Buka lencana', 'Bandingkan dengan teman', 'Pantau progresmu']
const FOR_TEACHERS = ['Kelola murid dan kelas', 'Buat akun murid', 'Lihat peringkat kelas', 'Kirim pengumuman', 'Pantau progres murid', 'Atur waktu lirik lagu']

const rise = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.3 } }

// The page guests see at / (App.jsx Layout); logged-in users get the dashboard there instead.
export default function LandingPage() {
  return (
    <div className="landing">
      <FloatingNotes />
      <header className="landing-nav">
        <Logo />
        <nav aria-label="Bagian halaman">
          <a href="#cara-kerja">Cara Kerja</a>
          <a href="#fitur">Fitur</a>
          <a href="#untuk-guru">Untuk Guru</a>
        </nav>
        <div className="user">
          <ThemeSwitch />
          <Link to="/login/teacher" className="btn tiny">Masuk Guru</Link>
          <Link to="/login" className="btn tiny primary">Mulai Belajar <ArrowRight size={16} /></Link>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <motion.div className="landing-hero-text" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }}>
            <span className="pill"><Music size={16} /> Belajar bahasa Inggris lewat musik</span>
            <h1>Learn English.<br /><span className="sky">Sing It.</span> <span className="highlight">Play It.</span><br /><span className="highlight">Master It.</span></h1>
            <p>{APP_NAME} membuat belajar tenses bahasa Inggris lebih mudah lewat lagu, tantangan, dan kemenangan kecil yang seru.</p>
            <div className="row start">
              <Link to="/login" className="btn primary big">Mulai Belajar <ArrowRight size={20} /></Link>
              <a href="#kenalan" className="btn big">Jelajahi {APP_NAME}</a>
            </div>
            <ul className="hero-perks">
              <li><Music size={18} /> Belajar lewat lagu</li>
              <li><Flame size={18} /> Bangun streak</li>
              <li><Trophy size={18} /> Raih lencana</li>
            </ul>
          </motion.div>
          <div className="hero-art" aria-hidden>
            <motion.span className="art-a" animate={{ y: [0, -14, 0] }} transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}><MascotArt name="burger" /></motion.span>
            <motion.span className="art-b" animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut', delay: 0.4 }}><MascotArt name="main" /></motion.span>
            <motion.span className="art-c" animate={{ y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut', delay: 0.8 }}><MascotArt name="dinosaurus" /></motion.span>
          </div>
        </section>

        <section id="kenalan" className="landing-welcome">
          <motion.div {...rise}>
            <h2 className="landing-title">Selamat datang di {APP_NAME}!</h2>
            <p className="lead">Tempat latihan bahasa Inggris yang terdengar lebih seru.</p>
            <p className="muted">{APP_NAME} membantu anak belajar tenses bahasa Inggris lewat lagu, bukan sekadar menghafal aturan. Di sini kamu mendengar, berpikir, bermain, dan berkembang dalam satu melodi.</p>
          </motion.div>
          <div className="pillars">
            {PILLARS.map(([Icon, title, text, color], i) => (
              <motion.div key={title} className={`pillar ${color}`} {...rise} transition={{ delay: i * 0.1 }}>
                <span className="icon-bubble"><Icon /></span>
                <h3>{title}</h3>
                <p>{text}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section id="cara-kerja" className="landing-section">
          <h2 className="landing-title center">Bagaimana {APP_NAME} Bekerja?</h2>
          <ol className="steps">
            {STEPS.map(([Icon, title, text], i) => (
              <motion.li key={title} {...rise} transition={{ delay: i * 0.1 }}>
                <span className="step-no">{String(i + 1).padStart(2, '0')}</span>
                <span className="icon-bubble"><Icon /></span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </motion.li>
            ))}
          </ol>
        </section>

        <section id="fitur" className="landing-section">
          <h2 className="landing-title center">Lebih dari Sekadar Bernyanyi</h2>
          <p className="muted center">Setiap lagu jadi tantangan bahasa Inggris kecil.</p>
          <div className="features">
            {FEATURES.map(([Icon, title, text, color], i) => (
              <motion.div key={title} className={`feature ${color}`} {...rise} transition={{ delay: (i % 4) * 0.08 }}>
                <span className="icon-dot"><Icon size={22} /></span>
                <h3>{title}</h3>
                <p className="muted small">{text}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="landing-section experience">
          <motion.div className="card demo-player" {...rise} aria-hidden>
            <small className="muted">CONTOH SOAL</small>
            <p className="q-line">I <span className="slot asking">&nbsp;</span> a love for me</p>
            <div className="demo-options"><span>find</span><span>found</span><span>finding</span></div>
          </motion.div>
          <motion.div {...rise}>
            <h2 className="landing-title">Pengalaman Bernyanyi</h2>
            <p className="muted">Dengar. Pikir. Pilih.</p>
            <ol className="mini-steps">
              <li><b>Dengar</b><span className="muted small">Lagu diputar, lalu video berhenti sebelum kata yang hilang.</span></li>
              <li><b>Pikir</b><span className="muted small">Baca petunjuknya, pahami tense-nya, lalu pilih jawaban yang tepat.</span></li>
              <li><b>Pilih</b><span className="muted small">Jawab dan langsung dapat umpan balik yang seru!</span></li>
            </ol>
          </motion.div>
        </section>

        <section id="untuk-guru" className="landing-section audiences">
          <motion.div className="card audience-card" {...rise}>
            <MascotArt name="jeruk" />
            <small className="muted">Untuk Murid</small>
            <h3>Petualangan bahasa Inggrismu dimulai di sini.</h3>
            <ul>{FOR_STUDENTS.map((x) => <li key={x}><Check size={16} /> {x}</li>)}</ul>
            <Link to="/login" className="btn primary">Masuk Murid <ArrowRight size={18} /></Link>
          </motion.div>
          <motion.div className="card audience-card teacher" {...rise} transition={{ delay: 0.1 }}>
            <MascotArt name="guru" />
            <small className="muted">Untuk Guru</small>
            <h3>Mengajar jadi lebih mudah untuk kelasmu.</h3>
            <ul>{FOR_TEACHERS.map((x) => <li key={x}><Check size={16} /> {x}</li>)}</ul>
            <Link to="/login/teacher" className="btn"><GraduationCap size={18} /> Masuk Guru</Link>
          </motion.div>
        </section>

        <motion.section className="landing-cta" {...rise}>
          <MascotArt name="biru" />
          <div>
            <h2>Siap membuat bahasa Inggris terdengar seru?</h2>
            <p>Pilih lagu, mainkan tantangannya, dan biarkan bahasa Inggrismu tumbuh satu nada demi satu nada.</p>
          </div>
          <div className="row">
            <Link to="/login" className="btn big">Mulai Belajar <Music size={20} /></Link>
            <Link to="/login/teacher" className="btn big ghost on-dark"><Users size={20} /> Masuk Guru</Link>
          </div>
        </motion.section>
      </main>

      <footer className="landing-footer">
        <Logo />
        <span className="muted small">Belajar bahasa Inggris, satu lagu demi satu lagu.</span>
        <nav aria-label="Tautan bawah">
          <Link to="/login">Masuk Murid</Link>
          <Link to="/login/teacher">Masuk Guru</Link>
        </nav>
      </footer>
    </div>
  )
}
