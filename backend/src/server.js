import "dotenv/config";
import { app } from "./app.js";
import { getJwtSecret } from "./auth/jwt.js";
import { connectDB } from "./db.js";
import { seedDatabase } from "./store/seedAll.js";

const PORT = Number(process.env.PORT) || 4000;

async function start() {
  getJwtSecret(); // production-д JWT_SECRET байхгүй бол асахаасаа өмнө зогсоно
  await connectDB(process.env.MONGODB_URI);
  await seedDatabase(console.log);
  app.listen(PORT, () => {
    console.log(`StudyQuest API listening on ${PORT}`);
  });
}

start().catch((err) => {
  console.error("Сервер асаахад алдаа гарлаа:", err.message);
  process.exit(1);
});
