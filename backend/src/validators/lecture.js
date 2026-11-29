import { DEMO_TYPES } from "../store/explore.js";

const EDITABLE_FIELDS = ["title", "summary", "content", "codeSample", "demoType"];

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// Бүх алдааг нэг дор цуглуулж { message, field, fields } хэлбэрээр буцаана.
// message/field нь эхний алдаа (бусад модультай ижил), fields нь талбар бүрийн алдаа.
function failWith(errors) {
  const [field, message] = Object.entries(errors)[0];
  return { error: { status: 422, message, field, fields: errors } };
}

// PUT /api/lectures/:id — зөвхөн ирсэн талбарыг шалгаж шинэчилнэ
export function validateUpdateLecture(body) {
  if (!isObject(body)) {
    return { error: { status: 422, message: "Хүсэлтийн бие буруу байна", fields: {} } };
  }

  const patch = {};
  for (const field of EDITABLE_FIELDS) {
    if (body[field] !== undefined) patch[field] = body[field];
  }
  if (Object.keys(patch).length === 0) {
    return {
      error: {
        status: 422,
        message: "Засах талбар оруулна уу (title, summary, content, codeSample, demoType)",
        fields: {},
      },
    };
  }

  const errors = {};
  if ("title" in patch) {
    const title = typeof patch.title === "string" ? patch.title.trim() : "";
    if (title.length < 2 || title.length > 120) errors.title = "Гарчиг 2–120 тэмдэгт байна";
    else patch.title = title;
  }
  if ("summary" in patch) {
    const summary = typeof patch.summary === "string" ? patch.summary.trim() : "";
    if (summary.length < 5 || summary.length > 300) errors.summary = "Товч тайлбар 5–300 тэмдэгт байна";
    else patch.summary = summary;
  }
  if ("content" in patch) {
    const content = typeof patch.content === "string" ? patch.content.trim() : "";
    if (!content) errors.content = "Агуулга хоосон байж болохгүй";
    else patch.content = content;
  }
  if ("codeSample" in patch && typeof patch.codeSample !== "string") {
    errors.codeSample = "Кодын жишээ текст байна";
  }
  if ("demoType" in patch && !DEMO_TYPES.includes(patch.demoType)) {
    errors.demoType = `demoType нь ${DEMO_TYPES.join(", ")}-ийн нэг байна`;
  }

  return Object.keys(errors).length ? failWith(errors) : { value: patch };
}

// POST /api/lectures/:id/knowledge-check — { answers: ["...", ...] }, асуулт бүрт нэг хариулт
export function validateKnowledgeCheck(body, lecture) {
  if (!isObject(body) || !Array.isArray(body.answers)) {
    return failWith({ answers: "answers массив оруулна уу" });
  }
  if (lecture.knowledgeCheck.length === 0) {
    return failWith({ answers: "Энэ лекцэд мэдлэг шалгах асуулт алга" });
  }
  if (body.answers.length !== lecture.knowledgeCheck.length) {
    return failWith({ answers: `${lecture.knowledgeCheck.length} асуултад хариулна уу` });
  }
  if (body.answers.some((a) => typeof a !== "string" || !a.trim())) {
    return failWith({ answers: "Хариулт бүр хоосон биш текст байна" });
  }
  return { value: body.answers };
}
