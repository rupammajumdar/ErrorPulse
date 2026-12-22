import { useMemo, useState } from 'react'
import { AlertCircle, BookOpen, FileDown, Loader2, PenLine, Sparkles, X } from 'lucide-react'
import { extractQuestionText } from '../lib/gemini.js'
import { exportMistakesToPdf } from '../lib/pdfExport.js'

const SUBJECTS = ['All', 'Physics', 'Chemistry', 'Maths']
const CATEGORIES = [
  'All',
  'Concept Gap',
  'Calculation Error',
  'Reading Error',
  'Panic / Time Pressure',
]

function normalizeSubject(subject) {
  if (!subject) return 'Physics'
  return subject === 'Mathematics' ? 'Maths' : subject
}

function normalizeCategory(category) {
  if (!category) return 'Concept Gap'
  if (category === 'Concept Gap' || category === 'Formula Confusion') return 'Concept Gap'
  if (category === 'Calculation Error' || category === 'Sign / Unit Slip') return 'Calculation Error'
  if (category === 'Reading Error' || category === 'Misread Question') return 'Reading Error'
  if (
    category === 'Panic / Time Pressure' ||
    category === 'Time Pressure Rush' ||
    category === 'Guessing Trap'
  ) {
    return 'Panic / Time Pressure'
  }
  return 'Concept Gap'
}

function isPlaceholderQuestion(text) {
  const t = String(text ?? '').trim().toLowerCase()
  return !t || t.startsWith('screenshot analyzed (') || t === 'no summary provided.'
}

function getMimeFromDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return 'image/png'
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/)
  return match ? match[1] : 'image/png'
}

