import mongoose from 'mongoose'

const testSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    test_name: {
      type: String,
      required: true,
      trim: true,
    },
    test_date: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    total_marks: {
      type: Number,
      required: true,
    },
    score: {
      type: Number,
      required: true,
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

export const Test = mongoose.model('Test', testSchema)
