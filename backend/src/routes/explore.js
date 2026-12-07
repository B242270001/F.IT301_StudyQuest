import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  COURSE_CATEGORIES,
  createKnowledgeCheckAttempt,
  deleteLecture,
  findCourseById,
  findLectureById,
  listTopicsByCourse,
  searchCourses,
  updateLecture,
} from "../store/explore.js";
import { validateKnowledgeCheck, validateUpdateLecture } from "../validators/lecture.js";

export const exploreRouter = Router();
// TASK-05 (Lab 6): бүх endpoint JWT шаарддаг (нэвтрээгүй → 401);
// лекц засах/устгах зөвхөн TEACHER (оюутан → 403).
// exploreRouter нь /api дээр бусад router-тэй хамт холбогддог тул router.use() биш, route бүрт тус тусад нь тавина.
const authed = [requireAuth];
const teacherOnly = [requireAuth, requireRole("TEACHER")];
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const sendError = (res, error) =>
  res.status(error.status).json({ message: error.message, field: error.field, fields: error.fields });

// GET /api/courses/explore?search=&category=
exploreRouter.get("/courses/explore", ...authed, wrap(async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : "";
  const category =
    typeof req.query.category === "string" ? req.query.category.trim().toUpperCase() : "";
  if (category && !COURSE_CATEGORIES.includes(category)) {
    return res.status(422).json({
      message: `category нь ${COURSE_CATEGORIES.join(", ")}-ийн нэг байна`,
      field: "category",
    });
  }
  res.status(200).json(await searchCourses({ search, category }));
}));

// GET /api/courses/:courseId/topics
exploreRouter.get("/courses/:courseId/topics", ...authed, wrap(async (req, res) => {
  if (!(await findCourseById(req.params.courseId))) {
    return res.status(404).json({ message: "Хичээл олдсонгүй" });
  }
  res.status(200).json(await listTopicsByCourse(req.params.courseId));
}));

// GET /api/lectures/:id
exploreRouter.get("/lectures/:id", ...authed, wrap(async (req, res) => {
  const lecture = await findLectureById(req.params.id);
  if (!lecture) return res.status(404).json({ message: "Лекц олдсонгүй" });
  res.status(200).json(lecture);
}));

// PUT /api/lectures/:id
exploreRouter.put("/lectures/:id", ...teacherOnly, wrap(async (req, res) => {
  if (!(await findLectureById(req.params.id))) {
    return res.status(404).json({ message: "Лекц олдсонгүй" });
  }
  const { error, value } = validateUpdateLecture(req.body);
  if (error) return sendError(res, error);
  res.status(200).json(await updateLecture(req.params.id, value));
}));

// DELETE /api/lectures/:id
exploreRouter.delete("/lectures/:id", ...teacherOnly, wrap(async (req, res) => {
  if (!(await deleteLecture(req.params.id))) {
    return res.status(404).json({ message: "Лекц олдсонгүй" });
  }
  res.status(204).end();
}));

// POST /api/lectures/:id/knowledge-check
exploreRouter.post("/lectures/:id/knowledge-check", ...authed, wrap(async (req, res) => {
  const lecture = await findLectureById(req.params.id);
  if (!lecture) return res.status(404).json({ message: "Лекц олдсонгүй" });
  const { error, value } = validateKnowledgeCheck(req.body, lecture);
  if (error) return sendError(res, error);
  res.status(201).json(await createKnowledgeCheckAttempt(lecture, value));
}));