// TASK-02 (Lab 5): Тестийн оролдлого — QuizAttempt.user → User, answers[].question → QuizQuestion
import mongoose from "mongoose";

const answerSchema = new mongoose.Schema(
  {
    question: { type: String, ref: "QuizQuestion", required: true },
    answer: { type: String, default: "" },
    isCorrect: { type: Boolean, required: true },
  },
  { _id: false },
);

const attemptSchema = new mongoose.Schema(
  {
    user: { type: String, ref: "User", required: true, index: true },
    unitId: { type: String, required: true, index: true },
    answers: { type: [answerSchema], default: [] },
    correctCount: { type: Number, required: true, min: 0 },
    totalCount: { type: Number, required: true, min: 1 },
    scorePercent: { type: Number, required: true, min: 0, max: 100 },
    xpEarned: { type: Number, required: true, min: 0 },
  },
  { timestamps: true, versionKey: false },
);

attemptSchema.set("toJSON", {
  transform(_doc, ret) {
    ret.id = String(ret._id);
    ret.userId = ret.user;
    ret.submittedAt = ret.createdAt;
    delete ret._id;
    delete ret.createdAt;
    delete ret.updatedAt;
    return ret;
  },
});

export const QuizAttempt =
  mongoose.models.QuizAttempt || mongoose.model("QuizAttempt", attemptSchema);
