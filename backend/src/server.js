import "dotenv/config";
import { app } from "./app.js";
import { getJwtSecret } from "./auth/jwt.js";
import { connectDB } from "./db.js";
import { seedUsers } from "./store/users.js";
import { seedAchievements } from "./store/achievements.js";
<<<<<<< HEAD
import { seedQuestions } from "./store/quiz.js";
import { seedExplore } from "./store/explore.js";
=======
import { seedPathData } from "./store/pathUnits.js";
>>>>>>> 911f505 (feat(TASK-03): implement Lab5 MongoDB integration)

const PORT = Number(process.env.PORT) || 4000;

async function start() {
  getJwtSecret(); // production-д JWT_SECRET байхгүй бол асахаасаа өмнө зогсоно
  await connectDB(process.env.MONGODB_URI);
  if (await seedUsers()) {
    console.log("MongoDB хоосон байсан тул анхны хэрэглэгчдийг үүсгэлээ");
  }
  if (await seedAchievements()) {
    console.log("Анхны тэмдгүүдийг (achievements) үүсгэлээ"); // TASK-06
  }
<<<<<<< HEAD
  if (await seedQuestions()) {
    console.log("Анхны асуултуудыг (quiz questions) үүсгэлээ"); // TASK-02
  }
  if (await seedExplore()) {
    console.log("Хичээл, сэдэв, лекцийн seed өгөгдлийг үүсгэлээ"); // TASK-05
  }
=======
  await seedPathData(); // TASK-03: only seed once
>>>>>>> 911f505 (feat(TASK-03): implement Lab5 MongoDB integration)
  app.listen(PORT, () => {
    console.log(`StudyQuest API listening on ${PORT}`);
  });
}

start().catch((err) => {
  console.error("Сервер асаахад алдаа гарлаа:", err.message);
  process.exit(1);
});