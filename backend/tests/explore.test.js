import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import request from "supertest";
import { app } from "../src/app.js";
import { resetStore } from "../src/store/explore.js";
import { reconnectTestDB, setupTestDB } from "./helpers/db.js";

setupTestDB();

beforeEach(async () => {
  await resetStore();
});

// ---- GET /api/courses/explore ----

test("GET /api/courses/explore returns 200 with every course and its counts", async () => {
  const res = await request(app).get("/api/courses/explore");
  assert.equal(res.status, 200);
  assert.equal(Array.isArray(res.body), true);
  assert.ok(res.body.length >= 3);
  const web = res.body.find((c) => c.id === "C01");
  assert.equal(web.title, "Веб систем ба технологи");
  assert.equal(web.topicCount, 6);
  assert.equal(web.lectureCount, 6);
});

test("GET /api/courses/explore?search= filters by title/description, case-insensitive", async () => {
  const res = await request(app).get("/api/courses/explore").query({ search: "ВЕБ" });
  assert.equal(res.status, 200);
  assert.ok(res.body.length >= 1);
  assert.ok(res.body.every((c) => `${c.title} ${c.description}`.toLowerCase().includes("веб")));
});

test("GET /api/courses/explore?search= returns 200 and an empty list when nothing matches", async () => {
  const res = await request(app).get("/api/courses/explore").query({ search: "zzz-байхгүй" });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
});

test("GET /api/courses/explore?category= filters by category", async () => {
  const res = await request(app).get("/api/courses/explore").query({ category: "database" });
  assert.equal(res.status, 200);
  assert.ok(res.body.length >= 1);
  assert.ok(res.body.every((c) => c.category === "DATABASE"));
});

test("GET /api/courses/explore returns 422 for an unknown category", async () => {
  const res = await request(app).get("/api/courses/explore").query({ category: "COOKING" });
  assert.equal(res.status, 422);
  assert.equal(res.body.field, "category");
});

// ---- GET /api/courses/:courseId/topics ----

test("GET /api/courses/:courseId/topics returns ordered topics with their lectures", async () => {
  const res = await request(app).get("/api/courses/C01/topics");
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 6);
  assert.deepEqual(res.body.map((t) => t.order), [1, 2, 3, 4, 5, 6]);
  assert.equal(res.body[0].lectures[0].id, "L01");
  assert.equal(res.body[0].lectures[0].content, undefined);
});

test("GET /api/courses/:courseId/topics returns 404 when the course is missing", async () => {
  const res = await request(app).get("/api/courses/NOPE/topics");
  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Хичээл олдсонгүй");
});

// ---- GET /api/lectures/:id ----

test("GET /api/lectures/:id returns 200 with the full lecture", async () => {
  const res = await request(app).get("/api/lectures/L01");
  assert.equal(res.status, 200);
  assert.equal(res.body.id, "L01");
  assert.equal(res.body.title, "Client-Server загвар");
  assert.ok(res.body.content.length > 0);
  assert.equal(Array.isArray(res.body.knowledgeCheck), true);
});

test("GET /api/lectures/:id returns 404 when the lecture is missing", async () => {
  const res = await request(app).get("/api/lectures/NOPE");
  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Лекц олдсонгүй");
});

// ---- PUT /api/lectures/:id ----

test("PUT /api/lectures/:id updates only the given fields and returns 200", async () => {
  const res = await request(app).put("/api/lectures/L01").send({ title: "  Шинэ гарчиг  " });
  assert.equal(res.status, 200);
  assert.equal(res.body.title, "Шинэ гарчиг");
  assert.equal(res.body.summary, "Вэб хэрхэн ажилладаг талаар суурь ойлголт.");

  const again = await request(app).get("/api/lectures/L01");
  assert.equal(again.body.title, "Шинэ гарчиг");
});

test("PUT /api/lectures/:id returns 422 for an empty title", async () => {
  const res = await request(app).put("/api/lectures/L01").send({ title: "  " });
  assert.equal(res.status, 422);
  assert.equal(res.body.field, "title");
});

