// TASK-02 (Lab 5): Асуулт/оролдлого MongoDB дээр — CRUD, check/submit, restart-ийн дараа хэвээр
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import request from "supertest";
import { app } from "../src/app.js";
import { QuizAttempt } from "../src/models/QuizAttempt.js";
import { User } from "../src/models/User.js";
import { resetStore as resetExploreStore } from "../src/store/explore.js";
import { resetStore } from "../src/store/users.js";
import { resetQuiz, seedQuestions } from "../src/store/quiz.js";
import { SEED_QUESTIONS } from "../src/store/quizSeed.js";

// Seed асуултын тоо өөрчлөгдөж болох тул тогтмол тоо биш, seed-ээс тооцно.
// UN11 нь seed асуултгүй нэгж — багшийн нэмсэн асуулт л тэнд байна.
const NEXT_ID = `Q${String(SEED_QUESTIONS.length + 1).padStart(2, "0")}`;
import { reconnectTestDB, setupTestDB } from "./helpers/db.js";

setupTestDB();

const tokens = {};
async function login(username, password) {
  const res = await request(app).post("/api/auth/login").send({ username, password });
  assert.equal(res.status, 200);
  return res.body.token;
}
const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

beforeEach(async () => {
  await resetStore();
  await resetQuiz();
  tokens.teacher = await login("bagsh", "teacher123");
  tokens.student = await login("temuulen", "student123"); // U05
});

const newQuestion = (over = {}) => ({
  unitId: "un11",
  questionText: "  React-д state-ийг ямар hook-оор зарлах вэ?  ",
  options: ["useState", "useFetch", "useRoute", "useStyle"],
  correctAnswer: "useState",
  explanation: "useState нь state зарлана.",
  xpReward: 15,
  ...over,
});

/* ---------- GET /api/quiz/:unitId ---------- */

test("GET /api/quiz/:unitId requires a token (401)", async () => {
  const res = await request(app).get("/api/quiz/UN04");
  assert.equal(res.status, 401);
});

test("GET /api/quiz/UN04 lists questions from MongoDB without the correct answer", async () => {
  const res = await request(app).get("/api/quiz/UN04").set(as("student"));
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 4);
  assert.deepEqual(
    [...new Set(res.body.map((q) => q.type))].sort(),
    ["CODE_OUTPUT", "MULTIPLE_CHOICE", "TRUE_FALSE"],
  );
  for (const q of res.body) {
    assert.equal(q.correctAnswer, undefined);
    assert.equal(q.explanation, undefined);
  }
});

test("GET /api/quiz/:unitId returns 404 for an unknown unit", async () => {
  const res = await request(app).get("/api/quiz/NOPE").set(as("student"));
  assert.equal(res.status, 404);
});

/* ---------- POST /api/quiz/check, /api/quiz/submit ---------- */

test("POST /api/quiz/check returns correct/incorrect feedback with explanation", async () => {
  const ok = await request(app)
    .post("/api/quiz/check")
    .set(as("student"))
    .send({ questionId: "Q02", answer: "Худал" });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.correct, true);
  assert.match(ok.body.explanation, /Class selector/);

  const bad = await request(app)
    .post("/api/quiz/check")
    .set(as("student"))
    .send({ questionId: "Q02", answer: "Үнэн" });
  assert.equal(bad.body.correct, false);
  assert.equal(bad.body.correctAnswer, "Худал");
});

test("POST /api/quiz/check validates input (422) and unknown question (404)", async () => {
  const empty = await request(app).post("/api/quiz/check").set(as("student")).send({});
  assert.equal(empty.status, 422);
  const missing = await request(app)
    .post("/api/quiz/check")
    .set(as("student"))
    .send({ questionId: "Q99", answer: "x" });
  assert.equal(missing.status, 404);
});

test("POST /api/quiz/submit stores the attempt, scores it and awards XP", async () => {
  const before = (await User.findById("U05")).totalXp;
  const res = await request(app)
    .post("/api/quiz/submit")
    .set(as("student"))
    .send({
      unitId: "UN04",
      answers: [
        { questionId: "Q01", answer: "Block элемент" },
        { questionId: "Q02", answer: "Үнэн" },
        { questionId: "Q03", answer: "object" },
      ],
    });
  assert.equal(res.status, 201);
  assert.equal(res.body.user, "U05");
  assert.equal(res.body.userId, "U05");
  assert.equal(res.body.totalCount, 4);
  assert.equal(res.body.correctCount, 2);
  assert.equal(res.body.scorePercent, 50);
  assert.equal(res.body.xpEarned, 20);
  assert.equal((await User.findById("U05")).totalXp, before + 20);

  const latest = await request(app).get("/api/quiz/attempts/latest").set(as("student"));
  assert.equal(latest.status, 200);
  assert.equal(latest.body.id, res.body.id);
  assert.equal(latest.body.userId, "U05");
});

