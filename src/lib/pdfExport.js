/**
 * Client-side printable PDF generator for ErrorPulse Mistake Vault.
 * Opens a clean A4 print preview window so students can save a crisp PDF
 * with zero heavy dependencies and full Unicode/math/image fidelity.
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

const CATEGORY_COLORS = {
  'Concept Gap': { bg: '#eef2ff', text: '#4338ca', border: '#c7d2fe' },
  'Calculation Error': { bg: '#fff1f2', text: '#be123c', border: '#fecdd3' },
  'Reading Error': { bg: '#fffbeb', text: '#b45309', border: '#fde68a' },
  'Panic / Time Pressure': { bg: '#ecfdf5', text: '#047857', border: '#a7f3d0' },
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

function isPlaceholderText(text) {
  const t = String(text ?? '').trim().toLowerCase()
  return (
    !t ||
    t.startsWith('screenshot analyzed (') ||
    t === 'no summary provided.'
  )
}

/**
 * Generates and opens a printable A4 sheet for the selected mistakes.
 *
 * @param {object} options
 * @param {string} options.title
 * @param {'revision' | 'retest'} options.mode
 * @param {string} options.filterSummary
 * @param {Array} options.mistakes
 * @param {boolean} options.includeScreenshots
 * @param {boolean} options.includeSummary
 * @param {boolean} options.includeFixTips
 */
