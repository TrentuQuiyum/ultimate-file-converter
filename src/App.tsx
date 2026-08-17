import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  Braces,
  Check,
  Clock3,
  Download,
  FileImage,
  FileText,
  FileType2,
  Film,
  Headphones,
  Image as ImageIcon,
  Info,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Table2,
  UploadCloud,
  X,
  Zap,
} from 'lucide-react'
import {
  ACCEPTED_FILES,
  convertFile,
  formatBytes,
  getExtension,
  getFileKind,
  getSourceLabel,
  getTargets,
  type ConversionResult,
  type FileKind,
  type OutputFormat,
} from './lib/converter'

type ConversionState = 'ready' | 'converting' | 'done'

type HistoryEntry = {
  id: string
  name: string
  from: string
  to: string
  size: number
  createdAt: number
}

const formatGroups = [
  { icon: ImageIcon, title: 'Images', formats: 'PNG · JPG · WEBP · SVG · GIF · BMP · AVIF', note: 'Resize-safe raster conversion and image-to-PDF.' },
  { icon: FileText, title: 'Documents', formats: 'PDF · DOCX · TXT · MD · HTML', note: 'Extract, reflow and export readable documents.' },
  { icon: Table2, title: 'Tables & data', formats: 'CSV · TSV · JSON · XLSX', note: 'Real rows and columns—not renamed extensions.' },
  { icon: Headphones, title: 'Media', formats: 'MP3 · M4A · OGG · FLAC · MP4 · WEBM · MOV', note: 'Audio to WAV and video to a crisp still frame.' },
]

const kindIcons: Record<FileKind, typeof FileText> = {
  image: FileImage,
  pdf: FileType2,
  document: FileText,
  data: Braces,
  audio: Headphones,
  video: Film,
  unknown: FileText,
}

const formatIcons: Record<string, typeof FileText> = {
  png: ImageIcon,
  jpg: ImageIcon,
  webp: ImageIcon,
  pdf: FileText,
  txt: FileText,
  md: FileText,
  html: FileText,
  docx: FileText,
  json: Braces,
  csv: Table2,
  tsv: Table2,
  xlsx: Table2,
  wav: Headphones,
}

function conversionNote(file: File | null, target: OutputFormat | null): string {
  if (!file || !target) return 'Choose a file and Morph will only show conversions that preserve useful content.'
  const kind = getFileKind(file)
  if (kind === 'pdf' && ['png', 'jpg'].includes(target.id)) return 'Exports the first PDF page at 2× resolution.'
  if (kind === 'video') return 'Captures a still frame from roughly one-third into the video.'
  if (kind === 'audio') return 'Decodes the audio in your browser and exports lossless PCM WAV.'
  if (kind === 'image' && target.id === 'jpg') return 'Transparency is flattened onto a clean white background.'
  if (target.id === 'pdf') return 'Lays out the content as a portable, printable PDF.'
  if (target.id === 'xlsx') return 'Turns structured rows into a styled Excel worksheet.'
  return `${getSourceLabel(file)} content will be rebuilt as a valid ${target.label} file.`
}

