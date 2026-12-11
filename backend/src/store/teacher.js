// TASK-04: Багшийн өрөө — хичээлийн CRUD, лекц нэмэх, статистик (MongoDB).
// Course/Topic/Lecture model-ийг TASK-05 (explore) эзэмшдэг; энд дахин ашиглана.
import { Course, KnowledgeCheckAttempt, Lecture, Topic } from "../models/explore.js";
import { QuizAttempt } from "../models/QuizAttempt.js";
import { QuizQuestion } from "../models/QuizQuestion.js";
import { Unit } from "../models/Unit.js";
import { User } from "../models/User.js";
import { UserProgress } from "../models/UserProgress.js";
import { SEED_COURSES } from "./exploreSeed.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Үндсэн (seed) хичээлүүд: суралцах зам, дадлагын асуулт тэдгээрт холбогддог тул устгахыг хориглоно.
const CORE_COURSE_IDS = new Set(SEED_COURSES.map((c) => c.id));
export const isCoreCourse = (id) => CORE_COURSE_IDS.has(id);

const publicCourse = (c) => ({
  id: c.id,
  title: c.title,
  description: c.description,
  category: c.category,
  icon: c.icon || "code",
  materials: c.materials || [],
  createdBy: c.createdBy || null,
  createdAt: c.createdAt || null,
  isCore: isCoreCourse(c.id),
});

// "C01", "L05", "TP12" маягийн дараагийн дугаар
async function nextId(Model, prefix) {
  const docs = await Model.find({ id: new RegExp(`^${prefix}\\d+$`) }, { id: 1 }).lean();
  const max = docs.reduce((acc, d) => Math.max(acc, Number(d.id.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(max + 1).padStart(2, "0")}`;
}

export async function isTitleTaken(title, exceptId = null) {
  const filter = { title: new RegExp(`^${escapeRegex(title)}$`, "i") };
  if (exceptId) filter.id = { $ne: exceptId };
  return Boolean(await Course.exists(filter));
}

export async function getOverview() {
  const [courses, students, attempts, units, lectures] = await Promise.all([
    Course.find().sort({ id: 1 }).lean(),
    User.find({ role: "STUDENT" }).sort({ totalXp: -1 }).lean(),
    QuizAttempt.find({}, { unitId: 1, scorePercent: 1, xpEarned: 1 }).lean(),
    Unit.find({}, { _id: 1, courseId: 1 }).lean(),
    Lecture.find({}, { courseId: 1 }).lean(),
  ]);

  const unitCourse = new Map(units.map((u) => [u._id, u.courseId]));
  const xpBy = new Map();
  for (const a of attempts) {
    const courseId = unitCourse.get(a.unitId);
    if (courseId) xpBy.set(courseId, (xpBy.get(courseId) || 0) + (a.xpEarned || 0));
  }
  const avgScore = attempts.length
    ? Math.round(attempts.reduce((s, a) => s + a.scorePercent, 0) / attempts.length)
    : 0;

  return {
    stats: {
      courseCount: courses.length,
      studentCount: students.length,
      avgScore,
      attemptCount: attempts.length,
    },
    xpByCourse: courses.map((c) => ({ courseId: c.id, title: c.title, xp: xpBy.get(c.id) || 0 })),
    courses: courses.map((c) => ({
      ...publicCourse(c),
      unitCount: units.filter((u) => u.courseId === c.id).length,
      lectureCount: lectures.filter((l) => l.courseId === c.id).length,
    })),
    students: students.map((s) => ({
      id: s._id,
      displayName: s.displayName,
      major: s.major || "",
      totalXp: s.totalXp,
      streakDays: s.streakDays,
      lastActiveAt: s.lastActiveAt,
    })),
  };
}

export async function createCourse(value, teacherId) {
  const course = await Course.create({
    id: await nextId(Course, "C"),
    ...value,
    isFeatured: false,
    createdBy: teacherId,
    createdAt: new Date().toISOString(),
  });
  return publicCourse(course);
}

// Lab 6: хичээлийн эзэмшигч (seed хичээлд createdBy байхгүй → null)
export async function findCourseOwner(id) {
  const course = await Course.findOne({ id }, { createdBy: 1 }).lean();
  return course ? { createdBy: course.createdBy || null } : null;
}

export async function updateCourse(id, value) {
  const course = await Course.findOneAndUpdate({ id }, { $set: value }, { new: true }).lean();
  return course ? publicCourse(course) : null;
}

// Хичээл устгахад түүний сэдэв, лекц, нэгж, асуулт, ахицыг хамт устгана.
export async function deleteCourseCascade(id) {
  const course = await Course.findOne({ id }).lean();
  if (!course) return false;
  const lectureIds = (await Lecture.find({ courseId: id }, { id: 1 }).lean()).map((l) => l.id);
  const unitIds = (await Unit.find({ courseId: id }, { _id: 1 }).lean()).map((u) => u._id);
  await Promise.all([
    Topic.deleteMany({ courseId: id }),
    Lecture.deleteMany({ courseId: id }),
    KnowledgeCheckAttempt.deleteMany({ lectureId: { $in: lectureIds } }),
    Unit.deleteMany({ courseId: id }),
    UserProgress.deleteMany({ unit: { $in: unitIds } }),
    QuizQuestion.deleteMany({ unitId: { $in: unitIds } }),
  ]);
  await Course.deleteOne({ id });
  return true;
}

export async function createLecture(value, teacherId) {
  const course = await Course.findOne({ id: value.courseId }).lean();
  if (!course) return { notFound: "Хичээл олдсонгүй" };

  let topic;
  if (value.topicId) {
    topic = await Topic.findOne({ id: value.topicId, courseId: value.courseId }).lean();
    if (!topic) return { notFound: "Сэдэв олдсонгүй" };
  } else {
    topic = await Topic.findOne({
      courseId: value.courseId,
      title: new RegExp(`^${escapeRegex(value.topicTitle)}$`, "i"),
    }).lean();
    if (!topic) {
      const last = await Topic.findOne({ courseId: value.courseId }).sort({ order: -1 }).lean();
      topic = await Topic.create({
        id: await nextId(Topic, "TP"),
        courseId: value.courseId,
        title: value.topicTitle,
        order: (last?.order || 0) + 1,
      });
    }
  }

  const lecture = await Lecture.create({
    id: await nextId(Lecture, "L"),
    courseId: value.courseId,
    topicId: topic.id,
    title: value.title,
    summary: value.summary,
    content: value.content,
    codeSample: value.codeSample,
    demoType: value.demoType,
    materials: value.materials,
    knowledgeCheck: value.knowledgeCheck,
    createdBy: teacherId,
    createdAt: new Date().toISOString(),
  });
  return { lecture: { id: lecture.id, title: lecture.title, topicId: topic.id, courseId: lecture.courseId } };
}
