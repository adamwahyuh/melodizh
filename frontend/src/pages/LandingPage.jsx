import { HelpCircle, Lightbulb } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { APP_NAME, APP_VERSION } from '../config'
import { OPTION_STYLES } from '../fun'
import { TENSES } from '../lyrics'
import { playCorrect, playWrong } from '../sounds'
import FloatingNotes from './FloatingNotes'
import MascotArt from './MascotArt'
import ThemeSwitch from './ThemeSwitch'

export function Logo() {
  return <Link to="/" className="logo"><span className="logo-note"><img src="/favicon.svg" alt="" width="34" height="34" /></span> {APP_NAME}</Link>
}

// A real blank from backend/Data/songs/perfect.json (line 1), so the demo is the actual game.
const DEMO = { before: 'I', after: 'a love', answer: 'found', options: ['find', 'finds', 'found', 'finding'], tense: 'SimplePast' }

const YEAR = new Date().getFullYear()

const TEACHER_TASKS = [
  'Membuat kelas dan akun murid',
  'Menambah lagu cukup dengan link YouTube',
  'Mengatur waktu lirik bila video berhenti kurang pas',
  'Mengirim pengumuman ke semua kelas atau kelas tertentu',
  'Melihat murid yang sedang bermain, langsung saat di kelas',
  'Melihat peringkat dan profil setiap murid',
]

