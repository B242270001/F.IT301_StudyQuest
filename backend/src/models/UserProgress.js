import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  user: { type: String, ref: 'User', required: true },
  unit: { type: String, ref: 'Unit', required: true },
  status: { type: String, enum: ['COMPLETED', 'CURRENT', 'AVAILABLE', 'LOCKED'], default: 'LOCKED' },
  score: { type: Number, min: 0, max: 100, default: 0 },
  lastAttempt: { type: mongoose.Schema.Types.Mixed, default: null },
  attemptedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });
schema.index({ user: 1, unit: 1 }, { unique: true });
schema.index({ user: 1, attemptedAt: -1 });
export const UserProgress = mongoose.models.UserProgress || mongoose.model('UserProgress', schema);
