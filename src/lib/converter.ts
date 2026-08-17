export type FileKind = 'image' | 'pdf' | 'document' | 'data' | 'audio' | 'video' | 'unknown'

export type OutputFormat = {
  id: string
  label: string
  extension: string
  description: string
}

export type ConversionResult = {
  blob: Blob
  fileName: string
  format: OutputFormat
}

const FORMATS: Record<string, OutputFormat> = {
  png: { id: 'png', label: 'PNG', extension: 'png', description: 'Lossless image' },
  jpg: { id: 'jpg', label: 'JPG', extension: 'jpg', description: 'Smaller image' },
  webp: { id: 'webp', label: 'WEBP', extension: 'webp', description: 'Modern image' },
  pdf: { id: 'pdf', label: 'PDF', extension: 'pdf', description: 'Portable document' },
  txt: { id: 'txt', label: 'TXT', extension: 'txt', description: 'Plain text' },
  md: { id: 'md', label: 'MD', extension: 'md', description: 'Markdown' },
  html: { id: 'html', label: 'HTML', extension: 'html', description: 'Web document' },
  docx: { id: 'docx', label: 'DOCX', extension: 'docx', description: 'Word document' },
  json: { id: 'json', label: 'JSON', extension: 'json', description: 'Structured data' },
  csv: { id: 'csv', label: 'CSV', extension: 'csv', description: 'Comma-separated' },
  tsv: { id: 'tsv', label: 'TSV', extension: 'tsv', description: 'Tab-separated' },
  xlsx: { id: 'xlsx', label: 'XLSX', extension: 'xlsx', description: 'Excel workbook' },
  wav: { id: 'wav', label: 'WAV', extension: 'wav', description: 'Uncompressed audio' },
}

const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'svg']
const DATA_EXTENSIONS = ['json', 'csv', 'tsv', 'xlsx']
const DOCUMENT_EXTENSIONS = ['txt', 'md', 'markdown', 'html', 'htm', 'docx']
const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'aac', 'ogg', 'oga', 'flac', 'wav']
const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v', 'ogv']

export const ACCEPTED_FILES = [
  ...IMAGE_EXTENSIONS,
  'pdf',
  ...DOCUMENT_EXTENSIONS,
  ...DATA_EXTENSIONS,
  ...AUDIO_EXTENSIONS,
  ...VIDEO_EXTENSIONS,
].map((extension) => `.${extension}`).join(',')

export function getExtension(file: File): string {
  return file.name.split('.').pop()?.toLowerCase() ?? ''
}

export function getFileKind(file: File): FileKind {
  const extension = getExtension(file)
  if (file.type.startsWith('image/') || IMAGE_EXTENSIONS.includes(extension)) return 'image'
  if (file.type === 'application/pdf' || extension === 'pdf') return 'pdf'
  if (file.type.startsWith('audio/') || AUDIO_EXTENSIONS.includes(extension)) return 'audio'
  if (file.type.startsWith('video/') || VIDEO_EXTENSIONS.includes(extension)) return 'video'
  if (DATA_EXTENSIONS.includes(extension)) return 'data'
  if (DOCUMENT_EXTENSIONS.includes(extension) || file.type.startsWith('text/')) return 'document'
  return 'unknown'
}

export function getSourceLabel(file: File): string {
  const extension = getExtension(file)
  return (extension || file.type.split('/').pop() || 'FILE').toUpperCase()
}

