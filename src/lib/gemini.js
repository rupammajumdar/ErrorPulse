/**
 * Gemini 3.5 Flash Lite helper for ErrorPulse.
 * Requires VITE_GEMINI_API_KEY in your `.env.local` file.
 */

const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`

/**
 * Retries transient Gemini HTTP 503 (high demand) / 429 (rate limit) errors
 * with brief exponential backoff.
 */
async function fetchGeminiWithRetry(url, options, maxRetries = 2) {
  let attempt = 0
  while (true) {
    const response = await fetch(url, options)
    if ((response.status === 503 || response.status === 429) && attempt < maxRetries) {
      attempt += 1
      const delayMs = 1200 * attempt
      await new Promise((resolve) => setTimeout(resolve, delayMs))
      continue
    }
    return response
  }
}

const ALLOWED_CATEGORIES = [
  'Concept Gap',
  'Calculation Error',
  'Reading Error',
  'Panic / Time Pressure',
]

const SYSTEM_PROMPT = `You are an expert JEE (Joint Entrance Examination — Main & Advanced) mentor and error-diagnosis specialist.
Your job is to inspect an uploaded screenshot of a JEE question and/or the student's handwritten rough work, alongside the subject and optional student note, to diagnose the exact mistake.

Rules:
1. Be sharp, realistic, and concise — focus strictly on why the student lost marks.
2. Categorize the root cause into EXACTLY ONE of:
   - "Concept Gap"
   - "Calculation Error"
   - "Reading Error"
   - "Panic / Time Pressure"
3. Keep "sub_tag" to a crisp 2–3 word label (e.g., "Unit Conversion", "Sign Convention", "Missed NOT", "Wrong Formula").
4. Keep "student_mistake_summary" to exactly 1 concise sentence diagnosing what went wrong.
5. Keep "fix_tip" to exactly 1 concise, actionable sentence the student can execute in an exam hall next time.
6. Extract the clean question text into "extracted_question_text" using readable plain text & Unicode math symbols (e.g., x², √, μC, ΔV, π, ∫). If it is an MCQ, put each option (A), (B), (C), (D) on its own line. Omit the student's rough work/scribbles from "extracted_question_text".
7. Provide a concise, clear step-by-step correct solution ending with the final answer in "solution_steps" (using plain text & Unicode math symbols, newline-separated steps, no markdown fences).
8. Return ONLY valid raw JSON with NO markdown formatting, NO code fences, and NO extra commentary.

