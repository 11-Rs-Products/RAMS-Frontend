// Reads answers aloud with the voices this device already has, and remembers which one someone prefers.
import { useSyncExternalStore } from 'react'

const synth = window.speechSynthesis
const KEY = 'rams.voice'

// Joke and robotic voices that systems list next to the real ones.
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|fred|good news|hysterical|jester|junior|kathy|organ|pipe organ|princess|ralph|superstar|trinoids|whisper|wobble|zarvox|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i
const FEMALE = /\b(female|woman|agnes|allison|amelie|ana|anna|aria|ava|bella|catherine|clara|emily|emma|fiona|hazel|heather|heera|isha|jane|jenny|joana|joelle|karen|kate|leah|libby|linda|lekha|martha|matilda|michelle|milena|moira|molly|monica|mónica|natasha|neerja|nicky|noelle|paulina|samantha|sangeeta|serena|siri female|sonia|stephanie|susan|tessa|veena|victoria|yuna|zira|zoe|zosia|kyoko|tingting|ting-ting|alice|ellen|sara|laura|nora|satu|zuzana|melina|carmit|damayanti|ioana|iveta|luciana|kanya|mariska|meijia|sinji|google us english|google हिन्दी|google français|google deutsch)\b/i
const MALE = /\b(male|man|aaron|alex|andrew|arthur|brian|bruce|christopher|connor|daniel|david|diego|eric|evan|george|gordon|guy|jamie|jorge|juan|lee|liam|luca|luke|mark|mitchell|nathan|oliver|prabhat|ravi|rishi|roger|ryan|steffan|thomas|tom|william|xander|yuri|maged|otoya|hemant)\b/i
const ACCENTS = {
  'en-US': 'American', 'en-GB': 'British', 'en-IN': 'Indian', 'en-AU': 'Australian', 'en-IE': 'Irish', 'en-ZA': 'South African',
  'en-CA': 'Canadian', 'en-NZ': 'New Zealand', 'en-SG': 'Singaporean', 'en-NG': 'Nigerian', 'en-KE': 'Kenyan', 'en-PH': 'Filipino', 'en-HK': 'Hong Kong',
}

const listeners = new Set()
const tell = () => listeners.forEach((listener) => listener())
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener) }

let known = []
let speaking = null // what is being read, so its button can show it
let turn = 0

function describe(voice) {
  const lang = voice.lang.replace('_', '-')
  const scottish = /scotland/i.test(lang) || /^fiona\b/i.test(voice.name)
  const accent = scottish ? 'Scottish' : ACCENTS[lang.slice(0, 5)] ?? (lang.startsWith('en') ? 'Other English' : null)
  const gender = /female/i.test(voice.name) ? 'female' : /\bmale/i.test(voice.name) ? 'male' : FEMALE.test(voice.name) ? 'female' : MALE.test(voice.name) ? 'male' : ''
  const quality = /natural|neural|premium|siri/i.test(voice.name) ? 3 : /enhanced|google|online/i.test(voice.name) ? 2 : /compact|espeak/i.test(voice.name + voice.voiceURI) ? 0 : 1
  const name = voice.name.replace(/^(Microsoft|Google|Apple)\s+/i, '').replace(/\s*Online\s*/i, ' ').replace(/\s*[-(].*$/, '').trim()
  return { id: voice.voiceURI, voice, lang, accent, gender, quality, name: /english|^uk |^us /i.test(name) ? `Google ${accent ?? ''}`.trim() : name }
}

function refresh() {
  const seen = new Set()
  known = (synth?.getVoices() ?? []).filter((voice) => !NOVELTY.test(voice.name)).map(describe)
    .sort((a, b) => b.quality - a.quality || a.name.localeCompare(b.name))
    .filter((item) => { // the same speaker is often listed in several qualities: keep the best
      const key = `${item.name}|${item.lang}|${item.gender}`
      return !seen.has(key) && seen.add(key)
    })
  tell()
}
if (synth) {
  refresh()
  synth.addEventListener?.('voiceschanged', refresh)
}

let prefs = { accent: '', gender: '', id: '', rate: 1 }
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(KEY)) } } catch { /* first visit */ }

export function setVoice(values) {
  prefs = { ...prefs, ...values }
  localStorage.setItem(KEY, JSON.stringify(prefs))
  tell()
}

