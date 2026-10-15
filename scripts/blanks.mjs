// Picks a verb to blank out in a lyric line and works out its tense + answer options.
// Pure (no I/O) so it can be tested: node --test scripts/blanks.test.mjs

// base, -s, past, past participle ("-" = same as past), -ing. Verbs whose forms collide (put, hit, read...)
// and auxiliaries (have, do) are left out on purpose: they make ambiguous questions.
const VERBS = `
go goes went gone going|come comes came - coming|see sees saw seen seeing|say says said - saying
tell tells told - telling|know knows knew known knowing|think thinks thought - thinking|get gets got - getting
make makes made - making|take takes took taken taking|leave leaves left - leaving|feel feels felt - feeling
find finds found - finding|give gives gave given giving|keep keeps kept - keeping|lose loses lost - losing
meet meets met - meeting|run runs ran run running|sit sits sat - sitting|stand stands stood - standing
wear wears wore worn wearing|write writes wrote written writing|break breaks broke broken breaking
fall falls fell fallen falling|hear hears heard - hearing|drive drives drove driven driving|sing sings sang sung singing
fly flies flew flown flying|forget forgets forgot forgotten forgetting|begin begins began begun beginning
wake wakes woke woken waking|hold holds held - holding|buy buys bought - buying|bring brings brought - bringing
catch catches caught - catching|sleep sleeps slept - sleeping|speak speaks spoke spoken speaking
shake shakes shook shaken shaking|swear swears swore sworn swearing|throw throws threw thrown throwing
drink drinks drank drunk drinking|eat eats ate eaten eating|grow grows grew grown growing|ride rides rode ridden riding
win wins won - winning|fight fights fought - fighting|mean means meant - meaning|spend spends spent - spending
love loves loved - loving|like likes liked - liking|want wants wanted - wanting|need needs needed - needing
try tries tried - trying|cry cries cried - crying|play plays played - playing|look looks looked - looking
walk walks walked - walking|talk talks talked - talking|wait waits waited - waiting|start starts started - starting
stop stops stopped - stopping|change changes changed - changing|hope hopes hoped - hoping|smile smiles smiled - smiling
laugh laughs laughed - laughing|kiss kisses kissed - kissing|miss misses missed - missing|stay stays stayed - staying
ask asks asked - asking|wish wishes wished - wishing|live lives lived - living|die dies died - dying
remember remembers remembered - remembering|open opens opened - opening|close closes closed - closing
turn turns turned - turning|call calls called - calling|dream dreams dreamed - dreaming|believe believes believed - believing
care cares cared - caring|move moves moved - moving|watch watches watched - watching|touch touches touched - touching
scream screams screamed - screaming|wonder wonders wondered - wondering|pretend pretends pretended - pretending
belong belongs belonged - belonging|dance dances danced - dancing|shine shines shined - shining`
  .trim().split(/[|\n]/).map((v) => {
    const [base, s, past, pp, ing] = v.trim().split(' ')
    return { base, s, past, pp: pp === '-' ? past : pp, ing }
  })

const FORM = new Map()
for (const v of VERBS) for (const k of ['base', 's', 'past', 'pp', 'ing']) if (!FORM.has(v[k])) FORM.set(v[k], [v, k])

const PRONOUNS = new Set(['i', 'you', 'we', 'they'])
const BE_NOW = new Set(['am', 'is', 'are', "i'm", "you're", "we're", "they're", "he's", "she's", "it's"])
const BE_PAST = new Set(['was', 'were'])
const BE_ANY = new Set([...BE_NOW, ...BE_PAST, 'be', 'been', 'being', 'get', 'got'])
const HAVE = new Set(['have', 'has', "i've", "you've", "we've", "they've"])
const WILL = new Set(['will', "i'll", "you'll", "we'll", "they'll", "he'll", "she'll", "it'll"])

const core = (w) => w.replace(/^[,.!?;:"]+|[,.!?;:"]+$/g, '') // same chars as SongImporter.WordCore
const norm = (w) => core(w).toLowerCase().replace(/’/g, "'")

// -> { word, answer, tense, options } or null. Answer/options are lower case; the backend matches the word case-insensitively.
export function pickBlank(text) {
  const words = text.split(' ').filter(Boolean)
  for (let i = 1; i < words.length; i++) {
    const w = norm(words[i]), prev = norm(words[i - 1])
    if (!/^[a-z]+$/.test(w)) continue
    let tense = null
    const nextIsIng = i + 1 < words.length && FORM.get(norm(words[i + 1]))?.[1] === 'ing'
    if (BE_PAST.has(w) && !BE_ANY.has(prev) && !WILL.has(prev) && !nextIsIng) tense = 'SimplePast' // "was walking": blank the -ing
    else if (FORM.has(w)) {
      const [, form] = FORM.get(w)
      if (form === 'ing' && BE_NOW.has(prev)) tense = 'PresentContinuous'
      else if (form === 'ing' && BE_PAST.has(prev)) tense = 'PastContinuous'
      else if (form === 'pp' && HAVE.has(prev)) tense = 'PresentPerfect'
      else if (form === 'past' && HAVE.has(prev)) tense = 'PresentPerfect'
      else if (form === 'past' && !BE_ANY.has(prev) && !WILL.has(prev)) tense = 'SimplePast'
      else if (form === 'base' && WILL.has(prev)) tense = 'SimpleFuture'
      else if ((form === 'base' && PRONOUNS.has(prev)) || form === 's') tense = 'SimplePresent'
    }
    if (!tense) continue
    const options = BE_PAST.has(w) ? ['am', 'is', 'was', 'were']
      : (({ base, s, past, pp, ing }) => (tense === 'PresentPerfect' && pp !== past ? [base, past, pp, ing] : [base, s, past, ing]))(FORM.get(w)[0])
    return { word: i, answer: w, tense, options }
  }
  return null
}

// When captions have no per-word times: guess when the blank word is sung from how far into the line it is.
// shortcut: assumes an even pace, capped at ~400ms/word so a line followed by a long instrumental isn't stretched; fix by hand in "Atur waktu lirik".
export function estimateAt(line, nextT) {
  const words = line.text.split(' ').filter(Boolean)
  const span = Math.min((nextT ?? Infinity) - line.t, words.length * 400)
  const before = words.slice(0, line.blank.word).join(' ').length
  return Math.round(line.t + (span * before) / line.text.length)
}

// One blank per line (the model allows only one) on every line with a usable verb. Repeated lines (choruses)
// are asked once. Lines that already have a blank keep it, so this can top up an existing song.
export function addBlanks(lines) {
  const seen = new Set()
  for (const l of lines) {
    const key = l.text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    l.blank ??= pickBlank(l.text) ?? undefined
  }
  return lines
}
