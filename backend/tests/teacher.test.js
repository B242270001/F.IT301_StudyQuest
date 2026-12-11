// TASK-04: /api/teacher/* — хичээлийн CRUD, лекц нэмэх, статистик (MongoDB, зөвхөн TEACHER)
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import request from "supertest";
import { app } from "../src/app.js";
import { Course, Lecture, Topic } from "../src/models/explore.js";
import { Unit } from "../src/models/Unit.js";
import { resetStore as resetExplore } from "../src/store/explore.js";
import { resetStore as resetUsers } from "../src/store/users.js";
import { setupTestDB } from "./helpers/db.js";

setupTestDB();

let teacher;
let student;

async function login(username, password) {
  const res = await request(app).post("/api/auth/login").send({ username, password });
  return { Authorization: `Bearer ${res.body.token}` };
}

beforeEach(async () => {
  await resetUsers();
  await resetExplore();
  await Unit.deleteMany({});
  teacher = await login("bagsh", "teacher123");
  student = await login("temuulen", "student123");
});

const NEW_COURSE = {
  title: "Мобайл хөгжүүлэлт",
  description: "React Native ашиглан гар утасны апп бүтээх үндэс",
  category: "PROGRAMMING",
  icon: "mobile",
};

/* ---------- Эрх: 401 / 403 ---------- */

test("teacher endpoints: anonymous 401, STUDENT 403", async () => {
  assert.equal((await request(app).get("/api/teacher/overview")).status, 401);
  assert.equal((await request(app).post("/api/teacher/courses").send(NEW_COURSE)).status, 401);
  assert.equal((await request(app).get("/api/teacher/overview").set(student)).status, 403);
  assert.equal((await request(app).post("/api/teacher/courses").set(student).send(NEW_COURSE)).status, 403);
  assert.equal((await request(app).delete("/api/teacher/courses/C01").set(student)).status, 403);
  assert.ok(await Course.exists({ id: "C01" }), "student could not delete");
});

/* ---------- Overview ---------- */

test("GET /api/teacher/overview returns stats, courses and students from MongoDB", async () => {
  const res = await request(app).get("/api/teacher/overview").set(teacher);
  assert.equal(res.status, 200);
  assert.equal(res.body.stats.courseCount, res.body.courses.length);
  assert.ok(res.body.courses.some((c) => c.id === "C01" && c.lectureCount >= 1));
  assert.ok(res.body.students.length >= 1);
  assert.ok(res.body.students.every((s) => s.id !== "U10"), "teacher is not a student");
  assert.equal(res.body.students[0].passwordHash, undefined);
  assert.equal(res.body.xpByCourse.length, res.body.courses.length);
});

/* ---------- CRUD ---------- */

