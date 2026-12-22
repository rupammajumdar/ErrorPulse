export type Subject = 'Physics' | 'Chemistry' | 'Mathematics'

export type MistakeCategory =
  | 'Concept Gap'
  | 'Calculation Error'
  | 'Reading Error'
  | 'Panic / Time Pressure'
  | 'Sign / Unit Slip'
  | 'Misread Question'
  | 'Formula Confusion'
  | 'Time Pressure Rush'
  | 'Guessing Trap'

export type Severity = 'Low' | 'Medium' | 'High'

export type NavTab = 'dashboard' | 'log' | 'vault'

export interface MistakeEntry {
  id: string
  subject: Subject
  chapter: string
  mockTestName: string
  category: MistakeCategory
  subTag?: string
  severity: Severity
  marksLost: number
  date: string
  questionSummary: string
  whatWentWrong: string
  fixNote: string
  solutionSteps?: string
  imageDataUrl?: string
  aiDiagnosis?: string
  resolved: boolean
}

export interface NewMistakeInput {
  subject: Subject
  chapter: string
  mockTestName: string
  category: MistakeCategory
  subTag?: string
  severity: Severity
  marksLost: number
  questionSummary: string
  whatWentWrong: string
  fixNote: string
  solutionSteps?: string
  imageDataUrl?: string
}
