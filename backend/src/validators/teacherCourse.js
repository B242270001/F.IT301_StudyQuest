// TASK-04: Хичээл болон лекцийн оролтын шалгалт — docs/03-data-model.md §2, §5
export const COURSE_CATEGORIES = ["WEB", "OS", "DATABASE", "PROGRAMMING"];
export const COURSE_ICONS = ["web", "os", "db", "code", "mobile", "ai"];
export const DEMO_TYPES = ["NONE", "REACT_RENDER", "HTML_PREVIEW", "CODE_RUN", "CLIENT_SERVER", "HTTP", "STATE"];

const str = (v) => (typeof v === "string" ? v.trim() : "");
const fail = (message, field) => ({ error: { status: 422, message, field } });

export function validateCourse(body = {}) {
  const title = str(body.title);
  const description = str(body.description);
  const category = str(body.category).toUpperCase();
  const icon = str(body.icon) || "code";

  if (!title) return fail("Хичээлийн нэр оруулна уу", "title");
  if (title.length < 3 || title.length > 80) return fail("Хичээлийн нэр 3–80 тэмдэгт байна", "title");
  if (!COURSE_CATEGORIES.includes(category)) return fail("Ангилал сонгоно уу", "category");
  if (!description) return fail("Тайлбар оруулна уу", "description");
  if (description.length < 10 || description.length > 500) {
    return fail("Тайлбар 10–500 тэмдэгт байна", "description");
  }
  if (!COURSE_ICONS.includes(icon)) return fail("Дүрс буруу байна", "icon");

  const value = { title, description, category, icon };
  // Засварт materials ирээгүй бол хуучин материалыг хэвээр үлдээнэ
  if (body.materials !== undefined) {
    const mat = validateMaterials(body.materials);
    if (mat.error) return mat;
    value.materials = mat.value;
  }
  return { value };
}

const MATERIAL_TYPES = ["pdf", "pptx", "docx", "png", "jpg", "jpeg"];
export const MAX_MATERIAL_BYTES = 10 * 1024 * 1024;

// Lab 6: өргөтгөл бүрийн зөвшөөрөгдөх MIME төрөл — нэрийг солиод .exe илгээхээс сэргийлнэ
const MATERIAL_MIME = {
  pdf: ["application/pdf"],
  pptx: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  png: ["image/png"],
  jpg: ["image/jpeg"],
};
const MATERIAL_URL = /^\/api\/uploads\/material\/[a-f0-9]{24}$/;

// POST /api/uploads/material — файлын нэр, MIME, агуулга
export function validateUpload({ fileName, mimeType, data }) {
  let name;
  try {
    name = decodeURIComponent(str(fileName));
  } catch {
    name = "";
  }
  name = name.split(/[\\/]/).pop().trim();
  if (!name || name.length > 120) return fail("Файлын нэр (X-File-Name) буруу байна", "file");
  const rawExt = name.split(".").pop()?.toLowerCase();
  const type = rawExt === "jpeg" ? "jpg" : rawExt;
  const mime = str(mimeType).split(";")[0].toLowerCase();
  if (!MATERIAL_MIME[type] || !MATERIAL_MIME[type].includes(mime)) {
    return fail("Материал зөвхөн pdf, pptx, docx, png, jpg байна", "file");
  }
  if (!Buffer.isBuffer(data) || data.length === 0) return fail("Файл хоосон байна", "file");
  return { value: { name, type, mimeType: mime, sizeBytes: data.length, data } };
}

// Материалын мета өгөгдөл (файлыг өөрийг нь биш — нэр, төрөл, хэмжээ)
export function validateMaterials(list) {
  const materials = [];
  for (const m of Array.isArray(list) ? list : []) {
    const name = str(m?.name);
    const ext = name.split(".").pop()?.toLowerCase();
    const sizeBytes = Number(m?.sizeBytes ?? m?.size ?? 0);
    if (!name || !MATERIAL_TYPES.includes(ext)) {
      return fail("Материал зөвхөн pdf, pptx, docx, png, jpg байна", "materials");
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > MAX_MATERIAL_BYTES) {
      return fail("Материал 10 MB-аас хэтрэхгүй", "materials");
    }
    const material = { name, type: ext === "jpeg" ? "jpg" : ext, sizeBytes };
    // Upload хийсэн файлын холбоос (POST /api/uploads/material-ийн хариу)
    if (m?.url !== undefined) {
      if (typeof m.url !== "string" || !MATERIAL_URL.test(m.url)) {
        return fail("Материалын холбоос буруу байна", "materials");
      }
      material.id = m.url.split("/").pop();
      material.url = m.url;
    }
    materials.push(material);
  }
  return { value: materials };
}

export function validateLecture(body = {}) {
  const courseId = str(body.courseId);
  const topicId = str(body.topicId);
  const topicTitle = str(body.topicTitle);
  const title = str(body.title);
  const summary = str(body.summary);
  const content = str(body.content);
  const codeSample = typeof body.codeSample === "string" ? body.codeSample : "";
  const demoType = str(body.demoType) || "NONE";

  if (!courseId) return fail("Хичээл сонгоно уу", "courseId");
  if (!topicId && !topicTitle) return fail("Сэдвийн нэр оруулна уу", "topicTitle");
  if (topicTitle && (topicTitle.length < 2 || topicTitle.length > 80)) {
    return fail("Сэдвийн нэр 2–80 тэмдэгт байна", "topicTitle");
  }
  if (!title) return fail("Лекцийн гарчиг оруулна уу", "title");
  if (title.length < 3 || title.length > 100) return fail("Лекцийн гарчиг 3–100 тэмдэгт байна", "title");
  if (summary.length > 300) return fail("Хураангуй 300 тэмдэгтээс хэтрэхгүй", "summary");
  if (!content) return fail("Лекцийн агуулга оруулна уу", "content");
  if (!DEMO_TYPES.includes(demoType)) return fail("Demo төрөл буруу байна", "demoType");

  const mat = validateMaterials(body.materials);
  if (mat.error) return mat;
  const materials = mat.value;

  const rawKc = Array.isArray(body.knowledgeCheck) ? body.knowledgeCheck : [];
  if (rawKc.length > 3) return fail("Knowledge check хамгийн ихдээ 3 асуулт", "knowledgeCheck");
  const knowledgeCheck = [];
  for (const q of rawKc) {
    const question = str(q?.question);
    const options = (Array.isArray(q?.options) ? q.options : []).map(str).filter(Boolean);
    const correctAnswer = str(q?.correctAnswer) || options[0] || "";
    if (!question || options.length < 2 || !options.includes(correctAnswer)) {
      return fail("Асуулт бүр текст, 2+ хариулт, зөв хариулттай байна", "knowledgeCheck");
    }
    knowledgeCheck.push({ question, options, correctAnswer });
  }

  return {
    value: { courseId, topicId, topicTitle, title, summary, content, codeSample, demoType, materials, knowledgeCheck },
  };
}
