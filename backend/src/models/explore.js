import mongoose from "mongoose";

const courseSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  category: { type: String, required: true, index: true },
  icon: String,
  isFeatured: { type: Boolean, default: false },
  createdBy: String,
  totalUnits: Number,
  totalTopics: Number,
  materials: { type: Array, default: [] }, // TASK-04: хичээлийн материал (нэр, төрөл, хэмжээ)
  createdAt: String,
});

const topicSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  courseId: { type: String, required: true, index: true, ref: "Course" },
  title: { type: String, required: true },
  order: { type: Number, required: true },
});

const lectureSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    courseId: { type: String, required: true, index: true, ref: "Course" },
    topicId: { type: String, required: true, index: true, ref: "Topic" },
    title: { type: String, required: true },
    summary: String,
    content: String,
    codeSample: String,
    demoType: String,
    knowledgeCheck: { type: Array, default: [] },
  },
  { strict: false },
);

const attemptSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  lectureId: { type: String, required: true, index: true, ref: "Lecture" },
  score: Number,
  total: Number,
  results: [Boolean],
  createdAt: { type: Date, default: Date.now },
});

export const Course = mongoose.model("Course", courseSchema);
export const Topic = mongoose.model("Topic", topicSchema);
export const Lecture = mongoose.model("Lecture", lectureSchema);
export const KnowledgeCheckAttempt = mongoose.model("KnowledgeCheckAttempt", attemptSchema);