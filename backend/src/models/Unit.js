import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  courseId: { type: String, required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  section: { type: String, default: '' },
  order: { type: Number, required: true, min: 1 },
  unitGroup: { type: Number, min: 1, max: 10, default: 1 },
  xp: { type: Number, min: 10, max: 500, default: 50 },
}, { timestamps: true, versionKey: false });
schema.index({ courseId: 1, order: 1 });
export const Unit = mongoose.models.Unit || mongoose.model('Unit', schema);
