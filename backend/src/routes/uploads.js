// TASK-04 (Lab 6): Материал upload — зөвхөн TEACHER (нэвтрээгүй 401, STUDENT 403),
// төрөл (422) болон хэмжээ (413) шалгалттай. Файлыг raw body-оор, нэрийг X-File-Name header-ээр авна.
import express, { Router } from "express";
import mongoose from "mongoose";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { Material } from "../models/Material.js";
import { MAX_MATERIAL_BYTES, validateUpload } from "../validators/teacherCourse.js";

export const uploadsRouter = Router();

const readRaw = express.raw({ type: () => true, limit: MAX_MATERIAL_BYTES });

// Body-г зөвхөн эрх шалгасны дараа уншина: нэвтрээгүй хүсэлт файлыг серверт ачаалуулахгүй.
uploadsRouter.post(
  "/uploads/material",
  requireAuth,
  requireRole("TEACHER"),
  readRaw,
  asyncHandler(async (req, res) => {
    const { error, value } = validateUpload({
      fileName: req.get("x-file-name"),
      mimeType: req.get("content-type"),
      data: req.body,
    });
    if (error) return res.status(error.status).json({ message: error.message, field: error.field });

    const material = await Material.create({ ...value, uploadedBy: req.user._id });
    res.status(201).json({
      material: {
        id: material.id,
        name: material.name,
        type: material.type,
        sizeBytes: material.sizeBytes,
        url: `/api/uploads/material/${material.id}`,
      },
    });
  }),
);

// Нэвтэрсэн хэрэглэгч (оюутан ч) лекцийн материалыг татаж үзнэ.
uploadsRouter.get(
  "/uploads/material/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const material = mongoose.isValidObjectId(req.params.id)
      ? await Material.findById(req.params.id)
      : null;
    if (!material) return res.status(404).json({ message: "Материал олдсонгүй" });
    res.set("Content-Type", material.mimeType);
    res.set("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(material.name)}`);
    res.status(200).send(material.data);
  }),
);

// 10 MB-аас их файл → 413
uploadsRouter.use("/uploads", (err, _req, res, next) => {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({ message: "Файл 10 MB-аас хэтрэхгүй", field: "file" });
  }
  return next(err);
});
