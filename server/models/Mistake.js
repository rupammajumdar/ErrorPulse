import mongoose from 'mongoose'

const mistakeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    subject: {
      type: String,
      required: true,
      enum: ['Physics', 'Chemistry', 'Mathematics', 'Maths'],
    },
    chapter: {
      type: String,
      required: true,
      trim: true,
    },
    mockTestName: {
      type: String,
      default: 'Untitled Mock Test',
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    subTag: {
      type: String,
      trim: true,
    },
    severity: {
      type: String,
      enum: ['Low', 'Medium', 'High'],
      default: 'Medium',
    },
    marksLost: {
      type: Number,
      default: 5,
    },
    date: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    questionSummary: {
      type: String,
      default: '',
    },
    whatWentWrong: {
      type: String,
      required: true,
    },
    fixNote: {
      type: String,
      default: '',
    },
    solutionSteps: {
      type: String,
      default: '',
    },
    imageDataUrl: {
      type: String,
    },
    aiDiagnosis: {
      type: String,
    },
    resolved: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id)
        delete ret._id
        delete ret.__v
        return ret
      },
    },
  }
)

export const Mistake = mongoose.model('Mistake', mistakeSchema)
