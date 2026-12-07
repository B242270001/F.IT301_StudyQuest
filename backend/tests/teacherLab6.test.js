// TASK-04 (Lab 6): эзэмшигчийн шалгалт (403) ба материал upload (401/403/413/422/201)
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import request from "supertest";
import { app } from "../src/app.js";
import { Course } from "../src/models/explore.js";
import { Material } from "../src/models/Material.js";
import { resetStore as resetExplore } from "../src/store/explore.js";
import { createUser, resetStore as resetUsers } from "../src/store/users.js";
import { setupTestDB } from "./helpers/db.js";

setupTestDB();

let teacher;
let otherTeacher;
let student;

async function login(username, password) {
  const res = await request(app).post("/api/auth/login").send({ username, password });
  return { Authorization: `Bearer ${res.body.token}` };
}

beforeEach(async () => {
  await resetUsers();
  await resetExplore();
  await Material.deleteMany({});
  await createUser({
    username: "bagsh2",
    password: "teacher456",
    displayName: "Хоёр дахь багш",
    role: "TEACHER",
    gender: "male",
  });
  teacher = await login("bagsh", "teacher123");
  otherTeacher = await login("bagsh2", "teacher456");
  student = await login("temuulen", "student123");
});

const NEW_COURSE = {
  title: "Машин сургалт",
  description: "Машин сургалтын үндсэн ойлголт, загварууд",
  category: "PROGRAMMING",
  icon: "ai",
};

const PDF = Buffer.from("%PDF-1.4\n% StudyQuest test\n");

function upload(headers, { name = "slides.pdf", type = "application/pdf", body = PDF } = {}) {
  const req = request(app).post("/api/uploads/material").set("Content-Type", type);
  if (name !== null) req.set("X-File-Name", encodeURIComponent(name));
  if (headers) req.set(headers);
  return req.send(body);
}

/* ---------- Эзэмшигчийн шалгалт ---------- */

test("only the teacher who created a course may update or delete it (other teacher 403)", async () => {
  const { body } = await request(app).post("/api/teacher/courses").set(teacher).send(NEW_COURSE);
  const { id } = body.course;

  const foreignPut = await request(app)
    .put(`/api/teacher/courses/${id}`)
    .set(otherTeacher)
    .send({ ...NEW_COURSE, title: "Булаасан хичээл" });
  assert.equal(foreignPut.status, 403);

  const foreignDelete = await request(app).delete(`/api/teacher/courses/${id}`).set(otherTeacher);
  assert.equal(foreignDelete.status, 403);

  const stored = await Course.findOne({ id }).lean();
  assert.equal(stored.title, NEW_COURSE.title, "course unchanged after forbidden requests");

  const ownPut = await request(app)
    .put(`/api/teacher/courses/${id}`)
    .set(teacher)
    .send({ ...NEW_COURSE, title: "Машин сургалт II" });
  assert.equal(ownPut.status, 200);
  assert.equal((await request(app).delete(`/api/teacher/courses/${id}`).set(teacher)).status, 204);
});

test("seeded courses belong to their teacher (U10): other teacher 403, owner 200; missing course 404", async () => {
  const body = { ...NEW_COURSE, title: "Веб систем ба технологи" };
  assert.equal((await request(app).put("/api/teacher/courses/C01").set(otherTeacher).send(body)).status, 403);
  assert.equal((await request(app).delete("/api/teacher/courses/C01").set(otherTeacher)).status, 403);
  assert.ok(await Course.exists({ id: "C01" }));
  assert.equal((await request(app).put("/api/teacher/courses/C01").set(teacher).send(body)).status, 200);
  assert.equal((await request(app).delete("/api/teacher/courses/C99").set(otherTeacher)).status, 404);
});

/* ---------- Материал upload ---------- */

test("POST /api/uploads/material: anonymous 401, STUDENT 403, nothing stored", async () => {
  assert.equal((await upload(null)).status, 401);
  assert.equal((await upload(student)).status, 403);
  assert.equal(await Material.countDocuments(), 0);
});

test("POST /api/uploads/material stores the file in MongoDB and serves it back", async () => {
  const res = await upload(teacher, { name: "Лекц 1.pdf" });
  assert.equal(res.status, 201);
  const { material } = res.body;
  assert.equal(material.name, "Лекц 1.pdf");
  assert.equal(material.type, "pdf");
  assert.equal(material.sizeBytes, PDF.length);
  assert.match(material.url, /^\/api\/uploads\/material\/[a-f0-9]{24}$/);

  // Нэвтэрсэн оюутан татаж үзнэ, нэвтрээгүй бол 401
  const file = await request(app).get(material.url).set(student).buffer(true);
  assert.equal(file.status, 200);
  assert.equal(file.headers["content-type"], "application/pdf");
  assert.equal(Buffer.compare(Buffer.from(file.body), PDF), 0);
  assert.equal((await request(app).get(material.url)).status, 401);
  assert.equal((await request(app).get("/api/uploads/material/000000000000000000000000").set(student)).status, 404);
});

test("POST /api/uploads/material rejects wrong type (422), empty file (422) and >10 MB (413)", async () => {
  const exe = await upload(teacher, { name: "virus.exe", type: "application/octet-stream" });
  assert.equal(exe.status, 422);
  assert.equal(exe.body.field, "file");

  // Өргөтгөл pdf боловч MIME нь таарахгүй
  const spoofed = await upload(teacher, { name: "notes.pdf", type: "application/x-msdownload" });
  assert.equal(spoofed.status, 422);

  const noName = await upload(teacher, { name: null });
  assert.equal(noName.status, 422);

  const empty = await upload(teacher, { body: Buffer.alloc(0) });
  assert.equal(empty.status, 422);

  const tooBig = await upload(teacher, { name: "big.png", type: "image/png", body: Buffer.alloc(10 * 1024 * 1024 + 1) });
  assert.equal(tooBig.status, 413);
  assert.equal(tooBig.body.field, "file");

  assert.equal(await Material.countDocuments(), 0);
});

test("uploaded material link is saved on a lecture; forged links are rejected (422)", async () => {
  const { body: up } = await upload(teacher);
  const base = { courseId: "C01", topicTitle: "Шинэ сэдэв", title: "Материалтай лекц", content: "Агуулга" };

  const ok = await request(app)
    .post("/api/teacher/lectures")
    .set(teacher)
    .send({ ...base, materials: [up.material] });
  assert.equal(ok.status, 201);
  const lecture = await request(app).get(`/api/lectures/${ok.body.lecture.id}`).set(teacher);
  assert.equal(lecture.body.materials[0].url, up.material.url);

  const forged = await request(app)
    .post("/api/teacher/lectures")
    .set(teacher)
    .send({ ...base, materials: [{ name: "x.pdf", sizeBytes: 1, url: "https://evil.example/x.pdf" }] });
  assert.equal(forged.status, 422);
  assert.equal(forged.body.field, "materials");
});
