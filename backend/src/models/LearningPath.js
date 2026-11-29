import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  _id: String,
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 1000 },
  stepsCount: { type: Number, required: true, min: 1, max: 1000, validate: Number.isInteger },
  category: { type: String, default: '', maxlength: 80 },
}, { versionKey: false });
export const LearningPath = mongoose.models.LearningPath || mongoose.model('LearningPath', schema);
