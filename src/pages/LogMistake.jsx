import { useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Database,
  ImagePlus,
  Loader2,
  RotateCcw,
  Sparkles,
  Tag,
  X,
} from 'lucide-react'
import { analyzeMistakeImage, extractQuestionText } from '../lib/gemini.js'
import { isSupabaseReady } from '../lib/supabase'

const SUBJECTS = ['Physics', 'Chemistry', 'Maths']

const CATEGORIES = [
  'Concept Gap',
  'Calculation Error',
  'Reading Error',
  'Panic / Time Pressure',
]

const CATEGORY_BADGE_STYLES = {
  'Concept Gap': 'border-indigo-500/30 bg-indigo-500/15 text-indigo-300',
  'Calculation Error': 'border-rose-500/30 bg-rose-500/15 text-rose-300',
  'Reading Error': 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  'Panic / Time Pressure': 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024 // 8 MB
const LOCAL_VAULT_KEY = 'errorpulse_ai_vault_backup'

function mapSubjectForApp(subject) {
  return subject === 'Maths' ? 'Mathematics' : subject
}

function deriveSeverity(category) {
  if (category === 'Concept Gap' || category === 'Calculation Error') return 'High'
  if (category === 'Reading Error') return 'Medium'
  return 'Low'
}

function DiagnosisSkeleton() {
  return (
    <div
      className="animate-pulse space-y-4 rounded-2xl border border-indigo-500/20 bg-zinc-900/70 p-6"
      aria-label="Analyzing mistake"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="h-5 w-5 rounded-md bg-indigo-500/20" />
          <div className="h-4 w-40 rounded bg-zinc-800" />
        </div>
        <div className="h-6 w-28 rounded-full bg-zinc-800" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="h-3 w-16 rounded bg-zinc-800" />
          <div className="h-10 w-full rounded-xl bg-zinc-800/80" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-16 rounded bg-zinc-800" />
          <div className="h-10 w-full rounded-xl bg-zinc-800/80" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-3 w-28 rounded bg-zinc-800" />
        <div className="h-16 w-full rounded-xl bg-zinc-800/80" />
      </div>
      <div className="space-y-2">
        <div className="h-3 w-20 rounded bg-zinc-800" />
        <div className="h-14 w-full rounded-xl bg-zinc-800/80" />
      </div>
    </div>
  )
}

export function LogMistake({ onAddMistake, onNavigate, dbConnected = false }) {
  const [subject, setSubject] = useState('Physics')
  const [userNote, setUserNote] = useState('')
  const [imagePreview, setImagePreview] = useState('')
  const [imageMimeType, setImageMimeType] = useState('')
  const [imageName, setImageName] = useState('')
  const [isDragging, setIsDragging] = useState(false)

  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [savedDestination, setSavedDestination] = useState('')

  // Editable AI Diagnosis state
  const [diagnosis, setDiagnosis] = useState(null)
  const [mockTestName, setMockTestName] = useState('')
  const [marksLost, setMarksLost] = useState(5)

  const fileInputRef = useRef(null)
  const supabaseReady = isSupabaseReady()
  const isRemoteDbReady = dbConnected || supabaseReady
  const storageLabel = dbConnected
    ? 'MongoDB Live'
    : supabaseReady
      ? 'Supabase Live'
      : 'localStorage fallback'

  const loadImageFile = (file) => {
    setErrorMsg('')
    setSavedDestination('')

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please upload a valid image file (PNG, JPG, or WebP).')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMsg('Image is too large. Please keep screenshots under 8 MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      if (!result) {
        setErrorMsg('Could not read the selected image.')
        return
      }
      setImagePreview(result)
      setImageMimeType(file.type)
      setImageName(file.name || 'screenshot.png')
    }
    reader.onerror = () => {
      setErrorMsg('Failed to read the selected image file.')
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveImage = () => {
    setImagePreview('')
    setImageMimeType('')
    setImageName('')
    setDiagnosis(null)
    setErrorMsg('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      loadImageFile(file)
    }
  }

  const handlePaste = (event) => {
    const items = event.clipboardData?.items
    if (!items) return
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile()
        if (file) {
          loadImageFile(file)
          break
        }
      }
    }
  }

  const handleAnalyze = async () => {
    if (!imagePreview || !imageMimeType) {
      setErrorMsg('Upload or paste a question screenshot / rough sheet first.')
      return
    }

    setErrorMsg('')
    setSavedDestination('')
    setIsAnalyzing(true)
    setDiagnosis(null)

    try {
      const result = await analyzeMistakeImage(imagePreview, imageMimeType, subject, userNote)
      let questionText = (result.extracted_question_text || '').trim()

      // Fallback OCR pass if the combined diagnosis call returned blank question text
      if (!questionText) {
        try {
          questionText = (
            await extractQuestionText(imagePreview, imageMimeType, subject)
          ).trim()
        } catch {
          // Keep empty so user can manually type if image has no readable question text
        }
      }

      setDiagnosis({
        chapter: result.chapter || '',
        category: CATEGORIES.includes(result.category) ? result.category : 'Concept Gap',
        sub_tag: result.sub_tag || '',
        student_mistake_summary: result.student_mistake_summary || '',
        fix_tip: result.fix_tip || '',
        extracted_question_text: questionText,
        solution_steps: result.solution_steps || '',
      })
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to analyze image with Gemini AI.'
      )
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleSaveToVault = async (event) => {
    event.preventDefault()
    if (!diagnosis) return

    if (!diagnosis.chapter.trim() || !diagnosis.student_mistake_summary.trim()) {
      setErrorMsg('Chapter and Mistake Summary are required before saving.')
      return
    }

    setErrorMsg('')
    setIsSaving(true)

    try {
      const record = {
        subject: mapSubjectForApp(subject),
        chapter: diagnosis.chapter.trim(),
        mockTestName: mockTestName.trim() || 'Untitled Mock Test',
        category: diagnosis.category,
        subTag: diagnosis.sub_tag.trim() || undefined,
        severity: deriveSeverity(diagnosis.category),
        marksLost: Number(marksLost) || 5,
        questionSummary:
          (diagnosis.extracted_question_text || '').trim() ||
          userNote.trim() ||
          `Screenshot analyzed (${subject})`,
        whatWentWrong: diagnosis.student_mistake_summary.trim(),
        fixNote: diagnosis.fix_tip.trim() || 'Review this error before the next mock test.',
        solutionSteps: (diagnosis.solution_steps || '').trim() || undefined,
        imageDataUrl: imagePreview || undefined,
      }

      const aiSummaryLine = `[${diagnosis.sub_tag.trim() || diagnosis.category}] ${diagnosis.student_mistake_summary.trim()} Fix: ${diagnosis.fix_tip.trim()}`

      if (typeof onAddMistake === 'function') {
        onAddMistake(record, aiSummaryLine)
      } else {
        // Standalone localStorage fallback if rendered without parent handler
        const existing = JSON.parse(localStorage.getItem(LOCAL_VAULT_KEY) || '[]')
        existing.unshift({
          id: `err-${Date.now()}`,
          ...record,
          date: new Date().toISOString().slice(0, 10),
          aiDiagnosis: aiSummaryLine,
          resolved: false,
        })
        localStorage.setItem(LOCAL_VAULT_KEY, JSON.stringify(existing))
      }

      setSavedDestination(dbConnected ? 'MongoDB' : supabaseReady ? 'Supabase' : 'localStorage')
      setDiagnosis(null)
      setUserNote('')
      setMockTestName('')
      setMarksLost(5)
      setImagePreview('')
      setImageMimeType('')
      setImageName('')
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save mistake to vault.'
      )
    } finally {
      setIsSaving(false)
    }
  }

  const updateField = (field, value) => {
    setDiagnosis((prev) => (prev ? { ...prev, [field]: value } : prev))
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6" onPaste={handlePaste}>
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-indigo-400">
            AI Post-Mortem
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-100">
            Log Mistake
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Drop or paste (<kbd className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-zinc-300">Ctrl+V</kbd>) a question screenshot or rough sheet photo for instant diagnosis.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 text-[11px] font-medium text-zinc-400">
          <Database className="h-3 w-3 text-zinc-500" />
          Storage:{' '}
          <span className={isRemoteDbReady ? 'text-emerald-400' : 'text-indigo-300'}>
            {storageLabel}
          </span>
        </span>
      </div>

      {/* Save Confirmation Banner */}
      {savedDestination && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Saved to Mistake Vault ({savedDestination}).
          </span>
          {typeof onNavigate === 'function' && (
            <button
              type="button"
              onClick={() => onNavigate('vault')}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200 transition-colors hover:bg-emerald-500/25"
            >
              View in Vault
            </button>
          )}
        </div>
      )}

      {/* Error Banner */}
      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span className="leading-relaxed">{errorMsg}</span>
        </div>
      )}

      {/* Upload & Input Card */}
      <section className="space-y-5 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-6">
        {/* Drag-and-Drop Image Upload Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-300">
              Question Screenshot or Rough Sheet Photo
            </span>
            {imagePreview && (
              <button
                type="button"
                onClick={handleRemoveImage}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-400 transition-colors hover:text-rose-300"
              >
                <X className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) loadImageFile(file)
            }}
            className="hidden"
          />

          {!imagePreview ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  fileInputRef.current?.click()
                }
              }}
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all ${
                isDragging
                  ? 'border-indigo-400 bg-indigo-500/10'
                  : 'border-zinc-700/80 bg-zinc-950/60 hover:border-indigo-500/50 hover:bg-zinc-950'
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
                <ImagePlus className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-zinc-200">
                Drag &amp; drop a screenshot, or click to browse
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                PNG, JPG, or WebP (max 8 MB) · Paste directly with Ctrl+V
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
              <img
                src={imagePreview}
                alt="Uploaded mock test question or rough sheet preview"
                className="max-h-80 w-full bg-zinc-950/90 object-contain"
              />
              <div className="flex items-center justify-between border-t border-zinc-800/80 px-4 py-2 text-xs text-zinc-400">
                <span className="truncate">{imageName}</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 font-medium text-indigo-400 hover:text-indigo-300"
                >
                  Replace image
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Subject Dropdown + Optional Note */}
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">Subject</span>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none transition-colors focus:border-indigo-500"
            >
              {SUBJECTS.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-medium text-zinc-300">
              What did you think went wrong?{' '}
              <span className="font-normal text-zinc-500">(optional)</span>
            </span>
            <input
              type="text"
              placeholder="e.g. Rushed last 5 min, forgot negative sign, misread cm as m..."
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none transition-colors focus:border-indigo-500"
            />
          </label>
        </div>

        {/* Analyze Button */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          {diagnosis && (
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={isAnalyzing || !imagePreview}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Re-analyze
            </button>
          )}

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={isAnalyzing || !imagePreview}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-500/20 transition-colors hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing with AI...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyze with AI
              </>
            )}
          </button>
        </div>
      </section>

      {/* Loading Skeleton */}
      {isAnalyzing && <DiagnosisSkeleton />}

      {/* Editable AI Diagnosis Card */}
      {diagnosis && !isAnalyzing && (
        <form
          onSubmit={handleSaveToVault}
          className="space-y-5 rounded-2xl border border-indigo-500/30 bg-zinc-900/80 p-6 shadow-lg shadow-black/20"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">AI Diagnosis Card</h3>
                <p className="text-[11px] text-zinc-400">
                  Review or tweak any field before saving to your vault
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${
                CATEGORY_BADGE_STYLES[diagnosis.category] ||
                'border-zinc-700 bg-zinc-800 text-zinc-200'
              }`}
            >
              {diagnosis.category}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">Chapter *</span>
              <input
                type="text"
                required
                value={diagnosis.chapter}
                onChange={(e) => updateField('chapter', e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-300">Category</span>
              <select
                value={diagnosis.category}
                onChange={(e) => updateField('category', e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="flex items-center gap-1 text-xs font-medium text-zinc-300">
                <Tag className="h-3 w-3 text-indigo-400" />
                Sub-tag
              </span>
              <input
                type="text"
                value={diagnosis.sub_tag}
                onChange={(e) => updateField('sub_tag', e.target.value)}
                placeholder="e.g. Unit Conversion"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              Extracted Question Text{' '}
              <span className="font-normal text-zinc-500">(used cleanly in exported PDFs)</span>
            </span>
            <textarea
              rows={3}
              value={diagnosis.extracted_question_text || ''}
              onChange={(e) => updateField('extracted_question_text', e.target.value)}
              placeholder="Gemini will extract the clean question text here..."
              className="w-full resize-y rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-200 placeholder:text-zinc-600 outline-none focus:border-indigo-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">Mistake Summary *</span>
            <textarea
              required
              rows={2}
              value={diagnosis.student_mistake_summary}
              onChange={(e) => updateField('student_mistake_summary', e.target.value)}
              className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 outline-none focus:border-indigo-500"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-emerald-400">Fix Tip</span>
            <textarea
              rows={2}
              value={diagnosis.fix_tip}
              onChange={(e) => updateField('fix_tip', e.target.value)}
              className="w-full resize-none rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 outline-none focus:border-emerald-500/60"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-indigo-300">
              Step-by-Step Solution{' '}
              <span className="font-normal text-zinc-500">(saved in Vault &amp; optional in Revision Sheet)</span>
            </span>
            <textarea
              rows={4}
              value={diagnosis.solution_steps || ''}
              onChange={(e) => updateField('solution_steps', e.target.value)}
              placeholder="Gemini's step-by-step solution & final answer..."
              className="w-full resize-y rounded-xl border border-indigo-500/20 bg-indigo-500/5 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-indigo-500/60"
            />
          </label>

          <div className="grid gap-4 border-t border-zinc-800/80 pt-4 sm:grid-cols-3">
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-zinc-400">
                Mock Test Name <span className="text-zinc-600">(optional)</span>
              </span>
              <input
                type="text"
                placeholder="e.g. JEE Main Mock #13"
                value={mockTestName}
                onChange={(e) => setMockTestName(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-indigo-500"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-400">Marks Lost</span>
              <input
                type="number"
                min={1}
                max={10}
                value={marksLost}
                onChange={(e) => setMarksLost(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-indigo-500"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-zinc-500">
              Will save to{' '}
              <span className="font-medium text-zinc-300">
                {dbConnected
                  ? 'MongoDB Atlas'
                  : supabaseReady
                    ? 'Supabase'
                    : 'localStorage (testing fallback)'}
              </span>
            </p>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Save to Vault
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
