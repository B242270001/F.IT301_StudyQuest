// Хичээл устгагдсаны дараа сервер дахин асахад суралцах зам, дадлагын асуулт сэргэх ёстой
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import mongoose from "mongoose";
import { QuizQuestion } from "../src/models/QuizQuestion.js";
import { Unit } from "../src/models/Unit.js";
import { Course } from "../src/models/explore.js";
import { seedDatabase } from "../src/store/seedAll.js";
import { deleteCourseCascade } from "../src/store/teacher.js";
import { setupTestDB } from "./helpers/db.js";

setupTestDB();

beforeEach(async () => {
  await mongoose.connection.db.dropDatabase();
  await seedDatabase();
});

test("seeds units and questions on a fresh database", async () => {
  assert.ok((await Unit.countDocuments()) > 0);
  assert.ok((await QuizQuestion.countDocuments()) > 0);
});

test("restores units and questions after every course was deleted and re-seeded", async () => {
  for (const { id } of await Course.find({}, { id: 1 }).lean()) await deleteCourseCascade(id);
  assert.equal(await Unit.countDocuments(), 0);
  assert.equal(await QuizQuestion.countDocuments(), 0);

  await seedDatabase(); // сервер дахин асав

  assert.ok((await Course.countDocuments()) > 0);
  assert.ok((await Unit.countDocuments({ courseId: "C01" })) > 0);
  assert.ok(await QuizQuestion.exists({ unitId: "UN01" }));
});

test("self-heals when courses exist but units and questions are gone (stale markers)", async () => {
  await Promise.all([Unit.deleteMany({}), QuizQuestion.deleteMany({})]);

  await seedDatabase();

  assert.ok((await Unit.countDocuments()) > 0);
  assert.ok((await QuizQuestion.countDocuments()) > 0);
});

test("does not bring back a single unit a teacher deliberately deleted", async () => {
  const before = await Unit.countDocuments();
  await Unit.deleteOne({ _id: "UN01" });

  await seedDatabase();

  assert.equal(await Unit.countDocuments(), before - 1);
  assert.equal(await Unit.exists({ _id: "UN01" }), null);
});
