export function splitTextForRealtimeTts(text: string): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (!clean) return []
  if (clean.length <= 75) return [clean]

  const chunks: string[] = []
  let rest = clean
  let isFirst = true

  while (rest.length > 0) {
    const minLen = isFirst ? 24 : 55
    const maxLen = isFirst ? 88 : 165
    if (rest.length <= maxLen) {
      chunks.push(rest)
      break
    }

    const slice = rest.slice(0, maxLen)
    let cut = -1

    // Prefer sentence-ending punctuation
    const sentenceMatches = [...slice.matchAll(/[.!?…](?:\s+|$)/g)]
    for (let i = sentenceMatches.length - 1; i >= 0; i -= 1) {
      const endPos = (sentenceMatches[i].index ?? 0) + sentenceMatches[i][0].length
      if (endPos >= minLen) {
        cut = endPos
        break
      }
    }

    // Fallback to clause punctuation
    if (cut < 0) {
      const clauseMatches = [...slice.matchAll(/[,;:]\s+/g)]
      for (let i = clauseMatches.length - 1; i >= 0; i -= 1) {
        const endPos = (clauseMatches[i].index ?? 0) + clauseMatches[i][0].length
        if (endPos >= minLen) {
          cut = endPos
          break
        }
      }
    }

    // Fallback to last word space
    if (cut < 0) {
      const lastSpace = slice.lastIndexOf(' ')
      cut = lastSpace >= 12 ? lastSpace + 1 : maxLen
    }

    chunks.push(rest.slice(0, cut))
    rest = rest.slice(cut)
    isFirst = false
  }

  return chunks.filter((c) => c.length > 0)
}

interface WordSpan {
  word: string
  start: number
  end: number
}

function tokenizeWords(text: string): WordSpan[] {
  const spans: WordSpan[] = []
  const re = /\S+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    spans.push({ word: m[0], start: m.index, end: m.index + m[0].length })
  }
  return spans
}

interface CaptionPage {
  lines: WordSpan[][]
  startChar: number
  endChar: number
}

function buildCaptionPages(words: WordSpan[], maxCharsPerLine = 46, maxLines = 2): CaptionPage[] {
  if (!words.length) return []
  const pages: CaptionPage[] = []
  let currentLines: WordSpan[][] = [[]]
  let currentLineLen = 0

  const flushPage = () => {
    const nonEmpty = currentLines.filter((l) => l.length > 0)
    if (!nonEmpty.length) return
    const firstWord = nonEmpty[0][0]
    const lastLine = nonEmpty[nonEmpty.length - 1]
    const lastWord = lastLine[lastLine.length - 1]
    pages.push({ lines: nonEmpty, startChar: firstWord.start, endChar: lastWord.end })
    currentLines = [[]]
    currentLineLen = 0
  }

  for (const w of words) {
    const addLen = currentLineLen === 0 ? w.word.length : currentLineLen + 1 + w.word.length
    if (addLen > maxCharsPerLine && currentLineLen > 0) {
      if (currentLines.length < maxLines) {
        currentLines.push([w])
        currentLineLen = w.word.length
      } else {
        flushPage()
        currentLines = [[w]]
        currentLineLen = w.word.length
      }
    } else {
      currentLines[currentLines.length - 1].push(w)
      currentLineLen = addLen
    }

    // Start a clean subtitle page after strong sentence punctuation once we have a substantial cue
    const endsSentence = /[.!?…][»"”)]*$/.test(w.word)
    const totalPageChars = currentLines.reduce(
      (sum, line) => sum + line.reduce((s, item, idx) => s + item.word.length + (idx > 0 ? 1 : 0), 0),
      0
    )
    if (endsSentence && (currentLines.length >= maxLines || totalPageChars >= Math.floor(maxCharsPerLine * 0.72))) {
      flushPage()
    }
  }

  flushPage()
  return pages
}

export function captionWindowForSpokenText(
  text: string,
  revealedChars: number,
  maxCharsPerLine = 46
): string {
  if (!text || revealedChars <= 0) return ''
  const words = tokenizeWords(text)
  if (!words.length) return ''

  // Reveal the full word as soon as its first character starts playing
  let visibleCount = 0
  for (let i = 0; i < words.length; i += 1) {
    if (words[i].start < revealedChars) {
      visibleCount = i + 1
    } else {
      break
    }
  }
  if (visibleCount === 0) return ''

  const activeWord = words[visibleCount - 1]
  const pages = buildCaptionPages(words, maxCharsPerLine, 2)
  const page =
    pages.find((p) => activeWord.start >= p.startChar && activeWord.end <= p.endChar) ||
    pages[pages.length - 1]

  if (!page) return ''

  const renderedLines: string[] = []
  for (const line of page.lines) {
    const spokenInLine = line.filter((w) => w.start < revealedChars).map((w) => w.word)
    if (spokenInLine.length > 0) {
      renderedLines.push(spokenInLine.join(' '))
    }
  }
  return renderedLines.join('\n')
}

export function captionWindowForLiveRoom(text: string, maxCharsPerLine = 46): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  const words = tokenizeWords(clean)
  if (!words.length) return ''

  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    if (!cur) {
      cur = w.word
    } else if (cur.length + 1 + w.word.length <= maxCharsPerLine) {
      cur = `${cur} ${w.word}`
    } else {
      lines.push(cur)
      cur = w.word
    }
  }
  if (cur) lines.push(cur)
  return lines.slice(-2).join('\n')
}
