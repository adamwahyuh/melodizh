import { Crown, Flame, Inbox, Search, Send, UserRoundSearch, Users, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { classLabel } from '../lyrics'
import { api } from '../api'
import Avatar from './Avatar'
import FriendButton from './FriendButton'
import Loading from './Loading'

// Students only: find classmates or kids from other classes, answer requests, see friends.
export default function FriendsPage() {
  const { reloadMe } = useOutletContext()
  const [data, setData] = useState(null) // { friends, incoming, outgoing }
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [searchError, setSearchError] = useState('')

  const load = () => api('/friends').then(setData).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  async function search(e) {
    e?.preventDefault()
    setSearchError('')
    try {
      setResults(await api(`/friends/search?q=${encodeURIComponent(query)}`))
    } catch (err) {
      setSearchError(err.message)
    }
  }
  // after any friend action: refresh the lists, the search results and the nav badge
  const changed = () => Promise.all([load(), results && search(), reloadMe()])

  if (error) return <p className="error" role="alert">{error}</p>
  if (!data) return <Loading text="Memuat teman..." />

  const row = (user, friendship) => (
    <li key={user.id}>
      <Avatar user={user} zoom />
      <b className="name">
        <Link to={`/profile/${user.id}`}>{user.fullName}</Link>
        <span className="small muted class-name">{user.className ? classLabel(user.className) : 'Tanpa kelas'}</span>
      </b>
      <span className="points"><Zap size={16} /> {user.points}</span>
      <span className="points streak-points"><Flame size={16} /> {user.bestStreak}</span>
      <FriendButton userId={user.id} name={user.fullName} friendship={friendship} onChange={changed} />
    </li>
  )

  return (
    <>
      <section className="page-head">
        <h1><Users className="title-icon" /> Teman</h1>
        <p className="muted">Cari temanmu, kirim permintaan pertemanan, lalu bandingkan poin dan streak kalian. <Link to="/ranking?tab=teman"><Crown size={16} /> Peringkat teman</Link></p>
      </section>

      <form className="card friend-search" onSubmit={search} role="search">
        <label htmlFor="friend-q" className="sr-only">Nama teman</label>
        <input id="friend-q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ketik nama teman..." minLength={2} maxLength={60} />
        <button className="btn primary"><Search size={18} /> Cari</button>
      </form>
      {searchError && <p className="error" role="alert">{searchError}</p>}
      {results && (
        results.length === 0
          ? <div className="card empty"><UserRoundSearch className="empty-icon" />Tidak ada murid dengan nama itu.</div>
          : <ol className="card ranking friend-list">{results.map((r) => row(r.user, r.friendship))}</ol>
      )}

      {data.incoming.length > 0 && (
        <>
          <h2><Inbox className="title-icon" /> Permintaan Masuk <span className="count-badge">{data.incoming.length}</span></h2>
          <ol className="card ranking friend-list">{data.incoming.map((r) => row(r.user, { status: 'incoming', requestId: r.id }))}</ol>
        </>
      )}

      {data.outgoing.length > 0 && (
        <>
          <h2><Send className="title-icon" /> Permintaan Terkirim</h2>
          <ol className="card ranking friend-list">{data.outgoing.map((r) => row(r.user, { status: 'outgoing' }))}</ol>
        </>
      )}

      <h2><Users className="title-icon" /> Temanku <small className="muted">{data.friends.length}</small></h2>
      {data.friends.length === 0
        ? <div className="card empty"><Users className="empty-icon" />Belum punya teman. Cari nama temanmu di atas, yuk!</div>
        : <ol className="card ranking friend-list">{data.friends.map((u) => row(u, { status: 'friends' }))}</ol>}
    </>
  )
}