function App() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [target, setTarget] = useState<OutputFormat | null>(null)
  const [state, setState] = useState<ConversionState>('ready')
  const [result, setResult] = useState<(ConversionResult & { url: string }) | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [quality, setQuality] = useState(90)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('morph-history') ?? '[]') as HistoryEntry[]
    } catch {
      return []
    }
  })

  const targets = file ? getTargets(file) : []
  const FileIcon = file ? kindIcons[getFileKind(file)] : UploadCloud

  useEffect(() => () => {
    if (result?.url) URL.revokeObjectURL(result.url)
  }, [result])

  const selectFile = useCallback((nextFile: File | undefined) => {
    if (!nextFile) return
    setError('')
    if (nextFile.size > 150 * 1024 * 1024) {
      setError('That file is over the 150 MB browser-safe limit.')
      return
    }
    const nextTargets = getTargets(nextFile)
    if (getFileKind(nextFile) === 'unknown' || !nextTargets.length) {
      setError(`.${getExtension(nextFile) || 'unknown'} files are not supported yet. Try one of the listed formats below.`)
      return
    }
    if (result?.url) URL.revokeObjectURL(result.url)
    setResult(null)
    setFile(nextFile)
    setTarget(nextTargets[0])
    setState('ready')
    setProgress(0)
  }, [result])

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const pastedFile = event.clipboardData?.files[0]
      if (pastedFile) selectFile(pastedFile)
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [selectFile])

  const reset = () => {
    if (result?.url) URL.revokeObjectURL(result.url)
    setFile(null)
    setTarget(null)
    setResult(null)
    setState('ready')
    setProgress(0)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  const runConversion = async () => {
    if (!file || !target || state === 'converting') return
    setError('')
    setState('converting')
    setProgress(8)
    const progressTimer = window.setInterval(() => {
      setProgress((current) => Math.min(91, current + Math.max(1, Math.round((94 - current) / 8))))
    }, 180)
    try {
      const converted = await convertFile(file, target.id, quality / 100)
      const url = URL.createObjectURL(converted.blob)
      setProgress(100)
      setResult({ ...converted, url })
      setState('done')
      const entry: HistoryEntry = {
        id: crypto.randomUUID(),
        name: converted.fileName,
        from: getSourceLabel(file),
        to: target.label,
        size: converted.blob.size,
        createdAt: Date.now(),
      }
      setHistory((current) => {
        const next = [entry, ...current].slice(0, 5)
        localStorage.setItem('morph-history', JSON.stringify(next))
        return next
      })
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'The conversion could not be completed.')
      setState('ready')
      setProgress(0)
    } finally {
      window.clearInterval(progressTimer)
    }
  }

  const qualityEnabled = !!target && ['jpg', 'webp'].includes(target.id)

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Morph home">
          <span className="brand-mark" aria-hidden="true"><RefreshCw size={19} strokeWidth={2.6} /></span>
          <span>MORPH<span className="brand-dot">.</span></span>
        </a>
        <nav aria-label="Primary navigation">
          <a href="#converter">Converter</a>
          <a href="#formats">Formats</a>
          <a href="#history">History</a>
        </nav>
        <div className="privacy-pill"><LockKeyhole size={14} /> Local only</div>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="eyebrow"><Sparkles size={14} /> THE HONEST FILE CONVERTER</div>
          <h1 id="hero-title">Any file in.<br /><em>The right format out.</em></h1>
          <p className="hero-copy">Useful conversions, no mystery uploads, no fake progress bars.<br />Your files never leave this browser.</p>
          <div className="hero-proof">
            <span><Check size={15} /> No sign-up</span>
            <span><Check size={15} /> No watermarks</span>
            <span><Check size={15} /> 100% private</span>
          </div>
        </section>

        <section className="converter-layout" id="converter">
          <div className="converter-card">
            <div className="card-topline">
              <div>
                <span className="step-index">01</span>
                <span className="step-label">Choose your file</span>
              </div>
              {file && <button className="text-button" type="button" onClick={reset}><X size={15} /> Clear</button>}
            </div>

            {!file ? (
              <div
                className={`drop-zone ${isDragging ? 'is-dragging' : ''}`}
                onDragEnter={(event) => { event.preventDefault(); setIsDragging(true) }}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={(event) => { if (event.currentTarget === event.target) setIsDragging(false) }}
                onDrop={(event) => {
                  event.preventDefault()
                  setIsDragging(false)
                  selectFile(event.dataTransfer.files[0])
                }}
                onClick={() => inputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click()
                }}
              >
                <input ref={inputRef} type="file" accept={ACCEPTED_FILES} onChange={(event) => selectFile(event.target.files?.[0])} />
                <div className="upload-icon"><UploadCloud size={29} strokeWidth={1.8} /></div>
                <h2>{isDragging ? 'Drop it right here' : 'Drop a file to begin'}</h2>
                <p>or <span>browse your device</span> · you can also paste a file</p>
                <small>Up to 150 MB · nothing gets uploaded</small>
              </div>
            ) : (
              <>
                <div className="selected-file">
                  <div className={`file-icon kind-${getFileKind(file)}`}><FileIcon size={24} /></div>
                  <div className="file-meta">
                    <strong title={file.name}>{file.name}</strong>
                    <span>{getSourceLabel(file)} · {formatBytes(file.size)}</span>
                  </div>
                  <div className="file-ready"><Check size={14} /> Ready</div>
                  <button className="replace-button" type="button" onClick={() => inputRef.current?.click()}>Replace</button>
                  <input ref={inputRef} type="file" accept={ACCEPTED_FILES} onChange={(event) => selectFile(event.target.files?.[0])} hidden />
                </div>

                <div className="conversion-heading">
                  <div>
                    <span className="step-index">02</span>
                    <span className="step-label">Convert to</span>
                  </div>
                  <span className="smart-match"><Zap size={13} /> Smart matches only</span>
                </div>

                <div className="format-grid" role="radiogroup" aria-label="Output format">
                  {targets.map((format) => {
                    const Icon = formatIcons[format.id] ?? FileText
                    const selected = target?.id === format.id
                    return (
                      <button
                        className={`format-option ${selected ? 'is-selected' : ''}`}
                        key={format.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => { setTarget(format); setState('ready'); setResult(null) }}
                      >
                        <Icon size={19} />
                        <span><strong>{format.label}</strong><small>{format.description}</small></span>
                        <i>{selected && <Check size={13} />}</i>
                      </button>
                    )
                  })}
                </div>

                {qualityEnabled && (
                  <div className="quality-row">
                    <label htmlFor="quality">Output quality</label>
                    <input id="quality" type="range" min="55" max="100" value={quality} onChange={(event) => setQuality(Number(event.target.value))} />
                    <output htmlFor="quality">{quality}%</output>
                  </div>
                )}

                <div className="conversion-note"><Info size={15} /><span>{conversionNote(file, target)}</span></div>

                {state === 'converting' && (
                  <div className="progress-block" aria-live="polite">
                    <div><span>Rebuilding your file…</span><strong>{progress}%</strong></div>
                    <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
                  </div>
                )}

                {state === 'done' && result ? (
                  <div className="success-panel" aria-live="polite">
                    <div className="success-icon"><Check size={22} /></div>
                    <div className="success-copy">
                      <strong>Your {result.format.label} is ready</strong>
                      <span>{result.fileName} · {formatBytes(result.blob.size)}</span>
                    </div>
                    <a className="download-button" href={result.url} download={result.fileName}><Download size={18} /> Download</a>
                  </div>
                ) : (
                  <button className="convert-button" type="button" disabled={!target || state === 'converting'} onClick={runConversion}>
                    {state === 'converting' ? 'Converting…' : <>Convert to {target?.label ?? '…'} <ArrowRight size={19} /></>}
                  </button>
                )}
              </>
            )}

            {error && <div className="error-message" role="alert"><Info size={16} /> {error}</div>}
          </div>

          <aside className="trust-panel" aria-label="Privacy details">
            <div className="trust-icon"><ShieldCheck size={28} /></div>
            <p className="overline">PRIVATE BY DESIGN</p>
            <h2>Your file stays yours.</h2>
            <p>Morph processes every byte on your device. Close the tab and the working file is gone.</p>
            <div className="local-diagram">
              <span><FileText size={18} /> Your file</span>
              <ArrowRight size={18} />
              <span><Zap size={18} /> Browser</span>
              <ArrowRight size={18} />
              <span><Download size={18} /> Done</span>
            </div>
            <div className="never-list">
              <span><X size={14} /> No cloud server</span>
              <span><X size={14} /> No tracking pixels</span>
              <span><X size={14} /> No email gate</span>
            </div>
            <div className="trust-stamp"><BadgeCheck size={17} /> Works offline after loading</div>
          </aside>
        </section>

        <section className="formats-section" id="formats" aria-labelledby="formats-title">
          <div className="section-heading">
            <div>
              <p className="overline">FORMAT DIRECTORY</p>
              <h2 id="formats-title">A useful kind of universal.</h2>
            </div>
            <p>We only offer a route when the destination can preserve something meaningful from the source.</p>
          </div>
          <div className="format-groups">
            {formatGroups.map(({ icon: Icon, title, formats, note }, index) => (
              <article key={title}>
                <span className="group-number">0{index + 1}</span>
                <Icon size={22} />
                <h3>{title}</h3>
                <strong>{formats}</strong>
                <p>{note}</p>
              </article>
            ))}
          </div>
          <div className="honest-strip">
            <Sparkles size={18} />
            <p><strong>What “ultimate” means here:</strong> broad coverage without bogus conversions. PDF images export the first page, video exports a still, and browser audio support can vary by device.</p>
          </div>
        </section>

        <section className="history-section" id="history" aria-labelledby="history-title">
          <div className="section-heading compact">
            <div>
              <p className="overline">THIS DEVICE</p>
              <h2 id="history-title">Recent conversions</h2>
            </div>
            {history.length > 0 && (
              <button className="text-button" type="button" onClick={() => { setHistory([]); localStorage.removeItem('morph-history') }}><X size={14} /> Clear history</button>
            )}
          </div>
          {history.length ? (
            <div className="history-list">
              {history.map((entry) => (
                <div className="history-item" key={entry.id}>
                  <span className="history-icon"><Clock3 size={17} /></span>
                  <strong title={entry.name}>{entry.name}</strong>
                  <span className="history-route">{entry.from} <ArrowRight size={13} /> {entry.to}</span>
                  <span>{formatBytes(entry.size)}</span>
                  <time>{new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(entry.createdAt)}</time>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-history"><Clock3 size={20} /><span>Your completed conversions will appear here. Only metadata is saved—never the files.</span></div>
          )}
        </section>
      </main>

      <footer>
        <a className="brand" href="#top"><span className="brand-mark"><RefreshCw size={17} /></span><span>MORPH<span className="brand-dot">.</span></span></a>
        <p>Files change. Privacy doesn’t have to.</p>
        <span>Built for the browser · No account needed</span>
      </footer>
    </div>
  )
}

export default App
