// TASK-04 (Lab 6): Багшийн upload хийсэн материал (pdf, pptx, docx, png, jpg) — MongoDB-д файлын агуулгатай нь.
import mongoose from "mongoose";

const materialSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  type: { type: String, required: true, enum: ["pdf", "pptx", "docx", "png", "jpg"] },
  mimeType: { type: String, required: true },
  sizeBytes: { type: Number, required: true, min: 1 },
  data: { type: Buffer, required: true },
  uploadedBy: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

export const Material = mongoose.models.Material || mongoose.model("Material", materialSchema);