export function PdfExportModal({
  isOpen,
  onClose,
  mistakes = [],
  initialMode = 'revision',
  initialSubject = 'All',
  initialCategory = 'All',
  initialQuery = '',
  onUpdateMistake,
}) {
  const uniqueChapters = useMemo(() => {
    const set = new Set()
    mistakes.forEach((m) => {
      if (m.chapter && m.chapter.trim()) set.add(m.chapter.trim())
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [mistakes])

  const defaultChapter = useMemo(() => {
    const q = initialQuery.trim().toLowerCase()
    if (!q) return 'All'
    const matched = uniqueChapters.find((ch) => ch.toLowerCase().includes(q))
    return matched || 'All'
  }, [initialQuery, uniqueChapters])

  const [mode, setMode] = useState(initialMode)
  const [subject, setSubject] = useState(initialSubject)
  const [chapter, setChapter] = useState(defaultChapter)
  const [category, setCategory] = useState(initialCategory)
  const [status, setStatus] = useState('All')
  const [customTitle, setCustomTitle] = useState('')
  const [includeQuestionText, setIncludeQuestionText] = useState(true)
  const [includeScreenshots, setIncludeScreenshots] = useState(false)
  const [includeSummary, setIncludeSummary] = useState(initialMode === 'revision')
  const [includeFixTips, setIncludeFixTips] = useState(initialMode === 'revision')
  const [includeSolutions, setIncludeSolutions] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [extractProgress, setExtractProgress] = useState('')

  const matchedMistakes = useMemo(() => {
    return mistakes.filter((item) => {
      if (subject !== 'All' && normalizeSubject(item.subject) !== subject) return false
      if (chapter !== 'All' && (item.chapter || '').trim() !== chapter) return false
      if (category !== 'All' && normalizeCategory(item.category) !== category) return false
      if (status === 'Open' && item.resolved) return false
      if (status === 'Resolved' && !item.resolved) return false
      return true
    })
  }, [mistakes, subject, chapter, category, status])

  const missingTextItems = useMemo(() => {
    return matchedMistakes.filter((item) => {
      const hasImage = Boolean(item.image_url || item.imageDataUrl)
      return hasImage && isPlaceholderQuestion(item.extracted_question_text || item.questionSummary)
    })
  }, [matchedMistakes])

  if (!isOpen) return null

  const autoTitle = (() => {
    const scope =
      chapter !== 'All'
        ? chapter
        : subject !== 'All'
          ? subject
          : category !== 'All'
            ? category
            : 'All Mistakes'
    return `${scope} — ${mode === 'retest' ? 'Re-Test Paper' : 'Revision Sheet'}`
  })()

  const filterSummary = [
    subject !== 'All' ? `Subject: ${subject}` : 'All Subjects',
    chapter !== 'All' ? `Chapter: ${chapter}` : null,
    category !== 'All' ? `Category: ${category}` : null,
    status === 'Open' ? 'Unresolved only' : status === 'Resolved' ? 'Fixed only' : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const handleModeChange = (nextMode) => {
    setMode(nextMode)
    if (nextMode === 'retest') {
      setIncludeQuestionText(true)
      setIncludeSummary(false)
      setIncludeFixTips(false)
      setIncludeSolutions(false)
      setIncludeScreenshots(false)
    } else {
      setIncludeQuestionText(true)
      setIncludeSummary(true)
      setIncludeFixTips(true)
    }
  }

  const handleGenerate = async () => {
    setErrorMsg('')
    if (matchedMistakes.length === 0) {
      setErrorMsg('No mistakes match these filters. Broaden your selection to generate a PDF.')
      return
    }

    // Automatically extract real question text for older screenshot-only entries
    let preparedMistakes = matchedMistakes
    if (includeQuestionText && missingTextItems.length > 0) {
      const updatedMap = new Map()
      for (let i = 0; i < missingTextItems.length; i++) {
        const item = missingTextItems[i]
        setExtractProgress(`Extracting question text (${i + 1}/${missingTextItems.length})...`)
        try {
          const imageSrc = item.image_url || item.imageDataUrl
          const mimeType = getMimeFromDataUrl(imageSrc)
          const text = await extractQuestionText(imageSrc, mimeType, normalizeSubject(item.subject))
          if (text) {
            updatedMap.set(item.id, text)
            if (typeof onUpdateMistake === 'function') {
              onUpdateMistake(item.id, { questionSummary: text })
            }
          }
        } catch (err) {
          setExtractProgress('')
          setErrorMsg(
            err instanceof Error
              ? `Could not auto-extract question text: ${err.message}`
              : 'Could not auto-extract question text from the screenshot.'
          )
          return
        }
      }
      setExtractProgress('')
      preparedMistakes = matchedMistakes.map((item) =>
        updatedMap.has(item.id) ? { ...item, questionSummary: updatedMap.get(item.id) } : item
      )
    }

    try {
      exportMistakesToPdf({
        title: customTitle.trim() || autoTitle,
        mode,
        filterSummary,
        mistakes: preparedMistakes,
        includeQuestionText,
        includeScreenshots,
        includeSummary,
        includeFixTips,
        includeSolutions,
      })
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not open PDF preview window.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Generate Custom PDF"
    >
      <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-400">
              <FileDown className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                {mode === 'retest' ? 'Create Re-Test Paper' : 'Generate Revision Sheet'}
              </h3>
              <p className="text-[11px] text-zinc-400">
                {mode === 'retest'
                  ? 'Practice selected questions without hints or fix tips'
                  : 'Summary + fix tips ready to revise before your next mock'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {includeQuestionText && missingTextItems.length > 0 && !errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2.5 text-xs text-indigo-200">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
              <span>
                <strong>{missingTextItems.length}</strong> saved mistake
                {missingTextItems.length === 1 ? ' is' : 's are'} missing extracted question text — we&apos;ll automatically extract it from the screenshot when you click Generate PDF.
              </span>
            </div>
          )}

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleModeChange('revision')}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                mode === 'revision'
                  ? 'border-indigo-500/50 bg-indigo-500/10 text-zinc-100'
                  : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
              }`}
            >
              <BookOpen
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  mode === 'revision' ? 'text-indigo-400' : 'text-zinc-500'
                }`}
              />
              <div>
                <p className="text-xs font-semibold">Revision Sheet</p>
                <p className="mt-0.5 text-[11px] text-zinc-400">Summary + Fix Tips</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('retest')}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                mode === 'retest'
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-zinc-100'
                  : 'border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:border-zinc-700'
              }`}
            >
              <PenLine
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  mode === 'retest' ? 'text-emerald-400' : 'text-zinc-500'
                }`}
              />
              <div>
                <p className="text-xs font-semibold">Re-Test Paper</p>
                <p className="mt-0.5 text-[11px] text-zinc-400">Hides hints + rough space</p>
              </div>
            </button>
          </div>

          {/* Title */}
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              PDF Title <span className="font-normal text-zinc-500">(optional)</span>
            </span>
            <input
              type="text"
              placeholder={autoTitle}
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-indigo-500"
            />
          </label>

          {/* Filters */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-zinc-400">Subject</span>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-indigo-500"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s === 'All' ? 'All Subjects' : s}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-zinc-400">Chapter</span>
              <select
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-indigo-500"
              >
                <option value="All">All Chapters</option>
                {uniqueChapters.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-zinc-400">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-indigo-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All Categories' : c}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-zinc-400">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-indigo-500"
              >
                <option value="All">All Mistakes</option>
                <option value="Open">Unresolved Only</option>
                <option value="Resolved">Fixed Only</option>
              </select>
            </label>
          </div>

          {/* Include Toggles */}
          <div className="flex flex-wrap gap-4 rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3.5 py-2.5 text-xs text-zinc-300">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeQuestionText}
                onChange={(e) => setIncludeQuestionText(e.target.checked)}
                className="accent-indigo-500"
              />
              Extracted Question Text
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={includeScreenshots}
                onChange={(e) => setIncludeScreenshots(e.target.checked)}
                className="accent-indigo-500"
              />
              Raw Screenshot (optional)
            </label>

            {mode === 'revision' && (
              <>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeSummary}
                    onChange={(e) => setIncludeSummary(e.target.checked)}
                    className="accent-indigo-500"
                  />
                  Mistake Summary
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeFixTips}
                    onChange={(e) => setIncludeFixTips(e.target.checked)}
                    className="accent-indigo-500"
                  />
                  Fix Tips
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeSolutions}
                    onChange={(e) => setIncludeSolutions(e.target.checked)}
                    className="accent-indigo-500"
                  />
                  Solutions
                </label>
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-4">
          <span className="text-xs text-zinc-400">
            {extractProgress ? (
              <span className="inline-flex items-center gap-1.5 text-indigo-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {extractProgress}
              </span>
            ) : (
              <>
                <span className="font-semibold text-zinc-100">{matchedMistakes.length}</span> mistake
                {matchedMistakes.length === 1 ? '' : 's'} matched
              </>
            )}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={Boolean(extractProgress)}
              className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={matchedMistakes.length === 0 || Boolean(extractProgress)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {extractProgress ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              Generate PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
