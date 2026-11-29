// TASK-02 (Lab 5): Асуулт үүсгэх/засах оролтын validation → 422 { message, field }
import { QUESTION_TYPES } from "../models/QuizQuestion.js";

const fail = (message, field) => ({ error: { status: 422, message, field } });
const str = (v) => (typeof v === "string" ? v.trim() : "");

export function validateQuestion(body = {}, { partial = false } = {}) {
  const value = {};
  const has = (k) => body[k] !== undefined;

  if (!partial || has("unitId")) {
    const unitId = str(body.unitId).toUpperCase();
    if (!/^[A-Z0-9_-]{2,20}$/.test(unitId)) {
      return fail("Нэгжийн код буруу байна (жишээ: UN04)", "unitId");
    }
    value.unitId = unitId;
  }
  if (!partial || has("questionText")) {
    const text = str(body.questionText);
    if (!text) return fail("Асуултын текст хоосон байж болохгүй", "questionText");
    if (text.length > 300) return fail("Асуулт 300 тэмдэгтээс хэтрэхгүй", "questionText");
    value.questionText = text;
  }
  if (has("type")) {
    if (!QUESTION_TYPES.includes(body.type)) {
      return fail(`type нь ${QUESTION_TYPES.join(", ")}-ийн нэг байна`, "type");
    }
    value.type = body.type;
  }
  if (!partial || has("options")) {
    const options = Array.isArray(body.options) ? body.options.map(str) : [];
    if (options.length < 2 || options.length > 6 || options.some((o) => !o)) {
      return fail("2–6 хоосон биш сонголт оруулна уу", "options");
    }
    if (new Set(options).size !== options.length) {
      return fail("Сонголтууд давхардаж болохгүй", "options");
    }
    value.options = options;
  }
  if (!partial || has("correctAnswer")) {
    const correct = str(body.correctAnswer);
    if (!correct) return fail("Зөв хариулт хоосон байж болохгүй", "correctAnswer");
    value.correctAnswer = correct;
  }
  if (has("xpReward")) {
    const xp = Number(body.xpReward);
    if (!Number.isInteger(xp) || xp < 1 || xp > 100) {
      return fail("XP нь 1–100 хоорондын бүхэл тоо байна", "xpReward");
    }
    value.xpReward = xp;
  }
  if (has("explanation")) value.explanation = str(body.explanation);
  if (has("codeSnippet")) value.codeSnippet = str(body.codeSnippet) || null;
  return { value };
}

// Зөв хариулт нь (шинэчилсэн) сонголтуудын нэг байх ёстой.
export function checkAnswerInOptions(options, correctAnswer) {
  return options.includes(correctAnswer)
    ? null
    : { status: 422, message: "Зөв хариулт нь сонголтуудын нэг байх ёстой", field: "correctAnswer" };
}
