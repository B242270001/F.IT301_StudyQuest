// TASK-04: Багшийн API — бүх endpoint зөвхөн TEACHER (нэвтрээгүй 401, STUDENT 403).
import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  createCourse,
  createLecture,
  deleteCourseCascade,
  getOverview,
  isTitleTaken,
  updateCourse,
} from "../store/teacher.js";
import { validateCourse, validateLecture } from "../validators/teacherCourse.js";

export const teacherRouter = Router();

teacherRouter.use("/teacher", requireAuth, requireRole("TEACHER"));

const sendError = (res, error) =>
  res.status(error.status).json({ message: error.message, field: error.field });

teacherRouter.get(
  "/teacher/overview",
  asyncHandler(async (_req, res) => {
    res.status(200).json(await getOverview());
  }),
);

teacherRouter.post(
  "/teacher/courses",
  asyncHandler(async (req, res) => {
    const { error, value } = validateCourse(req.body);
    if (error) return sendError(res, error);
    if (await isTitleTaken(value.title)) {
      return res.status(422).json({ message: "Ийм нэртэй хичээл аль хэдийн байна", field: "title" });
    }
    res.status(201).json({ course: await createCourse(value, req.user._id) });
  }),
);

teacherRouter.put(
  "/teacher/courses/:id",
  asyncHandler(async (req, res) => {
    const { error, value } = validateCourse(req.body);
    if (error) return sendError(res, error);
    if (await isTitleTaken(value.title, req.params.id)) {
      return res.status(422).json({ message: "Ийм нэртэй хичээл аль хэдийн байна", field: "title" });
    }
    const course = await updateCourse(req.params.id, value);
    if (!course) return res.status(404).json({ message: "Хичээл олдсонгүй" });
    res.status(200).json({ course });
  }),
);

teacherRouter.delete(
  "/teacher/courses/:id",
  asyncHandler(async (req, res) => {
    if (!(await deleteCourseCascade(req.params.id))) {
      return res.status(404).json({ message: "Хичээл олдсонгүй" });
    }
    res.status(204).end();
  }),
);

teacherRouter.post(
  "/teacher/lectures",
  asyncHandler(async (req, res) => {
    const { error, value } = validateLecture(req.body);
    if (error) return sendError(res, error);
    const result = await createLecture(value, req.user._id);
    if (result.notFound) return res.status(404).json({ message: result.notFound });
    res.status(201).json(result);
  }),
);
