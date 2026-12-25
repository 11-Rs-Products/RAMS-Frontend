// Two small tree transforms used when showing documents and answers.

const START = '\uE000', END = '\uE001'

/** Places invisible markers around text[start, end), stepping over list, heading and table syntax. */
export function withMarkers(text, start, end) {
  const lead = text.slice(start, end).match(/^(?:\s|#{1,6}\s|[-*+]\s|\d+\.\s|>\s?|\|\s?)*/)[0].length
  const from = Math.min(start + lead, end)
  // Table rules such as | --- | must stay exact, so the mark is closed and reopened around line breaks.
  const inside = text.slice(from, end).split('\n').map((line) => {
    if (!line.trim() || /^\s*\|[\s|:-]+\|?\s*$/.test(line)) return line
    const syntax = line.match(/^(?:\s|#{1,6}\s|[-*+]\s|\d+\.\s|>\s?|\|\s?)*/)[0]
    const tail = line.match(/\s*\|?\s*$/)[0]
    return syntax + START + line.slice(syntax.length, line.length - tail.length) + END + tail
  }).join('\n')
  return text.slice(0, from) + inside + text.slice(end)
}

const HOLDERS = new Set(['table', 'thead', 'tbody', 'tr', 'ul', 'ol'])

/** Turns the text between markers into <mark>, wherever the markdown put it. */
export function rehypeMark() {
  return (tree) => {
    let on = false
    const visit = (node) => {
      if (!node.children) return
      node.children = node.children.flatMap((child) => {
        if (child.type !== 'text') {
          visit(child)
          return [child]
        }
        return child.value.split(/([\uE000\uE001])/).flatMap((part) => {
          if (part === START || part === END) {
            on = part === START
            return []
          }
          if (!part) return []
          const plain = { type: 'text', value: part }
          // Gaps between cells and list items hold no words, and a mark there would become an extra column.
          if (!part.trim() && HOLDERS.has(node.tagName)) return [plain]
          return [on ? { type: 'element', tagName: 'mark', properties: {}, children: [plain] } : plain]
        })
      })
    }
    visit(tree)
  }
}

/** Turns [12] in an answer into a link the answer component can draw as a citation. */
export function remarkCitations() {
  return (tree) => {
    const visit = (node) => {
      if (!node.children || node.type === 'link' || node.type === 'code') return
      node.children = node.children.flatMap((child) => {
        if (child.type !== 'text') {
          visit(child)
          return [child]
        }
        return child.value.split(/(\s?\[\d{1,3}\])/).filter(Boolean).map((part) => {
          const number = part.match(/^\s?\[(\d{1,3})\]$/)?.[1]
          return number ? { type: 'link', url: `#cite-${number}`, children: [{ type: 'text', value: number }] } : { type: 'text', value: part }
        })
      })
    }
    visit(tree)
  }
}
