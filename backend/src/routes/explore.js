import { Router } from "express";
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

// TASK-05 · Lab 4: Хичээлийн сан, сэдэв, лекц
export const exploreRouter = Router();

// GET /api/courses/explore?search=&category=
exploreRouter.get("/courses/explore", (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : "";
  const category = typeof req.query.category === "string" ? req.query.category.trim().toUpperCase() : "";

  if (category && !COURSE_CATEGORIES.includes(category)) {
    return res.status(422).json({
      message: `category нь ${COURSE_CATEGORIES.join(", ")}-ийн нэг байна`,
      field: "category",
    });
  }
  res.status(200).json(searchCourses({ search, category }));
});

// GET /api/courses/:courseId/topics
exploreRouter.get("/courses/:courseId/topics", (req, res) => {
  if (!findCourseById(req.params.courseId)) {
    return res.status(404).json({ message: "Хичээл олдсонгүй" });
  }
  res.status(200).json(listTopicsByCourse(req.params.courseId));
});

// GET /api/lectures/:id
exploreRouter.get("/lectures/:id", (req, res) => {
  const lecture = findLectureById(req.params.id);
  if (!lecture) return res.status(404).json({ message: "Лекц олдсонгүй" });
  res.status(200).json(lecture);
});

// PUT /api/lectures/:id
exploreRouter.put("/lectures/:id", (req, res) => {
  if (!findLectureById(req.params.id)) {
    return res.status(404).json({ message: "Лекц олдсонгүй" });
  }
  const { error, value } = validateUpdateLecture(req.body);
  if (error) {
    return res
      .status(error.status)
      .json({ message: error.message, field: error.field, fields: error.fields });
  }
  res.status(200).json(updateLecture(req.params.id, value));
});

// DELETE /api/lectures/:id
exploreRouter.delete("/lectures/:id", (req, res) => {
  if (!deleteLecture(req.params.id)) {
    return res.status(404).json({ message: "Лекц олдсонгүй" });
  }
  res.status(204).end();
});

// POST /api/lectures/:id/knowledge-check
exploreRouter.post("/lectures/:id/knowledge-check", (req, res) => {
  const lecture = findLectureById(req.params.id);
  if (!lecture) return res.status(404).json({ message: "Лекц олдсонгүй" });

  const { error, value } = validateKnowledgeCheck(req.body, lecture);
  if (error) {
    return res
      .status(error.status)
      .json({ message: error.message, field: error.field, fields: error.fields });
  }
  res.status(201).json(createKnowledgeCheckAttempt(lecture, value));
});
