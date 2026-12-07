import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import request from "supertest";
import { app } from "../src/app.js";
import { resetStore } from "../src/store/explore.js";
import { resetStore as resetUsers } from "../src/store/users.js";
import { reconnectTestDB, setupTestDB } from "./helpers/db.js";

setupTestDB();

let teacher;
let student;

async function login(username, password) {
  const res = await request(app).post("/api/auth/login").send({ username, password });
  return { Authorization: `Bearer ${res.body.token}` };
}

beforeEach(async () => {
  await resetStore();
  await resetUsers();
  teacher = await login("bagsh", "teacher123");
  student = await login("temuulen", "student123");
});

// ---- GET /api/courses/explore ----

test("GET /api/courses/explore returns 200 with every course and its counts", async () => {
  const res = await request(app).get("/api/courses/explore").set(student);
  assert.equal(res.status, 200);
  assert.equal(Array.isArray(res.body), true);
  assert.ok(res.body.length >= 3);
  const web = res.body.find((c) => c.id === "C01");
  assert.equal(web.title, "Веб систем ба технологи");
  assert.equal(web.topicCount, 6);
  assert.equal(web.lectureCount, 6);
});

test("GET /api/courses/explore?search= filters by title/description, case-insensitive", async () => {
  const res = await request(app).get("/api/courses/explore").set(student).query({ search: "ВЕБ" });
  assert.equal(res.status, 200);
  assert.ok(res.body.length >= 1);
  assert.ok(res.body.every((c) => `${c.title} ${c.description}`.toLowerCase().includes("веб")));
});

