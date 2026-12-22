import { useMemo, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  FileText,
  Image as ImageIcon,
  Loader2,
  PenLine,
  Search,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react'
import { PdfExportModal } from '../components/PdfExportModal.jsx'
import { extractQuestionText } from '../lib/gemini.js'

const SUBJECT_FILTERS = ['All', 'Physics', 'Chemistry', 'Maths']

const CATEGORY_FILTERS = [
  'All',
  'Concept Gap',
  'Calculation Error',
  'Reading Error',
  'Panic / Time Pressure',
]

const CATEGORY_STYLES = {
  'Concept Gap': 'border-indigo-500/30 bg-indigo-500/15 text-indigo-300',
  'Calculation Error': 'border-rose-500/30 bg-rose-500/15 text-rose-300',
  'Reading Error': 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  'Panic / Time Pressure': 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
}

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
  const t = (text || '').trim().toLowerCase()
  return (
    !t ||
    t.startsWith('screenshot analyzed (') ||
    t === 'no summary provided.'
  )
}

function getMimeFromDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return 'image/png'
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/)
  return match ? match[1] : 'image/png'
}

export function MistakeVault({
  mistakes = [],
  onToggleResolved,
  onDelete,
  onUpdateMistake,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSubject, setSelectedSubject] = useState('All')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [expandedIds, setExpandedIds] = useState(() => new Set())
  const [pdfModalMode, setPdfModalMode] = useState(null) // 'revision' | 'retest' | null
  const [extractingId, setExtractingId] = useState(null)
  const [extractError, setExtractError] = useState('')

  const handleExtractText = async (item) => {
    const imageSrc = item.image_url || item.imageDataUrl || ''
    if (!imageSrc || typeof onUpdateMistake !== 'function') return
    setExtractingId(item.id)
    setExtractError('')
    try {
      const mimeType = getMimeFromDataUrl(imageSrc)
      const text = await extractQuestionText(imageSrc, mimeType, normalizeSubject(item.subject))
      onUpdateMistake(item.id, { questionSummary: text })
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : 'Failed to extract question text from screenshot.'
      )
    } finally {
      setExtractingId(null)
    }
  }

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const filteredMistakes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return mistakes.filter((item) => {
      const subj = normalizeSubject(item.subject)
      const cat = normalizeCategory(item.category)
      const subTag = (item.sub_tag || item.subTag || '').toLowerCase()
      const chapter = (item.chapter || '').toLowerCase()

      if (selectedSubject !== 'All' && subj !== selectedSubject) return false
      if (selectedCategory !== 'All' && cat !== selectedCategory) return false
      if (!q) return true

      return chapter.includes(q) || subTag.includes(q)
    })
  }, [mistakes, searchQuery, selectedSubject, selectedCategory])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-indigo-400">
            Review Library
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-100">
            Mistake Vault
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Search and filter past slips by chapter, sub-tag, subject, or error category.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs text-zinc-400">
            Showing <span className="font-semibold text-zinc-100">{filteredMistakes.length}</span> of{' '}
            {mistakes.length}
          </span>
          <button
            type="button"
            onClick={() => setPdfModalMode('revision')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 transition-colors hover:bg-indigo-500/25"
          >
            <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
            Revision Sheet
          </button>
          <button
            type="button"
            onClick={() => setPdfModalMode('retest')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
          >
            <PenLine className="h-3.5 w-3.5" />
            Create Test
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <section className="space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4">
        {/* Search Bar */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            placeholder="Search by chapter or sub-tag (e.g. Electrostatics, Unit Conversion)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pr-4 pl-10 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none transition-colors focus:border-indigo-500"
          />
        </div>

        {/* Subject Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Subject
          </span>
          {SUBJECT_FILTERS.map((subj) => {
            const active = selectedSubject === subj
            return (
              <button
                key={subj}
                type="button"
                onClick={() => setSelectedSubject(subj)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-indigo-500/40 bg-indigo-500/20 text-indigo-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {subj}
              </button>
            )
          })}
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Category
          </span>
          {CATEGORY_FILTERS.map((cat) => {
            const active = selectedCategory === cat
            const activeStyle =
              cat === 'All'
                ? 'border-zinc-600 bg-zinc-800 text-zinc-100'
                : CATEGORY_STYLES[cat] || 'border-indigo-500/40 bg-indigo-500/20 text-indigo-200'

            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? activeStyle
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>
      </section>

      {/* Expandable Cards List */}
      {filteredMistakes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-12 text-center">
          <p className="text-sm font-medium text-zinc-300">No mistakes match your filters.</p>
          <p className="mt-1 text-xs text-zinc-500">
            Try clearing the search bar or switching Subject / Category back to All.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMistakes.map((item) => {
            const isExpanded = expandedIds.has(item.id)
            const subject = normalizeSubject(item.subject)
            const category = normalizeCategory(item.category)
            const subTag = (item.sub_tag || item.subTag || '').trim()
            const summary = (item.student_mistake_summary || item.whatWentWrong || '').trim()
            const fixTip = (item.fix_tip || item.fixNote || '').trim()
            const imageSrc = item.image_url || item.imageDataUrl || ''
            const badgeStyle =
              CATEGORY_STYLES[category] || 'border-zinc-700 bg-zinc-800 text-zinc-200'

            return (
              <article
                key={item.id}
                className={`overflow-hidden rounded-2xl border transition-colors ${
                  item.resolved
                    ? 'border-zinc-800/60 bg-zinc-900/35 opacity-85'
                    : 'border-zinc-800/80 bg-zinc-900/60 hover:border-zinc-700/80'
                }`}
              >
                {/* Collapsed / Header Row */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleExpand(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleExpand(item.id)
                    }
                  }}
                  className="flex cursor-pointer items-center gap-4 p-4 sm:p-5"
                >
                  {/* Thumbnail */}
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                    {imageSrc ? (
                      <img
                        src={imageSrc}
                        alt={`${item.chapter} thumbnail`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-zinc-600" />
                    )}
                  </div>

                  {/* Primary Metadata */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-zinc-100 sm:text-base">
                        {item.chapter}
                      </h3>
                      <span className="rounded-md border border-zinc-700/80 bg-zinc-800/80 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                        {subject}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}`}>
                        {category}
                      </span>
                      {subTag && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-zinc-700/70 bg-zinc-950 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                          <Tag className="h-2.5 w-2.5 text-zinc-400" />
                          {subTag}
                        </span>
                      )}
                    </div>

                    <p className="line-clamp-1 text-xs text-zinc-400">{summary}</p>
                    <p className="text-[11px] text-zinc-500">
                      {item.mockTestName ? `${item.mockTestName} · ` : ''}
                      {item.date || 'Recently logged'}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex shrink-0 items-center gap-2">
                    {typeof onToggleResolved === 'function' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onToggleResolved(item.id)
                        }}
                        title={item.resolved ? 'Mark unresolved' : 'Mark fixed'}
                        className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors sm:inline-flex ${
                          item.resolved
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                            : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-emerald-500/40 hover:text-emerald-300'
                        }`}
                      >
                        {item.resolved ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Fixed
                          </>
                        ) : (
                          <>
                            <Circle className="h-3.5 w-3.5" />
                            Fix
                          </>
                        )}
                      </button>
                    )}

                    {typeof onDelete === 'function' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDelete(item.id)
                        }}
                        aria-label={`Delete ${item.chapter}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition-colors hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400">
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </div>
                </div>

                {/* Expanded Body */}
                {isExpanded && (
                  <div className="space-y-4 border-t border-zinc-800/80 bg-zinc-950/50 p-4 sm:p-5">
                    {imageSrc && (
                      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                        <img
                          src={imageSrc}
                          alt={`${item.chapter} screenshot`}
                          className="max-h-80 w-full object-contain"
                        />
                      </div>
                    )}

                    {/* Question Text (with 1-click OCR extract for older screenshot entries) */}
                    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                          <FileText className="h-3.5 w-3.5" />
                          Question Text (for PDF)
                        </p>
                        {imageSrc && typeof onUpdateMistake === 'function' && (
                          <button
                            type="button"
                            disabled={extractingId === item.id}
                            onClick={() => handleExtractText(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-200 transition-colors hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {extractingId === item.id ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin" />
                                Extracting...
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-3 w-3" />
                                {isPlaceholderQuestion(item.questionSummary)
                                  ? 'Extract Exact Question'
                                  : 'Re-extract Text'}
                              </>
                            )}
                          </button>
                        )}
                      </div>
                      {extractError && extractingId === null && (
                        <p className="mt-2 text-[11px] text-rose-400">{extractError}</p>
                      )}
                      <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-zinc-200">
                        {isPlaceholderQuestion(item.questionSummary)
                          ? imageSrc
                            ? 'Click "Extract Exact Question" above to replace the placeholder with clean question text from the screenshot.'
                            : 'No question text recorded.'
                          : item.questionSummary}
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          Mistake Summary
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">{summary}</p>
                      </div>

                      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                          Fix Tip
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">
                          {fixTip || 'Add a preventive check before your next mock test.'}
                        </p>
                      </div>
                    </div>

                    {item.solutionSteps && (
                      <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                          Step-by-Step Solution
                        </p>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-zinc-200">
                          {item.solutionSteps}
                        </p>
                      </div>
                    )}

                    {item.aiDiagnosis && (
                      <div className="flex items-start gap-2 rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-3.5 py-2.5 text-xs text-indigo-200">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
                        <span className="leading-relaxed">{item.aiDiagnosis}</span>
                      </div>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {pdfModalMode && (
        <PdfExportModal
          isOpen={Boolean(pdfModalMode)}
          onClose={() => setPdfModalMode(null)}
          mistakes={mistakes}
          initialMode={pdfModalMode}
          initialSubject={selectedSubject}
          initialCategory={selectedCategory}
          initialQuery={searchQuery}
          onUpdateMistake={onUpdateMistake}
        />
      )}
    </div>
  )
}