export function exportMistakesToPdf({
  title,
  mode = 'revision',
  filterSummary = '',
  mistakes = [],
  includeQuestionText = true,
  includeScreenshots = false,
  includeSummary = true,
  includeFixTips = true,
  includeSolutions = false,
}) {
  const printWindow = window.open('', '_blank', 'width=960,height=780')
  if (!printWindow) {
    throw new Error(
      'Popup blocked by browser. Please allow popups for this site to generate the PDF.'
    )
  }

  const generatedAt = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  const cardsHtml = mistakes
    .map((item, index) => {
      const subject = normalizeSubject(item.subject)
      const category = normalizeCategory(item.category)
      const catColor = CATEGORY_COLORS[category] || CATEGORY_COLORS['Concept Gap']
      const subTag = (item.sub_tag || item.subTag || '').trim()
      const summary = (item.student_mistake_summary || item.whatWentWrong || '').trim()
      const fixTip = (item.fix_tip || item.fixNote || '').trim()
      const solutionText = (item.solutionSteps || item.solution_steps || '').trim()
      const rawQuestionText = (item.extracted_question_text || item.questionSummary || '').trim()
      const questionText = isPlaceholderText(rawQuestionText) ? '' : rawQuestionText
      const imageSrc = item.image_url || item.imageDataUrl || ''

      return `
        <article class="card">
          <div class="card-header">
            <div class="title-group">
              <span class="q-num">Q${index + 1}</span>
              <h2 class="chapter">${escapeHtml(item.chapter)}</h2>
              <span class="pill pill-subject">${escapeHtml(subject)}</span>
              ${
                mode === 'revision'
                  ? `<span class="pill" style="background:${catColor.bg};color:${catColor.text};border-color:${catColor.border};">${escapeHtml(category)}</span>`
                  : ''
              }
              ${
                mode === 'revision' && subTag
                  ? `<span class="pill pill-tag">${escapeHtml(subTag)}</span>`
                  : ''
              }
            </div>
            <div class="meta">
              ${item.mockTestName ? `<span>${escapeHtml(item.mockTestName)}</span>` : ''}
              ${item.date ? `<span>${escapeHtml(item.date)}</span>` : ''}
            </div>
          </div>

          ${
            includeQuestionText && questionText
              ? `<div class="box box-question"><strong>Question</strong><p class="pre-line">${escapeHtml(questionText)}</p></div>`
              : ''
          }

          ${
            includeScreenshots && imageSrc
              ? `<div class="image-wrap"><img src="${escapeHtml(imageSrc)}" alt="Question ${index + 1}" /></div>`
              : ''
          }

          ${
            mode === 'retest'
              ? `<div class="rough-space"><span>Rough Work / Your Answer</span></div>`
              : ''
          }

          ${
            mode === 'revision' && includeSummary && summary
              ? `<div class="box box-summary"><strong>Mistake Summary</strong><p>${escapeHtml(summary)}</p></div>`
              : ''
          }

          ${
            mode === 'revision' && includeFixTips && fixTip
              ? `<div class="box box-fix"><strong>Fix Tip / Checklist Rule</strong><p>${escapeHtml(fixTip)}</p></div>`
              : ''
          }

          ${
            mode === 'revision' && includeSolutions && solutionText
              ? `<div class="box box-solution"><strong>Step-by-Step Solution</strong><p class="pre-line">${escapeHtml(solutionText)}</p></div>`
              : ''
          }
        </article>
      `
    })
    .join('')

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      @page {
        size: A4;
        margin: 14mm;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
        color: #18181b;
        background: #ffffff;
        line-height: 1.45;
      }

      .toolbar {
        position: sticky;
        top: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 20px;
        background: #18181b;
        color: #f4f4f5;
        font-size: 13px;
      }

      .toolbar button {
        border: none;
        border-radius: 8px;
        background: #6366f1;
        color: #ffffff;
        font-weight: 600;
        padding: 8px 16px;
        cursor: pointer;
        font-size: 13px;
      }

      .toolbar button:hover {
        background: #4f46e5;
      }

      .sheet {
        max-width: 820px;
        margin: 0 auto;
        padding: 20px 24px 36px;
      }

      .doc-header {
        border-bottom: 2px solid #18181b;
        padding-bottom: 12px;
        margin-bottom: 18px;
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 16px;
      }

      .brand {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #4f46e5;
      }

      .doc-title {
        margin: 4px 0 0;
        font-size: 22px;
        font-weight: 700;
        color: #09090b;
      }

      .doc-sub {
        margin: 4px 0 0;
        font-size: 12px;
        color: #52525b;
      }

      .doc-meta {
        text-align: right;
        font-size: 11px;
        color: #52525b;
        white-space: nowrap;
      }

      .card {
        border: 1px solid #e4e4e7;
        border-radius: 12px;
        padding: 14px 16px;
        margin-bottom: 14px;
        break-inside: avoid;
        page-break-inside: avoid;
        background: #ffffff;
      }

      .card-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        margin-bottom: 10px;
      }

      .title-group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }

      .q-num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 28px;
        height: 22px;
        padding: 0 7px;
        border-radius: 6px;
        background: #18181b;
        color: #ffffff;
        font-size: 11px;
        font-weight: 700;
      }

      .chapter {
        margin: 0 2px 0 0;
        font-size: 15px;
        font-weight: 700;
        color: #09090b;
      }

      .pill {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 999px;
        border: 1px solid #d4d4d8;
        font-size: 10px;
        font-weight: 600;
      }

      .pill-subject {
        background: #f4f4f5;
        color: #27272a;
      }

      .pill-tag {
        background: #fafafa;
        color: #52525b;
      }

      .meta {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        font-size: 10px;
        color: #71717a;
        white-space: nowrap;
      }

      .image-wrap {
        border: 1px solid #e4e4e7;
        border-radius: 8px;
        padding: 6px;
        margin-bottom: 10px;
        background: #fafafa;
        text-align: center;
      }

      .image-wrap img {
        max-width: 100%;
        max-height: 260px;
        object-fit: contain;
        display: inline-block;
      }

      .box {
        border-radius: 8px;
        padding: 9px 11px;
        margin-top: 8px;
        font-size: 12px;
      }

      .box strong {
        display: block;
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        margin-bottom: 3px;
      }

      .box p {
        margin: 0;
      }

      .pre-line {
        white-space: pre-line;
      }

      .box-question {
        background: #f4f4f5;
        border: 1px solid #e4e4e7;
        color: #27272a;
      }

      .box-summary {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        color: #1e293b;
      }

      .box-fix {
        background: #ecfdf5;
        border: 1px solid #a7f3d0;
        color: #065f46;
      }

      .box-solution {
        background: #eef2ff;
        border: 1px solid #c7d2fe;
        color: #1e1b4b;
      }

      .rough-space {
        margin-top: 10px;
        border: 1px dashed #a1a1aa;
        border-radius: 8px;
        height: 92px;
        padding: 8px 10px;
        font-size: 10px;
        color: #71717a;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      .footer {
        margin-top: 20px;
        border-top: 1px solid #e4e4e7;
        padding-top: 8px;
        display: flex;
        justify-content: space-between;
        font-size: 10px;
        color: #71717a;
      }

      @media print {
        .toolbar {
          display: none !important;
        }
        .sheet {
          max-width: none;
          padding: 0;
        }
      }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <span><strong>${escapeHtml(title)}</strong> · ${mistakes.length} question${mistakes.length === 1 ? '' : 's'} ready</span>
      <button type="button" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <main class="sheet">
      <header class="doc-header">
        <div>
          <div class="brand">ErrorPulse · ${mode === 'retest' ? 'Re-Test Paper' : 'Revision Sheet'}</div>
          <h1 class="doc-title">${escapeHtml(title)}</h1>
          ${filterSummary ? `<p class="doc-sub">${escapeHtml(filterSummary)}</p>` : ''}
        </div>
        <div class="doc-meta">
          <div><strong>${mistakes.length}</strong> mistake${mistakes.length === 1 ? '' : 's'}</div>
          <div>Generated ${escapeHtml(generatedAt)}</div>
        </div>
      </header>

      ${cardsHtml}

      <footer class="footer">
        <span>ErrorPulse — JEE Silly Mistake Tracker</span>
        <span>${mode === 'retest' ? 'Solve first, then check fixes in Mistake Vault.' : 'Review every fix tip before your next mock test.'}</span>
      </footer>
    </main>

    <script>
      window.addEventListener('load', () => {
        setTimeout(() => {
          window.focus()
          window.print()
        }, 250)
      })
    </script>
  </body>
</html>`

  printWindow.document.open()
  printWindow.document.write(html)
  printWindow.document.close()
}
