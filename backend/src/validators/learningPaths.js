export function validateLearningPath(req, res, next) {
  const { title, description, stepsCount, category = '' } = req.body || {};
  const bad = (field) => res.status(422).json({ error: `Invalid ${field}`, message: `Invalid ${field}`, field });
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 120) return bad('title');
  if (typeof description !== 'string' || !description.trim() || description.trim().length > 1000) return bad('description');
  if (!Number.isInteger(stepsCount) || stepsCount < 1 || stepsCount > 1000) return bad('stepsCount');
  if (typeof category !== 'string' || category.length > 80) return bad('category');
  req.pathData = { title: title.trim(), description: description.trim(), stepsCount, category: category.trim() };
  next();
}
export function validateUnit(req, res, next) {
  const { title, xp, unitGroup } = req.body || {};
  const bad = (field) => res.status(422).json({ message: `Буруу утга: ${field}`, field });
  if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 40) return bad('title');
  if (!Number.isInteger(xp) || xp < 10 || xp > 500) return bad('xp');
  if (!Number.isInteger(unitGroup) || unitGroup < 1 || unitGroup > 10) return bad('unitGroup');
  req.unitData = { title: title.trim(), xp, unitGroup };
  next();
}
