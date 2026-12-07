import express from 'express';
import { asyncHandler as run } from '../middleware/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateUnit } from '../validators/learningPaths.js';
import { listUnits, listCourseOverview, createUnit, updateUnit, deleteUnit, latestAttempt, mock } from '../store/pathUnits.js';
import { Unit } from '../models/Unit.js';
import { UserProgress } from '../models/UserProgress.js';
import { Course } from '../models/explore.js';
export const pathUnitsRouter = express.Router();
const teacher = [requireAuth, requireRole('TEACHER')];
const notFound = res => res.status(404).json({ message: 'Нэгж олдсонгүй' });
const userId = req => String(req.user._id || req.user.id);
pathUnitsRouter.get('/path/overview', requireAuth, run(async (req, res) => res.json(await listCourseOverview(userId(req)))));
pathUnitsRouter.get('/units/path/:courseId', requireAuth, run(async (req, res) => res.json(await listUnits(req.params.courseId, userId(req)))));
pathUnitsRouter.post('/units/path/:courseId', ...teacher, validateUnit, run(async (req, res) => {
  // Хичээлийг MongoDB-ээс шалгана (mock биш) — багшийн шинээр нэмсэн хичээлд ч нэгж нэмэх боломжтой
  if (!(await Course.exists({ id: req.params.courseId }))) return res.status(404).json({ message: 'Хичээл олдсонгүй' });
  return res.status(201).json(await createUnit(req.params.courseId, req.unitData));
}));
pathUnitsRouter.put('/units/path/:id', ...teacher, validateUnit, run(async (req, res) => { const u = await updateUnit(req.params.id, req.unitData); return u ? res.json(u) : notFound(res); }));
pathUnitsRouter.delete('/units/path/:id', ...teacher, run(async (req, res) => (await deleteUnit(req.params.id)) ? res.status(204).end() : notFound(res)));
pathUnitsRouter.get('/attempts/latest', requireAuth, run(async (req, res) => res.json(await latestAttempt(userId(req)))));
// TASK-02 currently hands off raw answers in sessionStorage. TASK-03's result page
// persists its own result snapshot, scoring against the shared question fixture.
// No global XP award is performed here (owned by quiz submit / gamification).
pathUnitsRouter.post('/attempts/result', requireAuth, requireRole('STUDENT'), run(async (req, res) => {
  const { unitId, answers, submittedAt } = req.body || {};
  const invalid = () => res.status(422).json({ message: 'Сорилын хариулт буруу байна' });
  if (typeof unitId !== 'string' || !Array.isArray(answers) || !answers.length || typeof submittedAt !== 'string') return invalid();
  const stamp = new Date(submittedAt);
  if (!Number.isFinite(stamp.getTime()) || stamp.getTime() > Date.now() + 60000) return invalid();
  const unit = await Unit.findById(unitId).lean();
  if (!unit) return notFound(res);
  const { questions } = await mock('quiz-questions');
  const qs = questions.filter(q => q.unitId === unitId);
  if (!qs.length || answers.length !== qs.length || new Set(answers.map(a => a?.questionId)).size !== qs.length) return invalid();
  const answerMap = new Map(answers.map(a => [a?.questionId, a?.answer]));
  if (qs.some(q => !q.options.includes(answerMap.get(q.id)))) return invalid();
  const checked = qs.map(q => ({ questionId: q.id, answer: answerMap.get(q.id), isCorrect: answerMap.get(q.id) === q.correctAnswer }));
  const correctCount = checked.filter(a => a.isCorrect).length;
  const scorePercent = Math.round(correctCount / qs.length * 100);
  const xpEarned = qs.reduce((n, q, i) => n + (checked[i].isCorrect ? q.xpReward || 0 : 0), 0);
  const result = { unitId, courseId: unit.courseId, unitTitle: unit.title, answers: checked, correctCount, totalCount: qs.length, scorePercent, xpEarned, weakTopics: qs.filter((q,i) => !checked[i].isCorrect).map(q => q.questionText), submittedAt };
  const filter = { user: userId(req), unit: unitId };
  // Ensure the relation exists; the conditional update prevents old/replayed snapshots replacing newer results.
  await UserProgress.updateOne(filter, { $setOnInsert: { status: 'CURRENT', score: 0 } }, { upsert: true });
  await UserProgress.updateOne({ ...filter, $or: [{ attemptedAt: null }, { attemptedAt: { $lt: stamp } }] }, { $set: { lastAttempt: result, attemptedAt: stamp, score: scorePercent, status: scorePercent >= 70 ? 'COMPLETED' : 'CURRENT' } });
  const stored = await UserProgress.findOne(filter).lean();
  if (stored.status === 'COMPLETED') {
    const next = await Unit.findOne({ courseId: unit.courseId, order: { $gt: unit.order } }).sort({ order: 1 }).lean();
    if (next) {
      await UserProgress.updateOne({ user: userId(req), unit: next._id }, { $setOnInsert: { status: 'CURRENT', score: 0 } }, { upsert: true });
      await UserProgress.updateOne({ user: userId(req), unit: next._id, status: 'LOCKED' }, { $set: { status: 'CURRENT' } });
    }
  }
  return res.json(stored.lastAttempt);
}));