Required JSON schema:
{
  "chapter": "string (e.g., 'Electrostatics')",
  "category": "one of ['Concept Gap', 'Calculation Error', 'Reading Error', 'Panic / Time Pressure']",
  "sub_tag": "string (2-3 word tag)",
  "student_mistake_summary": "string (1 concise sentence)",
  "fix_tip": "string (1 concise actionable sentence)",
  "extracted_question_text": "string (clean extracted question + options if visible)",
  "solution_steps": "string (concise step-by-step solution + final answer)"
}`

/**
 * Strips a data URL prefix (e.g. "data:image/png;base64,") if present.
 */
function stripDataUrlPrefix(base64Input) {
  if (typeof base64Input !== 'string') return ''
  const commaIndex = base64Input.indexOf(',')
  return base64Input.startsWith('data:') && commaIndex !== -1
    ? base64Input.slice(commaIndex + 1).trim()
    : base64Input.trim()
}

/**
 * Strips markdown backtick code fences if the model wraps JSON in them.
 */
function stripMarkdownFences(rawText) {
  return rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
}

/**
 * Validates and normalizes the parsed JSON diagnosis payload.
 */
function validateDiagnosis(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Gemini returned a non-object JSON payload.')
  }

  const requiredKeys = [
    'chapter',
    'category',
    'sub_tag',
    'student_mistake_summary',
    'fix_tip',
  ]

  for (const key of requiredKeys) {
    if (typeof data[key] !== 'string' || !data[key].trim()) {
      throw new Error(`Gemini JSON response is missing valid string field "${key}".`)
    }
  }

  if (!ALLOWED_CATEGORIES.includes(data.category)) {
    throw new Error(
      `Invalid category "${data.category}". Expected one of: ${ALLOWED_CATEGORIES.join(', ')}.`
    )
  }

  const rawQuestion =
    (typeof data.extracted_question_text === 'string' && data.extracted_question_text.trim()) ||
    (typeof data.question_text === 'string' && data.question_text.trim()) ||
    (typeof data.question === 'string' && data.question.trim()) ||
    ''

  return {
    chapter: data.chapter.trim(),
    category: data.category,
    sub_tag: data.sub_tag.trim(),
    student_mistake_summary: data.student_mistake_summary.trim(),
    fix_tip: data.fix_tip.trim(),
    extracted_question_text: rawQuestion,
    solution_steps:
      typeof data.solution_steps === 'string' ? data.solution_steps.trim() : '',
  }
}

export function isGeminiConfigured() {
  return Boolean(import.meta.env.VITE_GEMINI_API_KEY)
}

/**
 * Lightweight text-only fallback diagnosis used by the Log Mistake form.
 */
export async function diagnoseMistake(input) {
  if (!isGeminiConfigured()) {
    return `Focus check for ${input.subject} (${input.chapter}): "${input.category}" errors often drop fastest with a 5-second final verification step before bubbling the answer.`
  }

  return `AI Diagnosis ready for ${input.subject} — ${input.chapter} (${input.category}). Upload a screenshot to run analyzeMistakeImage() with Gemini 3.5 Flash Lite.`
}

/**
 * Calls the Gemini 3.5 Flash Lite API to diagnose a JEE mistake from an image.
 *
 * @param {string} base64Image - Base64-encoded image string (raw or data URL).
 * @param {string} mimeType - Image MIME type (e.g., "image/png", "image/jpeg").
 * @param {string} subject - Subject name ("Physics" | "Chemistry" | "Maths").
 * @param {string} [userNote=''] - Optional note from the student describing their attempt.
 * @returns {Promise<{
 *   chapter: string,
 *   category: 'Concept Gap' | 'Calculation Error' | 'Reading Error' | 'Panic / Time Pressure',
 *   sub_tag: string,
 *   student_mistake_summary: string,
 *   fix_tip: string
 * }>}
 */
export async function analyzeMistakeImage(base64Image, mimeType, subject, userNote = '') {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY
  if (!apiKey) {
    throw new Error(
      'Missing VITE_GEMINI_API_KEY. Add it to your .env.local file and restart the dev server.'
    )
  }

  const cleanBase64 = stripDataUrlPrefix(base64Image)
  if (!cleanBase64) {
    throw new Error('A valid base64Image string is required.')
  }

  if (!mimeType || !mimeType.startsWith('image/')) {
    throw new Error('A valid image mimeType (e.g., "image/png", "image/jpeg") is required.')
  }

  const userPrompt = [
    `Subject: ${subject || 'Unknown'}`,
    userNote?.trim()
      ? `Student note: ${userNote.trim()}`
      : 'Student note: (none provided)',
    'Inspect the attached JEE question screenshot / rough sheet and return ONLY the required JSON diagnosis object.',
  ].join('\n')

  const payload = {
    systemInstruction: {
      parts: [{ text: SYSTEM_PROMPT }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          { text: userPrompt },
          {
            inlineData: {
              mimeType,
              data: cleanBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          chapter: { type: 'STRING' },
          category: {
            type: 'STRING',
            enum: ALLOWED_CATEGORIES,
          },
          sub_tag: { type: 'STRING' },
          student_mistake_summary: { type: 'STRING' },
          fix_tip: { type: 'STRING' },
          extracted_question_text: {
            type: 'STRING',
            description:
              'Complete exact text of the JEE question visible in the image, including MCQ options (A), (B), (C), (D) on separate lines and Unicode math symbols. Exclude rough work scribbles.',
          },
          solution_steps: {
            type: 'STRING',
            description:
              'Concise step-by-step correct JEE solution ending with the final answer, using plain text and Unicode math symbols.',
          },
        },
        required: [
          'chapter',
          'category',
          'sub_tag',
          'student_mistake_summary',
          'fix_tip',
          'extracted_question_text',
          'solution_steps',
        ],
      },
    },
  }

  let response
  try {
    response = await fetchGeminiWithRetry(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch (networkErr) {
    throw new Error(
      `Network error while contacting Gemini API: ${
        networkErr instanceof Error ? networkErr.message : String(networkErr)
      }`
    )
  }

  let responseBody
  try {
    responseBody = await response.json()
  } catch {
    throw new Error(`Gemini API returned a non-JSON HTTP ${response.status} response.`)
  }

  if (!response.ok) {
    const apiMessage = responseBody?.error?.message || response.statusText || 'Unknown API error'
    throw new Error(`Gemini API error (${response.status}): ${apiMessage}`)
  }

  const rawText = responseBody?.candidates?.[0]?.content?.parts
    ?.map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('')
    .trim()

  if (!rawText) {
    const finishReason = responseBody?.candidates?.[0]?.finishReason
    throw new Error(
      finishReason
        ? `Gemini returned an empty response (finishReason: ${finishReason}).`
        : 'Gemini returned an empty response.'
    )
  }

  const cleanedJsonText = stripMarkdownFences(rawText)

  let parsed
  try {
    parsed = JSON.parse(cleanedJsonText)
  } catch (parseErr) {
    throw new Error(
      `Failed to parse Gemini JSON output: ${
        parseErr instanceof Error ? parseErr.message : String(parseErr)
      }`
    )
  }

  return validateDiagnosis(parsed)
}

/**
 * Extracts only the clean, exact question text (+ MCQ options) from a screenshot.
 * Useful for backfilling entries saved before text extraction was enabled.
 *
 * @param {string} base64Image - Base64-encoded image string (raw or data URL).
 * @param {string} mimeType - Image MIME type (e.g., "image/png", "image/jpeg").
 * @param {string} [subject=''] - Optional subject hint.
 * @returns {Promise<string>}
 */
export async function extractQuestionText(base64Image, mimeType, subject = '') {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY
  if (!apiKey) {
    throw new Error(
      'Missing VITE_GEMINI_API_KEY. Add it to your .env.local file and restart the dev server.'
    )
  }

  const cleanBase64 = stripDataUrlPrefix(base64Image)
  if (!cleanBase64) {
    throw new Error('A valid screenshot image is required to extract text.')
  }

  const safeMimeType = mimeType && mimeType.startsWith('image/') ? mimeType : 'image/png'

  const callGeminiText = async (systemText, userText) => {
    const payload = {
      systemInstruction: {
        parts: [{ text: systemText }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            { text: userText },
            {
              inlineData: {
                mimeType: safeMimeType,
                data: cleanBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1024,
      },
    }

    const response = await fetchGeminiWithRetry(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    const responseBody = await response.json().catch(() => null)
    if (!response.ok) {
      const apiMessage = responseBody?.error?.message || response.statusText || 'Unknown API error'
      throw new Error(`Gemini API error (${response.status}): ${apiMessage}`)
    }

    const text = responseBody?.candidates?.[0]?.content?.parts
      ?.map((part) => (typeof part.text === 'string' ? part.text : ''))
      .join('')
      .trim()

    const finishReason = responseBody?.candidates?.[0]?.finishReason
    const blockReason = responseBody?.promptFeedback?.blockReason
    return { text, finishReason, blockReason, responseBody }
  }

  // First pass: rewrite cleanly in own words to avoid RECITATION blocks on PYQs/mock sheets
  let result = await callGeminiText(
    `You are an expert JEE mentor creating original revision flashcard prompts from a student's uploaded problem image.
