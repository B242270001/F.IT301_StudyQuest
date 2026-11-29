import { randomUUID } from 'node:crypto';
import { LearningPath } from '../models/LearningPath.js';
const serialize = ({ _id, ...rest }) => ({ id: _id, ...rest });
export async function getLearningPaths() { return (await LearningPath.find().sort('_id').lean()).map(serialize); }
export async function getLearningPathById(id) { const p = await LearningPath.findById(id).lean(); return p ? serialize(p) : null; }
export async function createLearningPath(data) { return serialize((await LearningPath.create({ _id: `lp-${randomUUID()}`, ...data })).toObject()); }
export async function updateLearningPath(id, data) { const p = await LearningPath.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean(); return p ? serialize(p) : null; }
export async function deleteLearningPath(id) { return Boolean(await LearningPath.findByIdAndDelete(id)); }
export async function seedLearningPaths() {
  const seed = [
    { _id: 'lp-1', title: 'Web Development Foundations', description: 'Learn HTML, CSS, and basic JavaScript.', stepsCount: 5, category: 'Web' },
    { _id: 'lp-2', title: 'MERN Stack Mastery', description: 'Build fullstack apps with MongoDB, Express, React, Node.', stepsCount: 8, category: 'Fullstack' },
  ];
  for (const { _id, ...data } of seed) await LearningPath.updateOne({ _id }, { $setOnInsert: data }, { upsert: true });
}
