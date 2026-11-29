import { SEED_COURSES, SEED_LECTURES, SEED_TOPICS } from "./exploreSeed.js";

// TASK-05 · Lab 4: массив/санах ойд хадгална. MongoDB-г Lab 5 дээр холбоно.
let courses = structuredClone(SEED_COURSES);
let topics = structuredClone(SEED_TOPICS);
let lectures = structuredClone(SEED_LECTURES);
let attempts = [];
let attemptCounter = 0;

export const COURSE_CATEGORIES = [...new Set(SEED_COURSES.map((c) => c.category))];
export const DEMO_TYPES = [...new Set(SEED_LECTURES.map((l) => l.demoType))];

export function resetStore() {
  courses = structuredClone(SEED_COURSES);
  topics = structuredClone(SEED_TOPICS);
  lectures = structuredClone(SEED_LECTURES);
  attempts = [];
  attemptCounter = 0;
}

export function searchCourses({ search = "", category = "" } = {}) {
  const q = search.trim().toLowerCase();
  return courses
    .filter((c) => !category || c.category === category)
    .filter((c) => !q || `${c.title} ${c.description}`.toLowerCase().includes(q))
    .map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      category: c.category,
      icon: c.icon,
      isFeatured: c.isFeatured,
      topicCount: topics.filter((t) => t.courseId === c.id).length,
      lectureCount: lectures.filter((l) => l.courseId === c.id).length,
    }));
}

export function findCourseById(id) {
  return courses.find((c) => c.id === id) || null;
}

export function listTopicsByCourse(courseId) {
  return topics
    .filter((t) => t.courseId === courseId)
    .sort((a, b) => a.order - b.order)
    .map((t) => ({
      ...t,
      lectures: lectures
        .filter((l) => l.topicId === t.id)
        .map((l) => ({ id: l.id, title: l.title, summary: l.summary })),
    }));
}

export function findLectureById(id) {
  return lectures.find((l) => l.id === id) || null;
}

export function updateLecture(id, patch) {
  const lecture = findLectureById(id);
  if (!lecture) return null;
  Object.assign(lecture, patch);
  return lecture;
}

export function deleteLecture(id) {
  const index = lectures.findIndex((l) => l.id === id);
  if (index === -1) return false;
  lectures.splice(index, 1);
  return true;
}

export function createKnowledgeCheckAttempt(lecture, answers) {
  const results = lecture.knowledgeCheck.map((q, i) => answers[i] === q.correctAnswer);
  attemptCounter += 1;
  const attempt = {
    id: `KC${String(attemptCounter).padStart(3, "0")}`,
    lectureId: lecture.id,
    score: results.filter(Boolean).length,
    total: results.length,
    results,
    createdAt: new Date().toISOString(),
  };
  attempts.push(attempt);
  return attempt;
}
