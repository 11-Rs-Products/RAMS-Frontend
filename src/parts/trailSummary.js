import { isReading } from '../state'
import { plural } from '../ui/words'

/** One honest sentence about how far the reading got. */
export default function trailSummary(source) {
  const read = source.documents.filter((item) => item.status === 'read')
  if (isReading(source)) return read.length ? `${plural(read.length, 'document')} read so far` : 'Opening it'
  if (source.waiting > 0) return `Read ${plural(read.length, 'document')} and stopped at the limit, with ${plural(source.waiting, 'link')} still unread.`
  if (source.reach === 'page' || read.length < 2) return `Read ${plural(read.length, 'document')}.`
  const deepest = Math.max(...read.map((item) => item.depth))
  const looped = source.documents.some((item) => item.links.loop || item.status === 'duplicate')
  return `Read ${plural(read.length, 'document')}, up to ${plural(deepest, 'link')} away. ${looped ? 'It stopped where the links led back to documents already read.' : 'There were no more documents to follow.'}`
}