export function getTargets(file: File): OutputFormat[] {
  const kind = getFileKind(file)
  const extension = getExtension(file)
  let targets: string[] = []

  if (kind === 'image') targets = ['png', 'jpg', 'webp', 'pdf']
  if (kind === 'pdf') targets = ['png', 'jpg', 'txt']
  if (kind === 'audio') targets = ['wav']
  if (kind === 'video') targets = ['jpg', 'png', 'webp']
  if (extension === 'docx') targets = ['pdf', 'txt', 'html']
  if (extension === 'xlsx') targets = ['csv', 'tsv', 'json', 'txt', 'pdf']
  if (['txt'].includes(extension)) targets = ['pdf', 'docx', 'md', 'html']
  if (['md', 'markdown'].includes(extension)) targets = ['pdf', 'docx', 'html', 'txt']
  if (['html', 'htm'].includes(extension)) targets = ['pdf', 'docx', 'md', 'txt']
  if (extension === 'json') targets = ['csv', 'tsv', 'xlsx', 'txt', 'pdf']
  if (extension === 'csv') targets = ['xlsx', 'json', 'tsv', 'txt', 'pdf']
  if (extension === 'tsv') targets = ['xlsx', 'json', 'csv', 'txt', 'pdf']

  return targets.filter((id) => id !== extension && !(extension === 'jpeg' && id === 'jpg')).map((id) => FORMATS[id])
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** index
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`
}

function baseName(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'converted-file'
}

function blobFromText(content: string, mime: string): Blob {
  return new Blob([content], { type: `${mime};charset=utf-8` })
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('The browser could not encode this image.')), type, quality)
  })
}

async function fileToImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

function fitDimensions(width: number, height: number, maxDimension = 6000) {
  const scale = Math.min(1, maxDimension / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

async function imageToCanvas(file: File): Promise<HTMLCanvasElement> {
  const image = await fileToImage(file)
  const size = fitDimensions(image.naturalWidth, image.naturalHeight)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas rendering is not available in this browser.')
  context.drawImage(image, 0, 0, size.width, size.height)
  return canvas
}

async function imageToRaster(file: File, target: string, quality: number): Promise<Blob> {
  const canvas = await imageToCanvas(file)
  if (target === 'jpg') {
    const flattened = document.createElement('canvas')
    flattened.width = canvas.width
    flattened.height = canvas.height
    const context = flattened.getContext('2d')
    if (!context) throw new Error('Canvas rendering is not available in this browser.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, flattened.width, flattened.height)
    context.drawImage(canvas, 0, 0)
    return canvasToBlob(flattened, 'image/jpeg', quality)
  }
  return canvasToBlob(canvas, `image/${target}`, quality)
}

async function imageToPdf(file: File): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib')
  const canvas = await imageToCanvas(file)
  const png = await canvasToBlob(canvas, 'image/png')
  const pdf = await PDFDocument.create()
  const embedded = await pdf.embedPng(await png.arrayBuffer())
  const maxWidth = 595.28
  const maxHeight = 841.89
  const scale = Math.min(maxWidth / embedded.width, maxHeight / embedded.height, 1)
  const width = embedded.width * scale
  const height = embedded.height * scale
  const page = pdf.addPage([Math.max(width, 72), Math.max(height, 72)])
  page.drawImage(embedded, { x: 0, y: 0, width, height })
  return new Blob([await pdf.save()], { type: 'application/pdf' })
}

async function loadPdf(file: File) {
  const [pdfjs, workerModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default
  const bytes = new Uint8Array(await file.arrayBuffer())
  return pdfjs.getDocument({ data: bytes }).promise
}

async function pdfToText(file: File): Promise<string> {
  const pdf = await loadPdf(file)
  const pages: string[] = []
  for (let index = 1; index <= pdf.numPages; index += 1) {
    const page = await pdf.getPage(index)
    const content = await page.getTextContent()
    const lines = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean)
      .join(' ')
    pages.push(lines)
  }
  return pages.join('\n\n')
}

async function pdfToImage(file: File, target: 'png' | 'jpg', quality: number): Promise<Blob> {
  const pdf = await loadPdf(file)
  const page = await pdf.getPage(1)
  const viewport = page.getViewport({ scale: 2 })
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas rendering is not available in this browser.')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: context, viewport }).promise
  return canvasToBlob(canvas, target === 'jpg' ? 'image/jpeg' : 'image/png', quality)
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function markdownToHtml(markdown: string): string {
  const inline = (line: string) => escapeHtml(line)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>')

  const blocks = markdown.split(/\r?\n/)
  let inList = false
  const output: string[] = []
  for (const rawLine of blocks) {
    const line = rawLine.trimEnd()
    const listMatch = line.match(/^\s*[-*+]\s+(.+)/)
    if (listMatch) {
      if (!inList) output.push('<ul>')
      output.push(`<li>${inline(listMatch[1])}</li>`)
      inList = true
      continue
    }
    if (inList) {
      output.push('</ul>')
      inList = false
    }
    const heading = line.match(/^(#{1,6})\s+(.+)/)
    if (heading) output.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`)
    else if (!line) output.push('')
    else output.push(`<p>${inline(line)}</p>`)
  }
  if (inList) output.push('</ul>')
  return `<!doctype html>\n<html><head><meta charset="utf-8"><title>Converted document</title></head><body>\n${output.join('\n')}\n</body></html>`
}

