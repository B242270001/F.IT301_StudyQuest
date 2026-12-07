// Seed асуултыг аль хэдийн ажиллаж буй DB-д (жишээ нь Atlas) нэг удаа нөхөж оруулах логик
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import mongoose from "mongoose";
import { QuizQuestion } from "../src/models/QuizQuestion.js";
import { resetQuiz, seedQuestions } from "../src/store/quiz.js";
import { SEED_QUESTIONS } from "../src/store/quizSeed.js";
import { setupTestDB } from "./helpers/db.js";

setupTestDB();

const markers = () => mongoose.connection.collection("studyquest_seed_markers");
const OLD_IDS = ["Q01", "Q02", "Q03", "Q04", "Q05", "Q06", "Q07", "Q08"];

beforeEach(async () => {
  await resetQuiz();
  await markers().deleteMany({});
});

test("every learning-path unit UN01–UN10 has seed questions with a valid correct answer", () => {
  for (let n = 1; n <= 10; n += 1) {
    const unitId = `UN${String(n).padStart(2, "0")}`;
    assert.ok(SEED_QUESTIONS.some((q) => q.unitId === unitId), `${unitId} has no questions`);
  }
  for (const q of SEED_QUESTIONS) {
    assert.ok(q.options.includes(q.correctAnswer), `${q.id} correctAnswer is not an option`);
  }
  assert.equal(new Set(SEED_QUESTIONS.map((q) => q.id)).size, SEED_QUESTIONS.length, "ids are unique");
});

test("an existing DB with only the old 8 questions gets the missing ones once", async () => {
  // Atlas-ийн одоогийн төлөв: зөвхөн хуучин 8 асуулт, marker байхгүй
  await QuizQuestion.deleteMany({ _id: { $nin: OLD_IDS } });
  await QuizQuestion.updateOne({ _id: "Q01" }, { questionText: "Багшийн зассан асуулт" });

  assert.equal(await seedQuestions(), true);
  assert.equal(await QuizQuestion.countDocuments(), SEED_QUESTIONS.length);
  assert.ok(await QuizQuestion.exists({ unitId: "UN09" }));

  // Байгаа асуултыг дарж бичихгүй
  const q01 = await QuizQuestion.findById("Q01").lean();
  assert.equal(q01.questionText, "Багшийн зассан асуулт");
});

test("runs only once: a seed question the teacher deleted is not recreated on restart", async () => {
  assert.equal(await seedQuestions(), false, "nothing missing after resetQuiz");
  await QuizQuestion.deleteOne({ _id: "Q09" });

  assert.equal(await seedQuestions(), false);
  assert.equal(await QuizQuestion.exists({ _id: "Q09" }), null);
});