export const canSpeak = Boolean(synth)
export const useVoices = () => useSyncExternalStore(subscribe, () => known)
export const useVoice = () => useSyncExternalStore(subscribe, () => prefs)
export const useSpeaking = () => useSyncExternalStore(subscribe, () => speaking)

const PLEASANT = ['Samantha', 'Karen', 'Moira', 'Tessa', 'Rishi']
const rank = (item) => (PLEASANT.indexOf(item.name) + 1) || (/^daniel$/i.test(item.name) ? 99 : 50)

/** English voices that fit, best first. Someone in India hears an Indian voice until they choose otherwise. */
export function fitting(list, { accent, gender }) {
  const local = ACCENTS[navigator.language] ?? 'American'
  return list.filter((item) => item.accent && (!accent || item.accent === accent) && (!gender || item.gender === gender))
    .sort((a, b) => b.quality - a.quality || (b.accent === local && rank(b) < 99) - (a.accent === local && rank(a) < 99) || rank(a) - rank(b))
}
export const accentsIn = (list) => [...new Set(list.map((item) => item.accent).filter(Boolean))].sort()

const SCRIPTS = [[/[\u0900-\u097f]/, 'hi'], [/[\u0980-\u09ff]/, 'bn'], [/[\u0b80-\u0bff]/, 'ta'], [/[\u0c00-\u0c7f]/, 'te'], [/[\u0600-\u06ff]/, 'ar'],
  [/[\u0590-\u05ff]/, 'he'], [/[\u3040-\u30ff]/, 'ja'], [/[\uac00-\ud7af]/, 'ko'], [/[\u4e00-\u9fff]/, 'zh'], [/[\u0400-\u04ff]/, 'ru'], [/[\u0370-\u03ff]/, 'el'], [/[\u0e00-\u0e7f]/, 'th']]

function voiceFor(text) {
  const other = SCRIPTS.find(([letters]) => (text.match(new RegExp(letters, 'g')) ?? []).length > text.length * 0.25)
  if (other) return known.find((item) => item.lang.startsWith(other[1]))
  return known.find((item) => item.id === prefs.id) ?? fitting(known, prefs)[0] ?? fitting(known, {})[0]
}

/** An answer as someone would say it: no marks, addresses or table bars. */
export function spoken(markdown) {
  return markdown
    .replace(/\s?\[\d{1,3}\](?!\()/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/(?:www\.)?([^\s/]+)\S*/g, '$1')
    .replace(/^\|[\s|:-]+\|$/gm, '')
    .replace(/^\|(.+)\|$/gm, (_, row) => `${row.split('|').map((cell) => cell.trim()).filter(Boolean).join(', ')}.`)
    .replace(/^\s*(?:[-*>]|#+)\s+/gm, '')
    .replace(/[*`_]/g, '')
    .replace(/([^.!?:;,\n])\n+/g, '$1.\n')
    .trim()
}

/** Short pieces: some browsers fall silent partway through a long one. */
export function pieces(text) {
  const found = []
  for (const sentence of text.split(/(?<=[.!?]["”’)]*)\s+|(?<=[。！？])|\n+/)) { // a point inside 16.8 doesn't end a sentence
    let rest = sentence.trim()
    while (rest.length > 220) {
      const cut = Math.max(rest.lastIndexOf(', ', 200), rest.lastIndexOf(' ', 200))
      found.push(rest.slice(0, cut > 40 ? cut + 1 : 200))
      rest = rest.slice(cut > 40 ? cut + 1 : 200).trim()
    }
    if (/[\p{L}\p{N}]/u.test(rest)) found.push(rest)
  }
  return found
}

export function hush() {
  turn++
  synth?.cancel()
  speaking = null
  tell()
}

/** `id` names what is being read. `using` tries out a voice without choosing it. */
export function say(id, text, using) {
  hush()
  const mine = turn
  const chosen = using ?? voiceFor(text)
  const queue = pieces(text)
  if (!queue.length) return
  speaking = id
  tell()
  const next = () => {
    if (mine !== turn) return
    const piece = queue.shift()
    if (!piece) return hush()
    const line = new SpeechSynthesisUtterance(piece)
    if (chosen) {
      line.voice = chosen.voice
      line.lang = chosen.lang
    }
    line.rate = prefs.rate
    line.onend = next
    line.onerror = (event) => { if (mine === turn && event.error !== 'interrupted' && event.error !== 'canceled') hush() }
    synth.speak(line)
  }
  setTimeout(next, 60) // cancelling and speaking in the same moment drops the first words in some browsers
}
