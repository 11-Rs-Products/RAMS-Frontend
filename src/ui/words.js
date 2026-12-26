export const plural = (count, one, many = `${one}s`) => `${count.toLocaleString()} ${count === 1 ? one : many}`

export function place(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function shortLink(url) {
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
}

const KIND_NAMES = {
  gdoc: 'Google Doc', gsheet: 'Google Sheet', gslides: 'Google Slides', gfolder: 'Drive folder', gfile: 'Drive file',
  pdf: 'PDF', word: 'Word document', sheet: 'Spreadsheet', slides: 'Presentation', text: 'Text file', file: 'File',
}
/** What a document is, and where it lives. */
export function about(document) {
  const name = KIND_NAMES[document.kind]
  const host = place(document.url)
  if (name && (!host || document.kind.startsWith('g'))) return name
  return name ? `${name}, ${host}` : host
}

export function ago(seconds) {
  const gap = Date.now() / 1000 - seconds
  if (gap < 60) return 'just now'
  if (gap < 3600) return `${Math.floor(gap / 60)} min ago`
  if (gap < 86400) return plural(Math.floor(gap / 3600), 'hour') + ' ago'
  if (gap < 86400 * 14) return plural(Math.floor(gap / 86400), 'day') + ' ago'
  return new Date(seconds * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}
