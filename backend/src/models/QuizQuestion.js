// TASK-02 (Lab 5): Дадлагын асуулт — docs/03-data-model.md QuizQuestion
import mongoose from "mongoose";

export const QUESTION_TYPES = ["MULTIPLE_CHOICE", "TRUE_FALSE", "CODE_OUTPUT"];

const questionSchema = new mongoose.Schema(
  {
    // API гэрээ `/api/questions/Q01` хэлбэрийн id ашигладаг тул _id нь "Q01" маягийн string.
    _id: { type: String, required: true },
    unitId: { type: String, required: true, trim: true, index: true },
    type: { type: String, enum: QUESTION_TYPES, default: "MULTIPLE_CHOICE" },
    questionText: { type: String, required: true, trim: true, maxlength: 300 },
    codeSnippet: { type: String, default: null },
    options: {
      type: [String],
      validate: [(v) => Array.isArray(v) && v.length >= 2, "Дор хаяж 2 сонголт хэрэгтэй"],
    },
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: "" },
    xpReward: { type: Number, default: 10, min: 1, max: 100 },
    // Асуултыг үүсгэсэн багш (QuizQuestion.createdBy → User)
    createdBy: { type: String, ref: "User", default: null },
  },
  { timestamps: true, versionKey: false },
);

// Сурагчид явуулах хэлбэр: зөв хариулт, тайлбарыг /api/quiz/check-ээс л авна.
export function toPublicQuestion(doc) {
  const json = doc.toJSON();
  delete json.correctAnswer;
  delete json.explanation;
  delete json.createdBy;
  return json;
}

questionSchema.set("toJSON", {
  transform(_doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.createdAt;
    delete ret.updatedAt;
    return ret;
  },
});

export const QuizQuestion =
  mongoose.models.QuizQuestion || mongoose.model("QuizQuestion", questionSchema);
