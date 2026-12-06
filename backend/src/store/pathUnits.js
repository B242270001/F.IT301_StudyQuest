import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import { Unit } from '../models/Unit.js';
import { UserProgress } from '../models/UserProgress.js';
import { User } from '../models/User.js';
import { seedLearningPaths } from './learningPaths.js';
import { Course } from '../models/explore.js';
import { latestQuizResult, quizResultsByUnit } from './task03Lab6.js';
export async function mock(name) {
  try { return JSON.parse(await readFile(new URL(`../../../public/mock/${name}.json`, import.meta.url), 'utf8')); }
  catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return JSON.parse(await readFile(new URL(`../../../dist/mock/${name}.json`, import.meta.url), 'utf8'));
  }
}
export const publicUnit = ({ _id, ...rest }) => ({ id: _id, ...rest });
export async function seedPathData() {
  // Durable marker: do not recreate deliberately deleted seed rows on restart.
  const markers = mongoose.connection.collection('studyquest_seed_markers');
  if (await markers.findOne({ _id: 'task03-lab5-v1' })) return false;
  const [{ units }, { progress }, { attempts }] = await Promise.all([mock('units'), mock('user-progress'), mock('quiz-attempts')]);
  await seedLearningPaths();
  for (const { id, ...data } of units) await Unit.updateOne({ _id: id }, { $setOnInsert: { ...data, xp: 50, unitGroup: data.order <= 3 ? 1 : 2 } }, { upsert: true });
  for (const { userId, unitId, ...data } of progress) {
    if (!(await User.exists({ _id: userId }))) continue;
    await UserProgress.updateOne({ user: userId, unit: unitId }, { $setOnInsert: data }, { upsert: true });
  }
  for (const attempt of attempts) {
    if (!(await User.exists({ _id: attempt.userId }))) continue;
    const unit = units.find(u => u.id === attempt.unitId);
    if (!unit) continue;
    await UserProgress.updateOne({ user: attempt.userId, unit: attempt.unitId, attemptedAt: null }, { $set: { lastAttempt: { ...attempt, courseId: unit.courseId, unitTitle: unit.title }, attemptedAt: new Date(attempt.createdAt) } });
  }
  await markers.updateOne({ _id: 'task03-lab5-v1' }, { $setOnInsert: { createdAt: new Date() } }, { upsert: true });
  return true;
}
export async function listUnits(courseId, userId) {
  const units = await Unit.find({ courseId }).sort({ order: 1, _id: 1 }).lean();
  const [progress, quizAttempts] = await Promise.all([
    UserProgress.find({ user: userId, unit: { $in: units.map(u => u._id) } }).lean(),
    quizResultsByUnit(userId, units.map(u => u._id)),
  ]);
  const byUnit = new Map(progress.map(p => [p.unit, p]));
  // Results were already scored and persisted by TASK-02's POST /api/quiz/submit.
  const finished = units.map(u => byUnit.get(u._id)?.status === 'COMPLETED'
    || (quizAttempts.get(u._id)?.scorePercent ?? 0) >= 70);
  const firstUnfinished = finished.findIndex(done => !done);
  return units.map((u, i) => {
    const p = byUnit.get(u._id);
    const quiz = quizAttempts.get(u._id);
    const status = finished[i] ? 'COMPLETED'
      : p?.status === 'AVAILABLE' ? 'AVAILABLE'
        : i === firstUnfinished ? 'CURRENT' : 'LOCKED';
    return { ...publicUnit(u), status, score: quiz?.scorePercent ?? p?.score ?? 0 };
  });
}

// TASK-03 Lab 6: real course names and progress, not hard-coded 42/18/8 percent.
export async function listCourseOverview(userId) {
  const courses = await Course.find().sort({ title: 1 }).lean();
  return Promise.all(courses.map(async course => {
    const units = await listUnits(course.id, userId);
    const completed = units.filter(u => u.status === 'COMPLETED').length;
    return {
      id: course.id,
      title: course.title,
      progress: units.length ? Math.round(100 * completed / units.length) : 0,
    };
  }));
}

export async function createUnit(courseId, data) {
  const last = await Unit.findOne({ courseId }).sort({ order: -1 }).lean();
  return publicUnit((await Unit.create({ _id: `UN-${randomUUID()}`, courseId, order: (last?.order || 0) + 1, ...data })).toObject());
}
export async function updateUnit(id, data) { const u = await Unit.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean(); return u ? publicUnit(u) : null; }
export async function deleteUnit(id) {
  const u = await Unit.findByIdAndDelete(id);
  if (!u) return false;
  await UserProgress.deleteMany({ unit: id });
  return true;
}
export async function latestAttempt(userId) {
  // TASK-02 owns server-scored QuizAttempt + XP; do not re-submit/re-award here.
  const live = await latestQuizResult(userId);
  if (live) return live;
  // Legacy Lab 5/demo attempts are still readable until data migration completes.
  const p = await UserProgress.findOne({ user: userId, lastAttempt: { $ne: null } })
    .sort({ attemptedAt: -1 }).lean();
  if (!p?.lastAttempt) return null;
  const unit = await Unit.findById(p.unit).lean();
  if (!unit) return null;
  const course = await Course.findOne({ id: unit.courseId }).lean();
  const next = await Unit.findOne({ courseId: unit.courseId, order: { $gt: unit.order } })
    .sort({ order: 1 }).lean();
  const nextProgress = next && await UserProgress.findOne({ user: userId, unit: next._id }).lean();
  const nextOpen = next && ['CURRENT', 'AVAILABLE', 'COMPLETED'].includes(nextProgress?.status);
  return {
    ...p.lastAttempt, unitTitle: unit.title, courseId: unit.courseId,
    courseTitle: course?.title || unit.courseId,
    nextUnitTitle: nextOpen ? next.title : null,
    nextUnitDesc: nextOpen ? 'Суралцах замаасаа үргэлжлүүлээрэй.' : 'Суралцах замаас ахицаа шалгана уу.',
    nextUnitStep: 'Суралцах зам руу',
  };
}