test("course CRUD: create 201 → listed → update 200 → delete 204 → gone", async () => {
  const created = await request(app).post("/api/teacher/courses").set(teacher).send(NEW_COURSE);
  assert.equal(created.status, 201);
  const { id } = created.body.course;
  assert.match(id, /^C\d+$/);
  assert.equal(created.body.course.createdBy, "U10");

  const overview = await request(app).get("/api/teacher/overview").set(teacher);
  assert.ok(overview.body.courses.some((c) => c.id === id && c.title === NEW_COURSE.title));

  // Хичээлийн сангаас (TASK-05) ч харагдана — нэг өгөгдлийн эх үүсвэр
  const explore = await request(app).get("/api/courses/explore").set(teacher);
  assert.ok(explore.body.some((c) => c.id === id));

  const updated = await request(app)
    .put(`/api/teacher/courses/${id}`)
    .set(teacher)
    .send({ ...NEW_COURSE, title: "Мобайл апп хөгжүүлэлт" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.course.title, "Мобайл апп хөгжүүлэлт");

  const removed = await request(app).delete(`/api/teacher/courses/${id}`).set(teacher);
  assert.equal(removed.status, 204);
  assert.equal(await Course.exists({ id }), null);
  assert.equal((await request(app).delete(`/api/teacher/courses/${id}`).set(teacher)).status, 404);
});

test("POST /api/teacher/courses validates input (422) and creates nothing", async () => {
  const before = await Course.countDocuments();
  const empty = await request(app).post("/api/teacher/courses").set(teacher).send({ ...NEW_COURSE, title: "" });
  assert.equal(empty.status, 422);
  assert.equal(empty.body.field, "title");

  const shortDesc = await request(app)
    .post("/api/teacher/courses")
    .set(teacher)
    .send({ ...NEW_COURSE, description: "богино" });
  assert.equal(shortDesc.body.field, "description");

  const badCategory = await request(app)
    .post("/api/teacher/courses")
    .set(teacher)
    .send({ ...NEW_COURSE, category: "COOKING" });
  assert.equal(badCategory.body.field, "category");

  assert.equal(await Course.countDocuments(), before);
});

test("course title is unique (case-insensitive) on create and update", async () => {
  const dup = await request(app)
    .post("/api/teacher/courses")
    .set(teacher)
    .send({ ...NEW_COURSE, title: "веб систем ба технологи" });
  assert.equal(dup.status, 422);
  assert.equal(dup.body.field, "title");

  const sameTitleUpdate = await request(app)
    .put("/api/teacher/courses/C01")
    .set(teacher)
    .send({ ...NEW_COURSE, title: "Веб систем ба технологи" });
  assert.equal(sameTitleUpdate.status, 200, "a course may keep its own title");
});

test("PUT /api/teacher/courses/:id returns 404 for a missing course", async () => {
  const res = await request(app).put("/api/teacher/courses/C99").set(teacher).send(NEW_COURSE);
  assert.equal(res.status, 404);
});

test("DELETE /api/teacher/courses/:id removes the course's topics, lectures and units too", async () => {
  const { id } = (await request(app).post("/api/teacher/courses").set(teacher).send(NEW_COURSE)).body.course;
  await Unit.create({ _id: "UNX1", courseId: id, title: "Түр нэгж", order: 99 });
  const res = await request(app).delete(`/api/teacher/courses/${id}`).set(teacher);
  assert.equal(res.status, 204);
  assert.equal(await Topic.countDocuments({ courseId: id }), 0);
  assert.equal(await Lecture.countDocuments({ courseId: id }), 0);
  assert.equal(await Unit.countDocuments({ courseId: id }), 0);
});

test("DELETE /api/teacher/courses/:id refuses to delete a core (seed) course", async () => {
  const res = await request(app).delete("/api/teacher/courses/C01").set(teacher);
  assert.equal(res.status, 403);
  assert.ok(await Course.exists({ id: "C01" }));
  const overview = await request(app).get("/api/teacher/overview").set(teacher);
  assert.equal(overview.body.courses.find((c) => c.id === "C01").isCore, true);
});

/* ---------- Лекц ---------- */

test("POST /api/teacher/lectures creates a topic + lecture readable via /api/lectures/:id", async () => {
  const { body } = await request(app).post("/api/teacher/courses").set(teacher).send(NEW_COURSE);
  const res = await request(app)
    .post("/api/teacher/lectures")
    .set(teacher)
    .send({
      courseId: body.course.id,
      topicTitle: "Компонент",
      title: "Анхны компонент",
      content: "React Native дээр компонент бичих нь...",
      demoType: "REACT_RENDER",
      materials: [{ name: "slides.pdf", sizeBytes: 1200 }],
      knowledgeCheck: [{ question: "Компонент гэж юу вэ?", options: ["UI хэсэг", "Өгөгдлийн сан"] }],
    });
  assert.equal(res.status, 201);
  const lecture = await request(app).get(`/api/lectures/${res.body.lecture.id}`).set(teacher);
  assert.equal(lecture.status, 200);
  assert.equal(lecture.body.title, "Анхны компонент");

  const topics = await request(app).get(`/api/courses/${body.course.id}/topics`).set(teacher);
  assert.equal(topics.status, 200);
});

test("POST /api/teacher/lectures: 422 for missing content or bad material, 404 for unknown course", async () => {
  const base = { courseId: "C01", topicTitle: "Шинэ сэдэв", title: "Шинэ лекц", content: "Агуулга" };
  const noContent = await request(app).post("/api/teacher/lectures").set(teacher).send({ ...base, content: "" });
  assert.equal(noContent.status, 422);
  assert.equal(noContent.body.field, "content");

  const badFile = await request(app)
    .post("/api/teacher/lectures")
    .set(teacher)
    .send({ ...base, materials: [{ name: "virus.exe", sizeBytes: 10 }] });
  assert.equal(badFile.body.field, "materials");

  const missing = await request(app).post("/api/teacher/lectures").set(teacher).send({ ...base, courseId: "C99" });
  assert.equal(missing.status, 404);
});

/* ---------- TASK-03-тай холбоо ---------- */

test("a course created by the teacher accepts learning-path units (course checked in MongoDB, not mock)", async () => {
  const { body } = await request(app).post("/api/teacher/courses").set(teacher).send(NEW_COURSE);
  const unit = await request(app)
    .post(`/api/units/path/${body.course.id}`)
    .set(teacher)
    .send({ title: "Анхны нэгж", xp: 60, unitGroup: 1 });
  assert.equal(unit.status, 201);

  const path = await request(app).get(`/api/units/path/${body.course.id}`).set(student);
  assert.equal(path.status, 200);

  const missing = await request(app)
    .post("/api/units/path/C99")
    .set(teacher)
    .send({ title: "Анхны нэгж", xp: 60, unitGroup: 1 });
  assert.equal(missing.status, 404);
});
