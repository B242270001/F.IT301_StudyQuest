import { Course, Topic, Lecture, KnowledgeCheckAttempt } from "../models/explore.js";
import { SEED_COURSES, SEED_LECTURES, SEED_TOPICS } from "./exploreSeed.js";

export const COURSE_CATEGORIES = [...new Set(SEED_COURSES.map((c) => c.category))];
export const DEMO_TYPES = [...new Set(SEED_LECTURES.map((l) => l.demoType))];

const HIDE = "-_id -__v";
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// DB hooson uyd l seed hiine. Server restart deer data-g ustgahgui.
export async function seedExplore() {
  if ((await Course.estimatedDocumentCount()) > 0) return false;
  await Course.insertMany(SEED_COURSES);
  await Topic.insertMany(SEED_TOPICS);
  await Lecture.insertMany(SEED_LECTURES);
  return true;
}

// Zuvhun test-d
export async function resetStore() {
  await Promise.all(
    [Course, Topic, Lecture, KnowledgeCheckAttempt].map((m) => m.deleteMany({})),
  );
  await seedExplore();
}

export async function searchCourses({ search = "", category = "" } = {}) {
  const filter = {};
  if (category) filter.category = category;
  const q = search.trim();
  if (q) {
    const re = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ title: re }, { description: re }];
  }
  const courses = await Course.find(filter).select(HIDE).lean();
  return Promise.all(
    courses.map(async (c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      category: c.category,
      icon: c.icon,
      isFeatured: c.isFeatured,
      topicCount: await Topic.countDocuments({ courseId: c.id }),
      lectureCount: await Lecture.countDocuments({ courseId: c.id }),
    })),
  );
}

export const findCourseById = (id) => Course.findOne({ id }).select(HIDE).lean();
export const findLectureById = (id) => Lecture.findOne({ id }).select(HIDE).lean();

export async function listTopicsByCourse(courseId) {
  const topics = await Topic.find({ courseId }).sort({ order: 1 }).select(HIDE).lean();
  const lectures = await Lecture.find({ courseId }).select("-_id id topicId title summary").lean();
  return topics.map((t) => ({
    ...t,
    lectures: lectures
      .filter((l) => l.topicId === t.id)
      .map((l) => ({ id: l.id, title: l.title, summary: l.summary })),
  }));
}

export const updateLecture = (id, patch) =>
  Lecture.findOneAndUpdate({ id }, { $set: patch }, { new: true }).select(HIDE).lean();

export async function deleteLecture(id) {
  return (await Lecture.deleteOne({ id })).deletedCount > 0;
}

export async function createKnowledgeCheckAttempt(lecture, answers) {
  const results = lecture.knowledgeCheck.map((q, i) => answers[i] === q.correctAnswer);
  const n = (await KnowledgeCheckAttempt.countDocuments()) + 1;
  const doc = await KnowledgeCheckAttempt.create({
    id: `KC${String(n).padStart(3, "0")}`,
    lectureId: lecture.id,
    score: results.filter(Boolean).length,
    total: results.length,
    results,
  });
  const { _id, __v, ...attempt } = doc.toObject();
  return { ...attempt, createdAt: attempt.createdAt.toISOString() };
}