// TASK-02 (Lab 6): Quiz & Admin Questions — JWT authentication (401), role-based authorization (403),
// өөрийн хүрээ (own scope) ба оролтын баталгаажуулалт (422).
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import jwt from "jsonwebtoken";
import request from "supertest";
import { app } from "../src/app.js";
import { getJwtSecret } from "../src/auth/jwt.js";
import { QuizAttempt } from "../src/models/QuizAttempt.js";
import { QuizQuestion } from "../src/models/QuizQuestion.js";
import { User } from "../src/models/User.js";
import { resetQuiz } from "../src/store/quiz.js";
import { SEED_QUESTIONS } from "../src/store/quizSeed.js";
import { resetStore } from "../src/store/users.js";
import { setupTestDB } from "./helpers/db.js";

setupTestDB();

const tokens = {};
async function login(username, password) {
  const res = await request(app).post("/api/auth/login").send({ username, password });
  assert.equal(res.status, 200, `login ${username}`);
  return res.body.token;
}
const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

beforeEach(async () => {
  await resetStore();
  await resetQuiz();
  tokens.teacher = await login("bagsh", "teacher123"); // U10
  tokens.student = await login("temuulen", "student123"); // U05
  tokens.otherStudent = await login("anujin", "student123"); // U01
});

const sampleQuestion = (over = {}) => ({
  unitId: "UN07",
  type: "MULTIPLE_CHOICE",
  questionText: "Lab 6 эрхийн шалгалтын асуулт",
  options: ["Зөв", "Буруу"],
  correctAnswer: "Зөв",
  xpReward: 15,
  ...over,
});

/* ---------- 1. Authentication (401) ---------- */

const PROTECTED = [
  ["GET /api/quiz/UN04", (r) => r.get("/api/quiz/UN04")],
  ["GET /api/quiz/attempts/latest", (r) => r.get("/api/quiz/attempts/latest")],
  ["POST /api/quiz/check", (r) => r.post("/api/quiz/check").send({ questionId: "Q01", answer: "Block элемент" })],
  [
    "POST /api/quiz/submit",
    (r) => r.post("/api/quiz/submit").send({ unitId: "UN04", answers: [{ questionId: "Q01", answer: "Block элемент" }] }),
  ],
  ["GET /api/admin/questions", (r) => r.get("/api/admin/questions")],
  ["POST /api/admin/questions", (r) => r.post("/api/admin/questions").send(sampleQuestion())],
  ["PUT /api/admin/questions/Q01", (r) => r.put("/api/admin/questions/Q01").send({ xpReward: 20 })],
  ["DELETE /api/admin/questions/Q01", (r) => r.delete("/api/admin/questions/Q01")],
];

for (const [name, call] of PROTECTED) {
  test(`${name}: anonymous request returns 401`, async () => {
    const res = await call(request(app));
    assert.equal(res.status, 401);
  });
}

test("forged, malformed, expired and revoked tokens return 401 on quiz and admin endpoints", async () => {
  const forged = jwt.sign({ sub: "U10", role: "TEACHER", jti: "x" }, "wrong-secret", { issuer: "studyquest" });
  const expired = jwt.sign({ sub: "U05", role: "STUDENT", jti: "x" }, getJwtSecret(), {
    issuer: "studyquest",
    expiresIn: -10,
  });

  assert.equal((await request(app).get("/api/admin/questions").set({ Authorization: `Bearer ${forged}` })).status, 401);
  assert.equal((await request(app).get("/api/quiz/UN04").set({ Authorization: tokens.student })).status, 401);
  assert.equal((await request(app).get("/api/quiz/UN04").set({ Authorization: `Bearer ${expired}` })).status, 401);

  await request(app).post("/api/auth/logout").set(as("teacher"));
  assert.equal((await request(app).get("/api/admin/questions").set(as("teacher"))).status, 401);
  assert.equal((await request(app).post("/api/admin/questions").set(as("teacher")).send(sampleQuestion())).status, 401);
});

/* ---------- 2. Role-based authorization (403 vs TEACHER 200/201/204) ---------- */

