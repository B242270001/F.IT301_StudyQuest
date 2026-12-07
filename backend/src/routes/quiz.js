// TASK-02 (Lab 5): /api/quiz/* (оюутан) ба /api/admin/questions (багш) — MongoDB дээр.
import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { toPublicQuestion } from "../models/QuizQuestion.js";
import {
  createQuestion,
  deleteQuestion,
  findQuestion,
  latestAttempt,
  listPracticeCourses,
  listQuestions,
  submitAttempt,
  updateQuestion,
} from "../store/quiz.js";
import { checkAnswerInOptions, validateQuestion } from "../validators/question.js";

export const quizRouter = Router();

const sendError = (res, { status, message, field }) => res.status(status).json({ message, field });
const notFound = (res) => res.status(404).json({ message: "Асуулт олдсонгүй" });

/* ---------- Дадлагын хичээлүүд (MongoDB Course) ---------- */
quizRouter.get(
  "/courses/practice",
  asyncHandler(async (_req, res) => {
    res.status(200).json(await listPracticeCourses());
  }),
);

/* ---------- Оюутан ---------- */
quizRouter.use("/quiz", requireAuth);

// Зөв хариултгүйгээр асуултуудыг буцаана. Нэгж хоосон/байхгүй бол 404.
quizRouter.get(
  "/quiz/attempts/latest",
  asyncHandler(async (req, res) => {
    const attempt = await latestAttempt(req.user._id);
    if (!attempt) return res.status(404).json({ message: "Оролдлого олдсонгүй" });
    res.status(200).json(attempt);
  }),
);

quizRouter.get(
  "/quiz/:unitId",
  asyncHandler(async (req, res) => {
    const unit = req.params.unitId.trim().toUpperCase();
    if (!unit) {
      return res.status(404).json({ message: "Энэ нэгжид асуулт олдсонгүй" });
    }
    const questions = await listQuestions(unit);
    if (questions.length === 0) {
      return res.status(404).json({ message: "Энэ нэгжид асуулт олдсонгүй" });
    }
    res.status(200).json(questions.map(toPublicQuestion));
  }),
);

// Нэг асуултын хариултыг шалгаж зөв/буруу, тайлбарыг буцаана (inline feedback).
quizRouter.post(
  "/quiz/check",
  asyncHandler(async (req, res) => {
    const { questionId, answer } = req.body ?? {};
    if (
      typeof questionId !== "string" ||
      !questionId.trim() ||
      typeof answer !== "string" ||
      !answer.trim()
    ) {
      return res.status(422).json({ message: "questionId ба answer шаардлагатай", field: "answer" });
    }
    const question = await findQuestion(questionId.trim());
    if (!question) return notFound(res);
    res.status(200).json({
      questionId: question._id,
      correct: answer === question.correctAnswer,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
    });
  }),
);

// Бүх хариултыг илгээж оролдлогыг MongoDB-д хадгална.
quizRouter.post(
  "/quiz/submit",
  asyncHandler(async (req, res) => {
    const { unitId, answers } = req.body ?? {};
    if (typeof unitId !== "string" || !unitId.trim()) {
      return res.status(422).json({ message: "unitId шаардлагатай", field: "unitId" });
    }
    if (
      !Array.isArray(answers) ||
      answers.length === 0 ||
      answers.some((a) => !a || typeof a.questionId !== "string" || !a.questionId.trim())
    ) {
      return res.status(422).json({ message: "unitId ба answers шаардлагатай", field: "answers" });
    }
    const unit = unitId.trim().toUpperCase();
    if ((await listQuestions(unit)).length === 0) {
      return res.status(404).json({ message: "Энэ нэгжид асуулт олдсонгүй" });
    }
    const attempt = await submitAttempt(req.user, unit, answers);
    res.status(201).json(attempt);
  }),
);

/* ---------- Багш: асуултын CRUD ---------- */
quizRouter.use("/admin/questions", requireAuth, requireRole("TEACHER"));

quizRouter.get(
  "/admin/questions",
  asyncHandler(async (req, res) => {
    const unitId = typeof req.query.unitId === "string" ? req.query.unitId.trim().toUpperCase() : "";
    res.status(200).json(await listQuestions(unitId));
  }),
);

quizRouter.post(
  "/admin/questions",
  asyncHandler(async (req, res) => {
    const { error, value } = validateQuestion(req.body);
    if (error) return sendError(res, error);
    const mismatch = checkAnswerInOptions(value.options, value.correctAnswer);
    if (mismatch) return sendError(res, mismatch);
    res.status(201).json(await createQuestion(value, req.user._id));
  }),
);

quizRouter.put(
  "/admin/questions/:id",
  asyncHandler(async (req, res) => {
    const { error, value } = validateQuestion(req.body, { partial: true });
    if (error) return sendError(res, error);
    if (Object.keys(value).length === 0) {
      return res.status(422).json({ message: "Шинэчлэх талбар оруулна уу", field: "questionText" });
    }
    const current = await findQuestion(req.params.id);
    if (!current) return notFound(res);
    const mismatch = checkAnswerInOptions(
      value.options ?? current.options,
      value.correctAnswer ?? current.correctAnswer,
    );
    if (mismatch) return sendError(res, mismatch);
    res.status(200).json(await updateQuestion(req.params.id, value));
  }),
);

quizRouter.delete(
  "/admin/questions/:id",
  asyncHandler(async (req, res) => {
    if (!(await deleteQuestion(req.params.id))) return notFound(res);
    res.status(204).end();
  }),
);
