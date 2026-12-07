// TASK-02 (Lab 5): QuizQuestion, QuizAttempt — MongoDB/Mongoose store (in-memory cache байхгүй).
import mongoose from "mongoose";
import { Course } from "../models/explore.js";
import { QuizAttempt } from "../models/QuizAttempt.js";
import { QuizQuestion } from "../models/QuizQuestion.js";
import { User } from "../models/User.js";
import { SEED_QUESTIONS } from "./quizSeed.js";

const seedToDoc = ({ id, ...rest }) => ({ _id: id, ...rest });

// Seed-ийн хувилбар: SEED_QUESTIONS-д шинэ асуулт нэмэх бүрд дугаарыг ахиулна.
const SEED_MARKER = "task02-questions-v2";

// Server асахад: SEED_QUESTIONS-оос DB-д байхгүй асуултуудыг энэ хувилбарт НЭГ УДАА нөхөж оруулна.
// Ингэснээр шинээр нэмсэн seed асуулт аль хэдийн ажиллаж буй DB-д (жишээ нь Atlas) ч орно,
// харин багшийн санаатай устгасан асуулт дараагийн restart-д буцаж үүсэхгүй. Одоо байгаа өгөгдлийг өөрчлөхгүй.
export async function seedQuestions() {
  const markers = mongoose.connection.collection("studyquest_seed_markers");
  if (await markers.findOne({ _id: SEED_MARKER })) return false;
  const existing = new Set((await QuizQuestion.find({}, { _id: 1 }).lean()).map((q) => q._id));
  const missing = SEED_QUESTIONS.filter((q) => !existing.has(q.id));
  if (missing.length) await QuizQuestion.insertMany(missing.map(seedToDoc));
  await markers.updateOne({ _id: SEED_MARKER }, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
  return missing.length > 0;
}

// Тестэд зориулсан: асуулт, оролдлогыг цэвэрлээд seed-ийг дахин үүсгэнэ.
export async function resetQuiz() {
  await Promise.all([QuizQuestion.deleteMany({}), QuizAttempt.deleteMany({})]);
  await QuizQuestion.insertMany(SEED_QUESTIONS.map(seedToDoc));
}

async function nextQuestionId() {
  const ids = await QuizQuestion.find({}, { _id: 1 }).lean();
  const max = ids.reduce((m, { _id }) => Math.max(m, Number(/^Q(\d+)$/.exec(_id)?.[1] ?? 0)), 0);
  return `Q${String(max + 1).padStart(2, "0")}`;
}

export const listQuestions = (unitId) =>
  QuizQuestion.find(unitId ? { unitId } : {}).sort({ _id: 1 });

export const findQuestion = (id) => QuizQuestion.findById(id);

export async function createQuestion(data, createdBy) {
  return QuizQuestion.create({ _id: await nextQuestionId(), ...data, createdBy });
}

export async function updateQuestion(id, changes) {
  const doc = await QuizQuestion.findById(id);
  if (!doc) return null;
  doc.set(changes);
  await doc.save();
  return doc;
}

export async function deleteQuestion(id) {
  return (await QuizQuestion.findByIdAndDelete(id)) !== null;
}

// Хариултуудыг шалгаж, оролдлогыг хадгалан XP-г хэрэглэгчид нэмнэ.
export async function submitAttempt(user, unitId, rawAnswers) {
  const questions = await QuizQuestion.find({ unitId });
  const byId = new Map(questions.map((q) => [q._id, q]));
  const given = new Map(rawAnswers.map((a) => [a.questionId, String(a.answer ?? "")]));

  const answers = questions.map((q) => ({
    question: q._id,
    answer: given.get(q._id) ?? "",
    isCorrect: given.get(q._id) === q.correctAnswer,
  }));
  const correctCount = answers.filter((a) => a.isCorrect).length;
  const xpEarned = answers.reduce((sum, a) => sum + (a.isCorrect ? byId.get(a.question).xpReward : 0), 0);

  const attempt = await QuizAttempt.create({
    user: user._id,
    unitId,
    answers,
    correctCount,
    totalCount: questions.length,
    scorePercent: Math.round((correctCount / questions.length) * 100),
    xpEarned,
  });
  if (xpEarned > 0) {
    await User.updateOne(
      { _id: user._id },
      { $inc: { totalXp: xpEarned, weeklyXp: xpEarned, todayXp: xpEarned } },
    );
  }
  return attempt;
}

export const latestAttempt = (userId) => QuizAttempt.findOne({ user: userId }).sort({ createdAt: -1 });

export const listPracticeCourses = () =>
  Course.find({}).select("-_id -__v").sort({ id: 1 }).lean();