test("PUT /api/lectures/:id returns 422 for an unknown demoType and for an empty body", async () => {
  const badDemo = await request(app).put("/api/lectures/L01").send({ demoType: "FLASH" });
  assert.equal(badDemo.status, 422);
  assert.equal(badDemo.body.field, "demoType");

  const empty = await request(app).put("/api/lectures/L01").send({});
  assert.equal(empty.status, 422);
});

test("PUT /api/lectures/:id reports every invalid field at once in `fields`", async () => {
  const res = await request(app).put("/api/lectures/L01").send({ title: "", summary: "x", demoType: "FLASH" });
  assert.equal(res.status, 422);
  assert.equal(res.body.field, "title");
  assert.deepEqual(Object.keys(res.body.fields).sort(), ["demoType", "summary", "title"]);

  const unchanged = await request(app).get("/api/lectures/L01");
  assert.equal(unchanged.body.title, "Client-Server загвар");
});

test("PUT /api/lectures/:id returns 404 when the lecture is missing", async () => {
  const res = await request(app).put("/api/lectures/NOPE").send({ title: "Шинэ гарчиг" });
  assert.equal(res.status, 404);
});

// ---- DELETE /api/lectures/:id ----

test("DELETE /api/lectures/:id returns 204 and the lecture is gone afterwards", async () => {
  const res = await request(app).delete("/api/lectures/L06");
  assert.equal(res.status, 204);

  const after = await request(app).get("/api/lectures/L06");
  assert.equal(after.status, 404);
});

test("DELETE /api/lectures/:id returns 404 when the lecture is missing", async () => {
  const res = await request(app).delete("/api/lectures/NOPE");
  assert.equal(res.status, 404);
});

// ---- POST /api/lectures/:id/knowledge-check ----

test("POST /api/lectures/:id/knowledge-check creates an attempt with 201 and scores it", async () => {
  const lecture = (await request(app).get("/api/lectures/L01")).body;
  const correct = lecture.knowledgeCheck.map((q) => q.correctAnswer);

  const res = await request(app).post("/api/lectures/L01/knowledge-check").send({ answers: correct });
  assert.equal(res.status, 201);
  assert.match(res.body.id, /^KC\d{3}$/);
  assert.equal(res.body.lectureId, "L01");
  assert.equal(res.body.score, res.body.total);
  assert.equal(res.body.total, lecture.knowledgeCheck.length);

  const wrong = await request(app).post("/api/lectures/L01/knowledge-check").send({ answers: ["буруу"] });
  assert.equal(wrong.status, 201);
  assert.equal(wrong.body.score, 0);
});

test("POST /api/lectures/:id/knowledge-check returns 422 for a missing or wrong-sized answers array", async () => {
  const missing = await request(app).post("/api/lectures/L01/knowledge-check").send({});
  assert.equal(missing.status, 422);
  assert.equal(missing.body.field, "answers");

  const tooMany = await request(app).post("/api/lectures/L01/knowledge-check").send({ answers: ["a", "b"] });
  assert.equal(tooMany.status, 422);

  const blank = await request(app).post("/api/lectures/L01/knowledge-check").send({ answers: [""] });
  assert.equal(blank.status, 422);
});

test("POST /api/lectures/:id/knowledge-check returns 422 when the lecture has no questions, 404 when missing", async () => {
  const none = await request(app).post("/api/lectures/L03/knowledge-check").send({ answers: [] });
  assert.equal(none.status, 422);

  const missing = await request(app).post("/api/lectures/NOPE/knowledge-check").send({ answers: ["a"] });
  assert.equal(missing.status, 404);
});
// ---- Persistence: backend restart-ийн дараа өгөгдөл хэвээр ----

test("an edited and a deleted lecture and a new attempt survive a backend restart (MongoDB reconnect)", async () => {
  await request(app).put("/api/lectures/L01").send({ title: "Restart-ийн дараа ч үлдэнэ" });
  await request(app).delete("/api/lectures/L06");
  const attempt = await request(app).post("/api/lectures/L01/knowledge-check").send({ answers: ["буруу"] });
  assert.equal(attempt.status, 201);

  await reconnectTestDB(); // сервер унаад дахин асахыг дууриана

  const edited = await request(app).get("/api/lectures/L01");
  assert.equal(edited.body.title, "Restart-ийн дараа ч үлдэнэ");
  const deleted = await request(app).get("/api/lectures/L06");
  assert.equal(deleted.status, 404);
});