function DemoQuestion() {
  const [given, setGiven] = useState(null)
  const right = given === DEMO.answer

  return (
    <section className="panel question landing-demo" aria-labelledby="demo-title">
      <div className="question-head">
        <span className={`chip tense-${DEMO.tense}`}>{TENSES[DEMO.tense].label}</span>
        <span className="question-title" id="demo-title"><HelpCircle size={20} /> Kata apa yang hilang?</span>
      </div>
      <p className="q-line">
        {DEMO.before}{' '}
        {given === null && <span className="slot asking" aria-label="kata yang hilang">&nbsp;</span>}
        {right && <span className="slot correct">{DEMO.answer}</span>}
        {given !== null && !right && <span className="slot wrong"><s>{given}</s> {DEMO.answer}</span>}
        {' '}{DEMO.after}
      </p>
      <p className="hint"><Lightbulb size={16} /> {TENSES[DEMO.tense].hint}</p>
      {given === null ? (
        <div className="options">
          {DEMO.options.map((o, i) => {
            const style = OPTION_STYLES[i]
            return (
              <button key={o} type="button" className={`option opt-${style.color}`} onClick={() => { setGiven(o); (o === DEMO.answer ? playCorrect : playWrong)() }}>
                <style.Shape className="shape" size={18} fill="currentColor" aria-hidden /> {o}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="landing-demo-result" aria-live="polite">
          <p>{right
            ? <><b>Benar!</b> Di dalam lagu, jawaban ini memberi 5 poin, lalu 10, 15, dan seterusnya selama kamu terus benar.</>
            : <><b>Belum tepat.</b> Jawabannya <b>{DEMO.answer}</b>, karena kejadiannya sudah lewat. Video tetap lanjut, dan hitungan streak mulai lagi.</>}
          </p>
          <button type="button" className="btn tiny" onClick={() => setGiven(null)}>Coba lagi</button>
        </div>
      )}
      <p className="muted small">Soal ini diambil dari lagu <i>Perfect</i> (Ed Sheeran), salah satu lagu di {APP_NAME}.</p>
    </section>
  )
}

// Shared by every guest page (landing, login): one header, footer and the drifting notes behind them.
// Section links are "/#..." so they scroll on the landing page and come back to it from the login page.
export function GuestLayout({ children }) {
  return (
    <div className="landing">
      <FloatingNotes />
      <header className="landing-nav">
        <Logo />
        <nav aria-label="Bagian halaman">
          <a href="/#cara-main">Cara main</a>
          <a href="/#tense">Tense</a>
          <a href="/#untuk-guru">Untuk guru</a>
        </nav>
        <div className="user">
          <ThemeSwitch />
          <Link to="/login/teacher" className="btn tiny">Masuk guru</Link>
          <Link to="/login" className="btn tiny primary">Masuk murid</Link>
        </div>
      </header>

      <main>{children}</main>

      <footer className="landing-footer">
        <Logo />
        <span className="muted small">Belajar tenses bahasa Inggris, satu lagu demi satu lagu.</span>
        <nav aria-label="Tautan bawah">
          <Link to="/login">Masuk murid</Link>
          <Link to="/login/teacher">Masuk guru</Link>
        </nav>
        <small className="landing-copy muted">© {YEAR} Adam Wahyu Hariyadi. All rights reserved. · {APP_NAME} {APP_VERSION}</small>
      </footer>
    </div>
  )
}

// The page guests see at / (App.jsx Layout); logged-in users get the dashboard there instead.
export default function LandingPage() {
  return (
    <GuestLayout>
      <section className="landing-hero">
        <div className="landing-hero-text">
          <h1>Belajar tenses bahasa Inggris sambil bernyanyi.</h1>
          <p>Video lagu berhenti tepat sebelum kata kerja yang hilang. Kamu pilih bentuk yang benar, lalu lagunya lanjut lagi.</p>
          <div className="row start">
            <Link to="/login" className="btn primary big">Masuk murid</Link>
            <Link to="/login/teacher" className="btn big">Saya guru</Link>
          </div>
          <p className="muted small">Akun murid dibuatkan oleh guru. Belum punya? Tanyakan ke gurumu.</p>
        </div>
        <div className="landing-hero-demo">
          <MascotArt name="main" />
          <DemoQuestion />
        </div>
      </section>

      <section id="cara-main" className="landing-section landing-how">
        <div>
          <h2 className="landing-title">Cara main</h2>
          <ol className="landing-flow">
            <li><b>Pilih lagu.</b> Cari lewat judul, penyanyi, kategori, atau tense yang mau dilatih.</li>
            <li><b>Dengarkan.</b> Lirik berjalan mengikuti video. Teks YouTube dimatikan supaya jawabannya tidak bocor.</li>
            <li><b>Jawab.</b> Video berhenti sebelum kata yang hilang. Melompati video tidak bisa melewatkan soal.</li>
            <li><b>Lihat hasilnya.</b> Setelah semua soal terjawab, muncul ringkasan lagu itu.</li>
          </ol>
        </div>
        <dl className="landing-facts">
          <div><dt>5 × streak</dt><dd>poin untuk jawaban benar pertama di setiap soal</dd></div>
          <div><dt>200 poin</dt><dd>untuk naik satu level</dd></div>
          <div><dt>± 100</dt><dd>lencana, dari Mudah sampai Legenda</dd></div>
        </dl>
      </section>

      <section id="tense" className="landing-section">
        <h2 className="landing-title">Enam tense yang dilatih</h2>
        <p className="muted">Setiap soal menyebut tense-nya dan memberi petunjuk singkat.</p>
        <ul className="landing-tenses">
          {Object.entries(TENSES).map(([key, t]) => (
            <li key={key}><span className={`chip tense-${key}`}>{t.label}</span> {t.hint}</li>
          ))}
        </ul>
      </section>

      <section id="untuk-guru" className="landing-section landing-teacher">
        <MascotArt name="guru" />
        <div>
          <h2 className="landing-title">Untuk guru</h2>
          <p>Murid tidak bisa mendaftar sendiri. Guru yang menyiapkan kelas, akun, dan lagunya.</p>
          <ul>{TEACHER_TASKS.map((x) => <li key={x}>{x}</li>)}</ul>
          <Link to="/login/teacher" className="btn">Masuk sebagai guru</Link>
        </div>
      </section>
    </GuestLayout>
  )
}
