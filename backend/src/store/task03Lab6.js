// TASK-03 Lab 6: display TASK-02's real, server-scored QuizAttempt records.
// Read-only projection: never awards XP or trusts browser-submitted score snapshots.
import { QuizAttempt } from '../models/QuizAttempt.js';
import { QuizQuestion } from '../models/QuizQuestion.js';
import { Unit } from '../models/Unit.js';
import { Course } from '../models/explore.js';

export async function quizResultsByUnit(userId, unitIds) {
  if (!unitIds.length) return new Map();
  const attempts = await QuizAttempt.find({
    user: userId,
    unitId: { $in: unitIds },
  }).sort({ createdAt: -1, _id: -1 }).lean();
  const latest = new Map();
  for (const attempt of attempts) {
    if (!latest.has(attempt.unitId)) latest.set(attempt.unitId, attempt);
  }
  return latest;
}

export async function latestQuizResult(userId) {
  // The user is identified by the server's verified JWT, never by query/body.
  const attempt = await QuizAttempt.findOne({ user: userId })
    .sort({ createdAt: -1, _id: -1 }).lean();
  if (!attempt) return null;

  const unit = await Unit.findById(attempt.unitId).lean();
  const course = unit ? await Course.findOne({ id: unit.courseId }).lean() : null;
  const questionIds = attempt.answers.map(a => a.question);
  const questions = await QuizQuestion.find({ _id: { $in: questionIds } }).lean();
  const byId = new Map(questions.map(q => [q._id, q]));
  const weakTopics = attempt.answers
    .filter(a => !a.isCorrect)
    .map(a => byId.get(a.question)?.questionText)
    .filter(Boolean);

  const next = unit && attempt.scorePercent >= 70
    ? await Unit.findOne({ courseId: unit.courseId, order: { $gt: unit.order } })
      .sort({ order: 1 }).lean()
    : null;

  return {
    id: String(attempt._id),
    unitId: attempt.unitId,
    unitTitle: unit?.title || attempt.unitId,
    courseId: unit?.courseId || null,
    courseTitle: course?.title || unit?.courseId || 'Хичээл',
    correctCount: attempt.correctCount,
    totalCount: attempt.totalCount,
    scorePercent: attempt.scorePercent,
    xpEarned: attempt.xpEarned,
    answers: attempt.answers.map(a => ({
      questionId: a.question, answer: a.answer, isCorrect: a.isCorrect,
    })),
    weakTopics,
    submittedAt: attempt.createdAt.toISOString(),
    nextUnitTitle: next?.title || null,
    nextUnitDesc: next ? 'Суралцах замаасаа үргэлжлүүлээрэй.' : 'Суралцах замаас ахицаа шалгана уу.',
    nextUnitStep: 'Суралцах зам руу',
  };
}