test("GET /api/courses/practice returns courses stored in MongoDB", async () => {
  await resetExploreStore();
  const res = await request(app).get("/api/courses/practice");
  assert.equal(res.status, 200);
  assert.equal(Array.isArray(res.body), true);
  assert.ok(res.body.length >= 3);
  const c01 = res.body.find((c) => c.id === "C01");
  assert.equal(c01.title, "Веб систем ба технологи");
  assert.equal(c01.totalUnits, 6);
});

test("POST /api/quiz/submit returns 422 without answers and 404 for an unknown unit", async () => {
  const none = await request(app)
    .post("/api/quiz/submit")
    .set(as("student"))
    .send({ unitId: "UN04", answers: [] });
  assert.equal(none.status, 422);
  const unknown = await request(app)
    .post("/api/quiz/submit")
    .set(as("student"))
    .send({ unitId: "NOPE", answers: [{ questionId: "Q01", answer: "a" }] });
  assert.equal(unknown.status, 404);
});

/* ---------- /api/admin/questions (багш) ---------- */

test("admin questions: 401 without token, 403 for a student", async () => {
  assert.equal((await request(app).post("/api/admin/questions").send(newQuestion())).status, 401);
  const res = await request(app).post("/api/admin/questions").set(as("student")).send(newQuestion());
  assert.equal(res.status, 403);
});

test("POST /api/admin/questions creates a question (201) that the student then sees", async () => {
  const created = await request(app)
    .post("/api/admin/questions")
    .set(as("teacher"))
    .send(newQuestion());
  assert.equal(created.status, 201);
  assert.equal(created.body.id, NEXT_ID);
  assert.equal(created.body.unitId, "UN11");
  assert.equal(created.body.questionText, "React-д state-ийг ямар hook-оор зарлах вэ?");
  assert.equal(created.body.createdBy, "U10");

  const list = await request(app).get("/api/quiz/UN11").set(as("student"));
  assert.equal(list.status, 200);
  assert.equal(list.body[0].id, NEXT_ID);
});

test("POST /api/admin/questions returns 422 for invalid input and creates nothing", async () => {
  const cases = [
    [{ questionText: "   " }, "questionText"],
    [{ unitId: "!!" }, "unitId"],
    [{ options: ["a"] }, "options"],
    [{ options: ["a", "a"], correctAnswer: "a" }, "options"],
    [{ correctAnswer: "bусад" }, "correctAnswer"],
    [{ xpReward: 0 }, "xpReward"],
    [{ type: "ESSAY" }, "type"],
  ];
  for (const [over, field] of cases) {
    const res = await request(app)
      .post("/api/admin/questions")
      .set(as("teacher"))
      .send(newQuestion(over));
    assert.equal(res.status, 422, field);
    assert.equal(res.body.field, field);
  }
  const all = await request(app).get("/api/admin/questions").set(as("teacher"));
  assert.equal(all.body.length, SEED_QUESTIONS.length);
});

test("PUT /api/admin/questions/:id updates, validates and 404s", async () => {
  const ok = await request(app)
    .put("/api/admin/questions/Q01")
    .set(as("teacher"))
    .send({ questionText: "Шинэчилсэн асуулт", xpReward: 20 });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.questionText, "Шинэчилсэн асуулт");
  assert.equal(ok.body.xpReward, 20);
  assert.equal(ok.body.correctAnswer, "Block элемент");

  const bad = await request(app)
    .put("/api/admin/questions/Q01")
    .set(as("teacher"))
    .send({ options: ["x", "y"] });
  assert.equal(bad.status, 422);
  assert.equal(bad.body.field, "correctAnswer");

  const missing = await request(app)
    .put("/api/admin/questions/Q99")
    .set(as("teacher"))
    .send({ xpReward: 5 });
  assert.equal(missing.status, 404);
});

test("DELETE /api/admin/questions/:id removes it (204) then 404", async () => {
  const del = await request(app).delete("/api/admin/questions/Q08").set(as("teacher"));
  assert.equal(del.status, 204);
  const again = await request(app).delete("/api/admin/questions/Q08").set(as("teacher"));
  assert.equal(again.status, 404);
});

/* ---------- Persistence ---------- */

test("question and attempt survive a reconnect to MongoDB (no in-memory cache)", async () => {
  const created = await request(app)
    .post("/api/admin/questions")
    .set(as("teacher"))
    .send(newQuestion());
  assert.equal(created.status, 201);
  const submitted = await request(app)
    .post("/api/quiz/submit")
    .set(as("student"))
    .send({ unitId: "UN11", answers: [{ questionId: created.body.id, answer: "useState" }] });
  assert.equal(submitted.status, 201);

  await reconnectTestDB();
  // Restart үед seed дахин ажиллахад одоо байгаа өгөгдөл устахгүй.
  assert.equal(await seedQuestions(), false);

  const list = await request(app).get("/api/quiz/UN11").set(as("student"));
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 1);
  const attempt = await QuizAttempt.findById(submitted.body.id);
  assert.equal(attempt.user, "U05");
  assert.equal(attempt.correctCount, 1);
  assert.equal(attempt.answers[0].question, created.body.id);
});
