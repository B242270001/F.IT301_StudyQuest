// Existing Lab 4 URL/filename retained for compatibility; now persistent.
import express from 'express';
import { getLearningPaths, getLearningPathById, createLearningPath, updateLearningPath, deleteLearningPath } from '../store/learningPaths.js';
import { validateLearningPath } from '../validators/learningPaths.js';
import { asyncHandler as run } from '../middleware/asyncHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
const router = express.Router();
const missing = (res) => res.status(404).json({ error: 'Learning path not found.' });
const teacher = [requireAuth, requireRole('TEACHER')];
router.get('/', run(async (_req, res) => res.json(await getLearningPaths())));
router.get('/:id', run(async (req, res) => { const item = await getLearningPathById(req.params.id); return item ? res.json(item) : missing(res); }));
router.post('/', ...teacher, validateLearningPath, run(async (req, res) => res.status(201).json(await createLearningPath(req.pathData))));
router.put('/:id', ...teacher, validateLearningPath, run(async (req, res) => { const item = await updateLearningPath(req.params.id, req.pathData); return item ? res.json(item) : missing(res); }));
router.delete('/:id', ...teacher, run(async (req, res) => (await deleteLearningPath(req.params.id)) ? res.status(204).end() : missing(res)));
export default router;