function htmlToMarkdown(html: string): string {
  const documentNode = new DOMParser().parseFromString(html, 'text/html')
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
    if (!(node instanceof HTMLElement)) return ''
    const content = Array.from(node.childNodes).map(walk).join('')
    const tag = node.tagName.toLowerCase()
    if (/^h[1-6]$/.test(tag)) return `${'#'.repeat(Number(tag[1]))} ${content.trim()}\n\n`
    if (tag === 'strong' || tag === 'b') return `**${content}**`
    if (tag === 'em' || tag === 'i') return `*${content}*`
    if (tag === 'code') return `\`${content}\``
    if (tag === 'a') return `[${content}](${node.getAttribute('href') ?? ''})`
    if (tag === 'li') return `- ${content.trim()}\n`
    if (tag === 'br') return '\n'
    if (['p', 'div', 'section', 'article', 'ul', 'ol'].includes(tag)) return `${content.trim()}\n\n`
    return content
  }
  return walk(documentNode.body).replace(/\n{3,}/g, '\n\n').trim()
}

function markdownToText(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/`(.+?)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '• ')
}

function parseDelimited(input: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index]
    if (character === '"') {
      if (quoted && input[index + 1] === '"') {
        cell += '"'
        index += 1
      } else quoted = !quoted
    } else if (character === delimiter && !quoted) {
      row.push(cell)
      cell = ''
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && input[index + 1] === '\n') index += 1
      row.push(cell)
      if (row.some((value) => value.length > 0)) rows.push(row)
      row = []
      cell = ''
    } else cell += character
  }
  row.push(cell)
  if (row.some((value) => value.length > 0)) rows.push(row)
  return rows
}

function rowsToDelimited(rows: unknown[][], delimiter: string): string {
  return rows.map((row) => row.map((value) => {
    const stringValue = value == null ? '' : String(value)
    return /["\r\n,\t]/.test(stringValue) ? `"${stringValue.replace(/"/g, '""')}"` : stringValue
  }).join(delimiter)).join('\r\n')
}

function rowsToJson(rows: unknown[][]): string {
  if (!rows.length) return '[]'
  const headers = rows[0].map((header, index) => String(header || `column_${index + 1}`))
  const records = rows.slice(1).map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ''])))
  return JSON.stringify(records, null, 2)
}

function jsonToRows(input: string): unknown[][] {
  const value: unknown = JSON.parse(input)
  const records = Array.isArray(value) ? value : [value]
  if (!records.length) return []
  if (records.every((record) => record !== null && typeof record === 'object' && !Array.isArray(record))) {
    const headers = Array.from(new Set(records.flatMap((record) => Object.keys(record as Record<string, unknown>))))
    return [headers, ...records.map((record) => headers.map((header) => {
      const item = (record as Record<string, unknown>)[header]
      return typeof item === 'object' && item !== null ? JSON.stringify(item) : item ?? ''
    }))]
  }
  return [['value'], ...records.map((record) => [typeof record === 'object' ? JSON.stringify(record) : record])]
}

async function workbookToRows(file: File): Promise<unknown[][]> {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(await file.arrayBuffer())
  const sheet = workbook.worksheets[0]
  if (!sheet) return []
  const rows: unknown[][] = []
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values = row.values as unknown[]
    rows.push(values.slice(1).map((value) => {
      if (value && typeof value === 'object' && 'text' in value) return String(value.text)
      if (value && typeof value === 'object' && 'result' in value) return String(value.result ?? '')
      return value ?? ''
    }))
  })
  return rows
}

