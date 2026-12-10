import 'server-only'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'

/**
 * Print-ready letters. Each letter is followed by copies of its enclosures (ID, proof of address),
 * so one PDF prints a complete mailing for each bureau. The PDF is built on demand and never saved,
 * because it can contain the client's full SSN.
 */

export type Enclosure = { name: string; mime: string; bytes: Uint8Array }
export type PrintLetter = { body: string; enclosures: Enclosure[] }

const W = 612, H = 792, M = 72 // US Letter, 1-inch margins
const SIZE = 11, LEAD = 15

export async function buildPrintPdf(letters: PrintLetter[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle('Dispute letters')
  pdf.setProducer('Fourth Quarter Portal')
  const font = await pdf.embedFont(StandardFonts.TimesRoman)
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold)
  for (const l of letters) {
    drawLetter(pdf, l.body, font, bold)
    for (const e of l.enclosures) await addEnclosure(pdf, e, font)
  }
  return pdf.save()
}

function drawLetter(pdf: PDFDocument, body: string, font: PDFFont, bold: PDFFont) {
  let page = pdf.addPage([W, H])
  let y = H - M
  const newPage = () => { page = pdf.addPage([W, H]); y = H - M }
  for (const raw of body.split('\n')) {
    const heading = raw.startsWith('# ') ? 1 : raw.startsWith('## ') ? 2 : 0
    const text = safe(raw.replace(/^#{1,2} /, ''))
    const f = heading ? bold : font
    const indent = raw.match(/^\s+/)?.[0].length ? 18 : 0
    if (!text.trim()) { y -= LEAD * 0.6; continue }
    if (heading === 2) y -= 4
    for (const line of wrap(text.trim(), f, SIZE, W - 2 * M - indent)) {
      if (y < M + LEAD) newPage()
      page.drawText(line, { x: M + indent, y, size: SIZE, font: f, color: rgb(0, 0, 0) })
      y -= LEAD
    }
    if (heading) y -= 2
  }
}

async function addEnclosure(pdf: PDFDocument, e: Enclosure, font: PDFFont) {
  try {
    if (e.mime === 'application/pdf') {
      const src = await PDFDocument.load(e.bytes, { ignoreEncryption: true })
      const pages = await pdf.copyPages(src, src.getPageIndices())
      pages.forEach((p) => pdf.addPage(p))
      return
    }
    if (e.mime === 'image/jpeg' || e.mime === 'image/png') {
      const img = e.mime === 'image/png' ? await pdf.embedPng(e.bytes) : await pdf.embedJpg(e.bytes)
      const page = pdf.addPage([W, H])
      const maxW = W - 2 * M, maxH = H - 2 * M - 20
      const s = Math.min(maxW / img.width, maxH / img.height, 1.5)
      const w = img.width * s, h = img.height * s
      page.drawText(safe(`Enclosure: ${e.name}`), { x: M, y: H - M + 20, size: 9, font, color: rgb(0.35, 0.35, 0.35) })
      page.drawImage(img, { x: (W - w) / 2, y: H - M - h, width: w, height: h })
      return
    }
  } catch {
    // fall through to the placeholder page
  }
  placeholder(pdf.addPage([W, H]), e, font)
}

function placeholder(page: PDFPage, e: Enclosure, font: PDFFont) {
  const lines = [
    `Enclosure: ${e.name}`,
    '',
    'This file could not be added to the PDF automatically',
    `(${e.mime === 'image/heic' ? 'iPhone HEIC photo' : e.mime === 'image/webp' ? 'WebP image' : 'unreadable file'}).`,
    'Open it from the client page, print it, and put it in the envelope here.',
    'Tip: ask the client to upload a JPG or PDF next time.',
  ]
  lines.forEach((l, i) => page.drawText(safe(l), { x: M, y: H - M - i * 18, size: 12, font }))
}

function wrap(text: string, f: PDFFont, size: number, max: number): string[] {
  const out: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (f.widthOfTextAtSize(next, size) <= max) { line = next; continue }
    if (line) out.push(line)
    line = word
    while (f.widthOfTextAtSize(line, size) > max) {
      let cut = line.length - 1
      while (cut > 1 && f.widthOfTextAtSize(line.slice(0, cut), size) > max) cut--
      out.push(line.slice(0, cut))
      line = line.slice(cut)
    }
  }
  if (line) out.push(line)
  return out
}

/** The built-in PDF fonts only cover Windows-1252. Swap anything else for a close ASCII character. */
const OK = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ')
function safe(s: string) {
  return s.replace(/\t/g, '    ').split('').map((c) => {
    const code = c.charCodeAt(0)
    if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255) || OK.has(c)) return c
    if (c === '‐' || c === '‑' || c === '‒') return '-'
    if (c === '′') return "'"
    return '?'
  }).join('')
}
