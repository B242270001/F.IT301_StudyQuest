// Сервер асах үед бүх seed-ийг зөв дарааллаар ажиллуулна.
// Нэгж (TASK-03) болон асуултын (TASK-02) seed-ийг marker-ээр нэг л удаа хийдэг.
// Хэрэв хичээлүүд устгагдаад дахин seed хийгдвэл, эсвэл нэгж ба асуулт хоёулаа
// бүрэн алга болсон бол тэдгээрийн marker-ийг цэвэрлэж дахин нөхөнө.
// Ингэхгүй бол хичээл байгаа ч суралцах зам, дадлага хоосон харагддаг.
import mongoose from "mongoose";
import { QuizQuestion } from "../models/QuizQuestion.js";
import { Unit } from "../models/Unit.js";
import { seedAchievements } from "./achievements.js";
import { seedExplore } from "./explore.js";
import { seedPathData } from "./pathUnits.js";
import { seedQuestions } from "./quiz.js";
import { seedUsers } from "./users.js";

const DEPENDENT_MARKERS = ["task02-questions-v2", "task03-lab5-v1"];

export async function seedDatabase(log = () => {}) {
  if (await seedUsers()) log("MongoDB хоосон байсан тул анхны хэрэглэгчдийг үүсгэлээ");
  if (await seedAchievements()) log("Анхны тэмдгүүдийг (achievements) үүсгэлээ"); // TASK-06

  const coursesReseeded = await seedExplore(); // TASK-05
  if (coursesReseeded) log("Хичээл, сэдэв, лекцийн seed өгөгдлийг үүсгэлээ");

  const [units, questions] = await Promise.all([
    Unit.estimatedDocumentCount(),
    QuizQuestion.estimatedDocumentCount(),
  ]);
  if (coursesReseeded || (units === 0 && questions === 0)) {
    await mongoose.connection
      .collection("studyquest_seed_markers")
      .deleteMany({ _id: { $in: DEPENDENT_MARKERS } });
  }

  if (await seedQuestions()) log("Анхны асуултуудыг (quiz questions) үүсгэлээ"); // TASK-02
  if (await seedPathData()) log("Суралцах замын нэгжүүдийг үүсгэлээ"); // TASK-03
}