async function rowsToWorkbook(rows: unknown[][]): Promise<Blob> {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Morph File Converter'
  const sheet = workbook.addWorksheet('Converted data')
  rows.forEach((row) => sheet.addRow(row))
  const header = sheet.getRow(1)
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF191916' } }
  sheet.columns.forEach((column) => {
    let width = 12
    column.eachCell?.({ includeEmpty: false }, (cell) => { width = Math.min(42, Math.max(width, String(cell.value ?? '').length + 2)) })
    column.width = width
  })
  const buffer = await workbook.xlsx.writeBuffer()
  return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

async function getRows(file: File): Promise<unknown[][]> {
  const extension = getExtension(file)
  if (extension === 'xlsx') return workbookToRows(file)
  const text = await file.text()
  if (extension === 'json') return jsonToRows(text)
  return parseDelimited(text, extension === 'tsv' ? '\t' : ',')
}

async function fileToPlainText(file: File): Promise<string> {
  const extension = getExtension(file)
  if (extension === 'pdf') return pdfToText(file)
  if (extension === 'docx') {
    const mammoth = await import('mammoth')
    return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value
  }
  if (extension === 'xlsx') return rowsToDelimited(await workbookToRows(file), '\t')
  const text = await file.text()
  if (extension === 'html' || extension === 'htm') return new DOMParser().parseFromString(text, 'text/html').body.textContent?.trim() ?? ''
  if (extension === 'md' || extension === 'markdown') return markdownToText(text)
  if (extension === 'json') return JSON.stringify(JSON.parse(text), null, 2)
  return text
}

function wrapText(text: string, font: { widthOfTextAtSize(value: string, size: number): number }, fontSize: number, width: number): string[] {
  // PDF's built-in Helvetica font is limited to WinAnsi characters.
  // eslint-disable-next-line no-control-regex
  const paragraphs = text.replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '?').split(/\r?\n/)
  const lines: string[] = []
  for (const paragraph of paragraphs) {
    if (!paragraph) {
      lines.push('')
      continue
    }
    let line = ''
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(candidate, fontSize) <= width) line = candidate
      else {
        if (line) lines.push(line)
        line = word
      }
    }
    if (line) lines.push(line)
  }
  return lines
}

async function textToPdf(text: string, title: string): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const pageSize: [number, number] = [595.28, 841.89]
  const margin = 54
  const fontSize = 10.5
  const lineHeight = 15
  const lines = wrapText(text, font, fontSize, pageSize[0] - margin * 2)
  let page = pdf.addPage(pageSize)
  let y = pageSize[1] - margin
  page.drawText(title.replace(/[^\x20-\xFF]/g, '?').slice(0, 70), { x: margin, y, size: 15, font: bold, color: rgb(0.08, 0.08, 0.07) })
  y -= 30
  for (const line of lines) {
    if (y < margin) {
      page = pdf.addPage(pageSize)
      y = pageSize[1] - margin
    }
    page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.12, 0.12, 0.1) })
    y -= lineHeight
  }
  return new Blob([await pdf.save()], { type: 'application/pdf' })
}