const TEACHER_ONLY = [
  ["GET /api/admin/questions", (r) => r.get("/api/admin/questions"), 200],
  ["POST /api/admin/questions", (r) => r.post("/api/admin/questions").send(sampleQuestion()), 201],
  ["PUT /api/admin/questions/Q01", (r) => r.put("/api/admin/questions/Q01").send({ xpReward: 25 }), 200],
  ["DELETE /api/admin/questions/Q08", (r) => r.delete("/api/admin/questions/Q08"), 204],
];

for (const [name, call, okStatus] of TEACHER_ONLY) {
  test(`${name}: STUDENT gets 403, TEACHER gets ${okStatus}`, async () => {
    const asStudent = await call(request(app)).set(as("student"));
    assert.equal(asStudent.status, 403);
    assert.ok(asStudent.body.message);

    const asTeacher = await call(request(app)).set(as("teacher"));
    assert.equal(asTeacher.status, okStatus);
  });
}

test("forbidden student write changes nothing in MongoDB", async () => {
  await request(app).post("/api/admin/questions").set(as("student")).send(sampleQuestion());
  await request(app).put("/api/admin/questions/Q01").set(as("student")).send({ questionText: "Хакер" });
  await request(app).delete("/api/admin/questions/Q01").set(as("student"));

  assert.equal(await QuizQuestion.countDocuments(), SEED_QUESTIONS.length);
  assert.notEqual((await QuizQuestion.findById("Q01")).questionText, "Хакер");
});

test("teacher role is verified from MongoDB, not trusted from the JWT claim", async () => {
  await User.updateOne({ _id: "U10" }, { role: "STUDENT" });
  const res = await request(app).post("/api/admin/questions").set(as("teacher")).send(sampleQuestion());
  assert.equal(res.status, 403);
});

test("POST /api/admin/questions records createdBy from the authenticated teacher (ignores body createdBy)", async () => {
  const res = await request(app)
    .post("/api/admin/questions")
    .set(as("teacher"))
    .send(sampleQuestion({ createdBy: "U05" }));
  assert.equal(res.status, 201);
  assert.equal(res.body.createdBy, "U10");
});

/* ---------- 3. Own-scope isolation & validation ---------- */

test("quiz attempts and XP awards are strictly scoped to req.user", async () => {
  const otherBefore = (await User.findById("U01")).totalXp;
  const studentBefore = (await User.findById("U05")).totalXp;

  // Body дотор өөр userId дамжуулсан ч token-ий эзэнд (U05) л хадгална
  const submit = await request(app)
    .post("/api/quiz/submit")
    .set(as("student"))
    .send({
      userId: "U01",
      unitId: "UN04",
      answers: [{ questionId: "Q01", answer: "Block элемент" }],
    });
  assert.equal(submit.status, 201);
  assert.equal(submit.body.userId, "U05");
  assert.equal((await User.findById("U05")).totalXp, studentBefore + 10);
  assert.equal((await User.findById("U01")).totalXp, otherBefore);

  // Өөр оюутан (U01) бусдын оролдлогыг харахгүй
  const otherLatest = await request(app).get("/api/quiz/attempts/latest").set(as("otherStudent"));
  assert.equal(otherLatest.status, 404);
  assert.equal(await QuizAttempt.countDocuments({ user: "U01" }), 0);

  const myLatest = await request(app).get("/api/quiz/attempts/latest").set(as("student"));
  assert.equal(myLatest.status, 200);
  assert.equal(myLatest.body.id, submit.body.id);
});

test("validation rejects whitespace unitId, malformed answers, and empty PUT body with 422", async () => {
  const blankUnit = await request(app)
    .post("/api/quiz/submit")
    .set(as("student"))
    .send({ unitId: "   ", answers: [{ questionId: "Q01", answer: "Block элемент" }] });
  assert.equal(blankUnit.status, 422);
  assert.equal(blankUnit.body.field, "unitId");

  const badAnswers = await request(app)
    .post("/api/quiz/submit")
    .set(as("student"))
    .send({ unitId: "UN04", answers: [{ answer: "x" }] });
  assert.equal(badAnswers.status, 422);
  assert.equal(badAnswers.body.field, "answers");

  const emptyPut = await request(app).put("/api/admin/questions/Q01").set(as("teacher")).send({});
  assert.equal(emptyPut.status, 422);
});
