// TASK-02 (Lab 6): Асуултын маягтын клиент талын validation (backend/src/validators/question.js-тэй ижил дүрэм).
export const QUESTION_TYPES = ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'CODE_OUTPUT'];

export const EMPTY_QUESTION = {
  unitId: 'UN04',
  type: 'MULTIPLE_CHOICE',
  questionText: '',
  codeSnippet: '',
  options: ['', '', '', ''],
  correctAnswer: '',
  explanation: '',
  xpReward: 10,
};

const str = (v) => (typeof v === 'string' ? v.trim() : '');

export function validateQuestionForm(form) {
  const errors = {};
  const unitId = str(form.unitId).toUpperCase();
  if (!/^[A-Z0-9_-]{2,20}$/.test(unitId)) {
    errors.unitId = 'Нэгжийн код буруу байна (жишээ: UN04)';
  }

  const type = QUESTION_TYPES.includes(form.type) ? form.type : 'MULTIPLE_CHOICE';
  const questionText = str(form.questionText);
  if (!questionText) {
    errors.questionText = 'Асуултын текст хоосон байж болохгүй';
  } else if (questionText.length > 300) {
    errors.questionText = 'Асуулт 300 тэмдэгтээс хэтрэхгүй';
  }

  const options =
    type === 'TRUE_FALSE'
      ? ['Үнэн', 'Худал']
      : (Array.isArray(form.options) ? form.options : []).map(str);

  if (type !== 'TRUE_FALSE') {
    if (options.length < 2 || options.length > 6 || options.some((o) => !o)) {
      errors.options = '2–6 хоосон биш сонголт оруулна уу';
    } else if (new Set(options).size !== options.length) {
      errors.options = 'Сонголтууд давхардаж болохгүй';
    }
  }

  const correctAnswer = str(form.correctAnswer);
  if (!correctAnswer) {
    errors.correctAnswer = 'Зөв хариулт хоосон байж болохгүй';
  } else if (!errors.options && !options.includes(correctAnswer)) {
    errors.correctAnswer = 'Зөв хариулт нь сонголтуудын нэг байх ёстой';
  }

  const xpReward = Number(form.xpReward);
  if (!Number.isInteger(xpReward) || xpReward < 1 || xpReward > 100) {
    errors.xpReward = 'XP нь 1–100 хоорондын бүхэл тоо байна';
  }

  if (Object.keys(errors).length > 0) {
    return { errors, value: null };
  }

  const codeSnippet = type === 'CODE_OUTPUT' ? str(form.codeSnippet) || null : null;
  const explanation = str(form.explanation);

  return {
    errors: {},
    value: {
      unitId,
      type,
      questionText,
      codeSnippet,
      options,
      correctAnswer,
      explanation,
      xpReward,
    },
  };
}