async function textToDocx(text: string): Promise<Blob> {
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx')
  const children = text.split(/\r?\n/).map((line) => {
    const heading = line.match(/^(#{1,3})\s+(.+)/)
    if (heading) {
      const levels = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3]
      return new Paragraph({ text: heading[2], heading: levels[heading[1].length - 1] })
    }
    return new Paragraph({ children: [new TextRun(line)] })
  })
  const document = new Document({ sections: [{ properties: {}, children }] })
  return Packer.toBlob(document)
}

async function videoToImage(file: File, target: 'png' | 'jpg' | 'webp', quality: number): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const video = document.createElement('video')
    video.muted = true
    video.preload = 'metadata'
    video.src = url
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('This browser could not decode the video.'))
    })
    if (video.duration > 0.2) {
      video.currentTime = Math.min(1, video.duration / 3)
      await new Promise<void>((resolve) => { video.onseeked = () => resolve() })
    }
    const size = fitDimensions(video.videoWidth, video.videoHeight)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas rendering is not available in this browser.')
    context.drawImage(video, 0, 0, size.width, size.height)
    return canvasToBlob(canvas, target === 'jpg' ? 'image/jpeg' : `image/${target}`, quality)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function audioBufferToWav(buffer: AudioBuffer): Blob {
  const channels = Math.min(buffer.numberOfChannels, 2)
  const frameCount = buffer.length
  const output = new ArrayBuffer(44 + frameCount * channels * 2)
  const view = new DataView(output)
  const writeText = (offset: number, value: string) => Array.from(value).forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)))
  writeText(0, 'RIFF')
  view.setUint32(4, 36 + frameCount * channels * 2, true)
  writeText(8, 'WAVE')
  writeText(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channels, true)
  view.setUint32(24, buffer.sampleRate, true)
  view.setUint32(28, buffer.sampleRate * channels * 2, true)
  view.setUint16(32, channels * 2, true)
  view.setUint16(34, 16, true)
  writeText(36, 'data')
  view.setUint32(40, frameCount * channels * 2, true)
  let offset = 44
  for (let frame = 0; frame < frameCount; frame += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[frame]))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }
  return new Blob([output], { type: 'audio/wav' })
}

async function audioToWav(file: File): Promise<Blob> {
  const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextClass) throw new Error('Audio conversion is not supported in this browser.')
  const context = new AudioContextClass()
  try {
    return audioBufferToWav(await context.decodeAudioData(await file.arrayBuffer()))
  } finally {
    await context.close()
  }
}

export async function convertFile(file: File, targetId: string, quality = 0.9): Promise<ConversionResult> {
  const target = FORMATS[targetId]
  if (!target || !getTargets(file).some((item) => item.id === targetId)) throw new Error('That conversion is not available for this file.')
  const kind = getFileKind(file)
  const extension = getExtension(file)
  let blob: Blob

  if (kind === 'image') {
    blob = targetId === 'pdf' ? await imageToPdf(file) : await imageToRaster(file, targetId, quality)
  } else if (kind === 'pdf') {
    blob = targetId === 'txt'
      ? blobFromText(await pdfToText(file), 'text/plain')
      : await pdfToImage(file, targetId as 'png' | 'jpg', quality)
  } else if (kind === 'audio') {
    blob = await audioToWav(file)
  } else if (kind === 'video') {
    blob = await videoToImage(file, targetId as 'png' | 'jpg' | 'webp', quality)
  } else if (targetId === 'xlsx') {
    blob = await rowsToWorkbook(await getRows(file))
  } else if (['csv', 'tsv', 'json'].includes(targetId)) {
    const rows = await getRows(file)
    const content = targetId === 'json' ? rowsToJson(rows) : rowsToDelimited(rows, targetId === 'tsv' ? '\t' : ',')
    blob = blobFromText(content, targetId === 'json' ? 'application/json' : 'text/plain')
  } else if (targetId === 'html') {
    if (extension === 'docx') {
      const mammoth = await import('mammoth')
      const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })
      blob = blobFromText(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(baseName(file.name))}</title></head><body>${result.value}</body></html>`, 'text/html')
    } else {
      const text = await file.text()
      blob = blobFromText(extension === 'md' || extension === 'markdown' ? markdownToHtml(text) : `<!doctype html><html><head><meta charset="utf-8"></head><body><pre>${escapeHtml(text)}</pre></body></html>`, 'text/html')
    }
  } else if (targetId === 'md') {
    const text = await file.text()
    blob = blobFromText(['html', 'htm'].includes(extension) ? htmlToMarkdown(text) : text, 'text/markdown')
  } else if (targetId === 'txt') {
    blob = blobFromText(await fileToPlainText(file), 'text/plain')
  } else if (targetId === 'pdf') {
    blob = await textToPdf(await fileToPlainText(file), baseName(file.name))
  } else if (targetId === 'docx') {
    blob = await textToDocx(extension === 'md' || extension === 'markdown' ? await file.text() : await fileToPlainText(file))
  } else {
    throw new Error('This conversion is not available yet.')
  }

  return { blob, fileName: `${baseName(file.name)}.${target.extension}`, format: target }
}
