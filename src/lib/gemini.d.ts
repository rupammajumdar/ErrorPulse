import type { NewMistakeInput } from '../types'

export interface MistakeImageDiagnosis {
  chapter: string
  category: 'Concept Gap' | 'Calculation Error' | 'Reading Error' | 'Panic / Time Pressure'
  sub_tag: string
  student_mistake_summary: string
  fix_tip: string
  extracted_question_text?: string
  solution_steps?: string
}

export function isGeminiConfigured(): boolean

export function diagnoseMistake(input: NewMistakeInput): Promise<string>

export function analyzeMistakeImage(
  base64Image: string,
  mimeType: string,
  subject: string,
  userNote?: string
): Promise<MistakeImageDiagnosis>

export function extractQuestionText(
  base64Image: string,
  mimeType: string,
  subject?: string
): Promise<string>