Do NOT copy text verbatim from the image. Instead, rewrite the problem concisely in your own words while preserving ALL given values, chemical species, formulas, conditions, and what needs to be found.
- Use clean Unicode math symbols (e.g., x², √, μC, ΔV, π, ∫, α, →, °C).
- If it is multiple choice, briefly list the key options cleanly on separate lines.
- Skip handwritten rough work/scribbles and do not reveal the solution.
- Return plain text only (no markdown fences, no JSON).`,
    subject
      ? `Subject: ${subject}. Rewrite the problem from this image in your own words as a clean study question.`
      : 'Rewrite the problem from this image in your own words as a clean study question.'
  )

  // Automatic retry with shorter summary prompt if RECITATION still triggers
  if (!result.text && result.finishReason === 'RECITATION') {
    result = await callGeminiText(
      `You are a JEE tutor. Briefly summarize what this chemistry/physics/maths problem asks a student to compute or compare in 1–2 concise sentences of your own words, keeping all numerical values and species/variables. Do not quote the image verbatim and do not give the answer. Plain text only.`,
      subject
        ? `Subject: ${subject}. Summarize the core task of this problem in 1–2 fresh sentences so I can re-attempt it later.`
        : 'Summarize the core task of this problem in 1–2 fresh sentences so I can re-attempt it later.'
    )
  }

  if (!result.text) {
    console.warn('Gemini extractQuestionText empty response:', result.responseBody)
    throw new Error(
      `Gemini returned empty text (finishReason: ${result.finishReason || 'none'}, blockReason: ${result.blockReason || 'none'}).`
    )
  }

  return stripMarkdownFences(result.text)
}