test("GET /api/courses/explore?search= returns 200 and an empty list when nothing matches", async () => {
  const res = await request(app).get("/api/courses/explore").set(student).query({ search: "zzz-байхгүй" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
});

test("GET /api/courses/explore?category= filters by category", async () => {
  const res = await request(app).get("/api/courses/explore").set(student).query({ category: "database" });
  assert.equal(res.status, 200);
  assert.ok(res.body.length >= 1);
  assert.ok(res.body.every((c) => c.category === "DATABASE"));
});

test("GET /api/courses/explore returns 422 for an unknown category", async () => {
  const res = await request(app).get("/api/courses/explore").set(student).query({ category: "COOKING" });
  assert.equal(res.status, 422);
  assert.equal(res.body.field, "category");
});

// ---- GET /api/courses/:courseId/topics ----

test("GET /api/courses/:courseId/topics returns ordered topics with their lectures", async () => {
  const res = await request(app).get("/api/courses/C01/topics").set(student);
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 6);
  assert.deepEqual(res.body.map((t) => t.order), [1, 2, 3, 4, 5, 6]);
  assert.equal(res.body[0].lectures[0].id, "L01");
  assert.equal(res.body[0].lectures[0].content, undefined);
});

test("GET /api/courses/:courseId/topics returns 404 when the course is missing", async () => {
  const res = await request(app).get("/api/courses/NOPE/topics").set(student);
  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Хичээл олдсонгүй");
});

// ---- GET /api/lectures/:id ----

test("GET /api/lectures/:id returns 200 with the full lecture", async () => {
  const res = await request(app).get("/api/lectures/L01").set(student);
  assert.equal(res.status, 200);
  assert.equal(res.body.id, "L01");
  assert.equal(res.body.title, "Client-Server загвар");
  assert.ok(res.body.content.length > 0);
  assert.equal(Array.isArray(res.body.knowledgeCheck), true);
});

test("GET /api/lectures/:id returns 404 when the lecture is missing", async () => {
  const res = await request(app).get("/api/lectures/NOPE").set(student);
  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Лекц олдсонгүй");
});

// ---- PUT /api/lectures/:id ----

test("PUT /api/lectures/:id updates only the given fields and returns 200", async () => {
  const res = await request(app).put("/api/lectures/L01").set(teacher).send({ title: "  Шинэ гарчиг  " });
  assert.equal(res.status, 200);
  assert.equal(res.body.title, "Шинэ гарчиг");
  assert.equal(res.body.summary, "Вэб хэрхэн ажилладаг талаар суурь ойлголт.");

  const again = await request(app).get("/api/lectures/L01").set(student);
  assert.equal(again.body.title, "Шинэ гарчиг");
});

test("PUT /api/lectures/:id returns 422 for an empty title", async () => {
  const res = await request(app).put("/api/lectures/L01").set(teacher).send({ title: "  " });
  assert.equal(res.status, 422);
  assert.equal(res.body.field, "title");
});

test("PUT /api/lectures/:id returns 422 for an unknown demoType and for an empty body", async () => {
  const badDemo = await request(app).put("/api/lectures/L01").set(teacher).send({ demoType: "FLASH" });
  assert.equal(badDemo.status, 422);
  assert.equal(badDemo.body.field, "demoType");

  const empty = await request(app).put("/api/lectures/L01").set(teacher).send({});
  assert.equal(empty.status, 422);
});

test("PUT /api/lectures/:id reports every invalid field at once in `fields`", async () => {
  const res = await request(app).put("/api/lectures/L01").set(teacher).send({ title: "", summary: "x", demoType: "FLASH" });
  assert.equal(res.status, 422);
  assert.equal(res.body.field, "title");
  assert.deepEqual(Object.keys(res.body.fields).sort(), ["demoType", "summary", "title"]);

  const unchanged = await request(app).get("/api/lectures/L01").set(student);
  assert.equal(unchanged.body.title, "Client-Server загвар");
});

test("PUT /api/lectures/:id returns 404 when the lecture is missing", async () => {
  const res = await request(app).put("/api/lectures/NOPE").set(teacher).send({ title: "Шинэ гарчиг" });
  assert.equal(res.status, 404);
});

// ---- DELETE /api/lectures/:id ----

test("DELETE /api/lectures/:id returns 204 and the lecture is gone afterwards", async () => {
  const res = await request(app).delete("/api/lectures/L06").set(teacher);
  assert.equal(res.status, 204);

  const after = await request(app).get("/api/lectures/L06").set(student);
  assert.equal(after.status, 404);
});

test("DELETE /api/lectures/:id returns 404 when the lecture is missing", async () => {
  const res = await request(app).delete("/api/lectures/NOPE").set(teacher);
  assert.equal(res.status, 404);
});

// ---- POST /api/lectures/:id/knowledge-check ----

test("POST /api/lectures/:id/knowledge-check creates an attempt with 201 and scores it", async () => {
  const lecture = (await request(app).get("/api/lectures/L01").set(student)).body;
  const correct = lecture.knowledgeCheck.map((q) => q.correctAnswer);

  const res = await request(app).post("/api/lectures/L01/knowledge-check").set(student).send({ answers: correct });
  assert.equal(res.status, 201);
  assert.match(res.body.id, /^KC\d{3}$/);
  assert.equal(res.body.lectureId, "L01");
  assert.equal(res.body.score, res.body.total);
  assert.equal(res.body.total, lecture.knowledgeCheck.length);

  const wrong = await request(app).post("/api/lectures/L01/knowledge-check").set(student).send({ answers: ["буруу"] });
  assert.equal(wrong.status, 201);
  assert.equal(wrong.body.score, 0);
});

test("POST /api/lectures/:id/knowledge-check returns 422 for a missing or wrong-sized answers array", async () => {
  const missing = await request(app).post("/api/lectures/L01/knowledge-check").set(student).send({});
  assert.equal(missing.status, 422);
  assert.equal(missing.body.field, "answers");

  const tooMany = await request(app).post("/api/lectures/L01/knowledge-check").set(student).send({ answers: ["a", "b"] });
  assert.equal(tooMany.status, 422);

  const blank = await request(app).post("/api/lectures/L01/knowledge-check").set(student).send({ answers: [""] });
  assert.equal(blank.status, 422);
});

test("POST /api/lectures/:id/knowledge-check returns 422 when the lecture has no questions, 404 when missing", async () => {
  const none = await request(app).post("/api/lectures/L03/knowledge-check").set(student).send({ answers: [] });
  assert.equal(none.status, 422);

  const missing = await request(app).post("/api/lectures/NOPE/knowledge-check").set(student).send({ answers: ["a"] });
  assert.equal(missing.status, 404);
});
// ---- Persistence: backend restart-ийн дараа өгөгдөл хэвээр ----

test("an edited and a deleted lecture and a new attempt survive a backend restart (MongoDB reconnect)", async () => {
  await request(app).put("/api/lectures/L01").set(teacher).send({ title: "Restart-ийн дараа ч үлдэнэ" });
  await request(app).delete("/api/lectures/L06").set(teacher);
  const attempt = await request(app).post("/api/lectures/L01/knowledge-check").set(student).send({ answers: ["буруу"] });
  assert.equal(attempt.status, 201);

  await reconnectTestDB(); // сервер унаад дахин асахыг дууриана

  const edited = await request(app).get("/api/lectures/L01").set(student);
  assert.equal(edited.body.title, "Restart-ийн дараа ч үлдэнэ");
  const deleted = await request(app).get("/api/lectures/L06").set(student);
  assert.equal(deleted.status, 404);
});

// ---- Lab 6: Authentication / authorization (TASK-05) ----

const BAD_TOKEN = { Authorization: "Bearer not-a-real-token" };

test("Lab 6: every explore/lecture endpoint returns 401 without a token", async () => {
  const calls = [
    request(app).get("/api/courses/explore"),
    request(app).get("/api/courses/C01/topics"),
    request(app).get("/api/lectures/L01"),
    request(app).put("/api/lectures/L01").send({ title: "Хакердсан гарчиг" }),
    request(app).delete("/api/lectures/L01"),
    request(app).post("/api/lectures/L01/knowledge-check").send({ answers: ["x"] }),
  ];
  for (const res of await Promise.all(calls)) assert.equal(res.status, 401);

  // Нэвтрээгүй хүсэлт өгөгдлийг өөрчлөөгүй
  const lecture = await request(app).get("/api/lectures/L01").set(student);
  assert.equal(lecture.status, 200);
  assert.equal(lecture.body.title, "Client-Server загвар");
});

test("Lab 6: forged or malformed tokens get 401", async () => {
  assert.equal((await request(app).get("/api/courses/explore").set(BAD_TOKEN)).status, 401);
  assert.equal((await request(app).put("/api/lectures/L01").set(BAD_TOKEN).send({ title: "Хуурамч" })).status, 401);
  const noScheme = await request(app).get("/api/lectures/L01").set({ Authorization: "Basic abc" });
  assert.equal(noScheme.status, 401);
});

test("Lab 6: a logged-out token can no longer read lectures (401)", async () => {
  const token = student.Authorization.split(" ")[1];
  const out = await request(app).post("/api/auth/logout").set(student);
  assert.equal(out.status, 204);
  const res = await request(app).get("/api/lectures/L01").set({ Authorization: `Bearer ${token}` });
  assert.equal(res.status, 401);
});

test("Lab 6: STUDENT cannot edit or delete a lecture (403) and nothing changes", async () => {
  const put = await request(app).put("/api/lectures/L01").set(student).send({ title: "Оюутны засвар" });
  assert.equal(put.status, 403);
  const del = await request(app).delete("/api/lectures/L06").set(student);
  assert.equal(del.status, 403);

  const l1 = await request(app).get("/api/lectures/L01").set(student);
  assert.equal(l1.body.title, "Client-Server загвар");
  const l6 = await request(app).get("/api/lectures/L06").set(student);
  assert.equal(l6.status, 200);
});

test("Lab 6: authorization is checked before the lecture lookup (403, not 404, for a student)", async () => {
  assert.equal((await request(app).put("/api/lectures/NOPE").set(student).send({ title: "Шинэ гарчиг" })).status, 403);
  assert.equal((await request(app).delete("/api/lectures/NOPE").set(student)).status, 403);
});

test("Lab 6: TEACHER may edit and delete lectures; STUDENT and TEACHER may read and take the knowledge check", async () => {
  assert.equal((await request(app).put("/api/lectures/L01").set(teacher).send({ title: "Багшийн засвар" })).status, 200);
  assert.equal((await request(app).delete("/api/lectures/L06").set(teacher)).status, 204);
  assert.equal((await request(app).get("/api/courses/explore").set(teacher)).status, 200);
  assert.equal((await request(app).get("/api/lectures/L01").set(student)).status, 200);
  const kc = await request(app).post("/api/lectures/L01/knowledge-check").set(student).send({ answers: ["буруу"] });
  assert.equal(kc.status, 201);
});
