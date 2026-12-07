/**
 * Central API & Mock Service — StudyQuest
 * ========================================
 * TASK-01 Auth: Express `/api/auth/login`, `/api/user/profile` (Lab 4).
 * Бусад модуль Lab 5 хүртэл public/mock/*.json ашиглана.
 */

const SESSION_KEY = "studyquest.currentUser";

// JWT авсны дараа бүтэн профайлыг (XP, дүр гэх мэт) татаж session-д хадгална.
async function startSession(data, username) {
  const profileRes = await fetch("/api/user/profile", {
    headers: { Authorization: `Bearer ${data.token}` },
  });
  const profile = profileRes.ok ? await profileRes.json() : { ...data.user, username };
  const session = {
    ...profile,
    username: profile.username || username,
    token: data.token,
  };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

// 1. Auth & User Service (TASK-01)
export const authApi = {
  async login(username, password) {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (res.status === 401 || res.status === 422) return null;
    if (!res.ok) throw new Error("login failed");

    const data = await res.json();
    return startSession(data, username);
  },

  // Lab 6: POST /api/auth/register → 201 + JWT. Алдаа гарвал ApiError (status, field)-ийг шиднэ.
  async register({ username, displayName, password, gender }) {
    let res;
    try {
      res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, displayName, password, gender }),
      });
    } catch {
      throw new ApiError("Сервертэй холбогдож чадсангүй", 0);
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new ApiError(data?.message || "Бүртгүүлж чадсангүй", res.status, data?.field);
    }
    return startSession(data, username);
  },

  logout() {
    const token = this.getCurrentUser()?.token;
    sessionStorage.removeItem(SESSION_KEY);
    if (token) {
      // Backend дээрх session-ийг (MongoDB) устгана; сүлжээний алдааг үл тооно.
      fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
  },

  getCurrentUser() {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  },

  // Профайл өөрчлөгдвөл (жишээ нь дүр) session-ийг шинэчилнэ.
  updateSession(patch) {
    const current = this.getCurrentUser();
    if (!current) return null;
    const next = { ...current, ...patch };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    return next;
  },
};

// 1b. Dashboard тэмдэглэл (TASK-01, Lab 5) — MongoDB дээрх /api/notes
export class ApiError extends Error {
  constructor(message, status, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

async function authFetch(path, { method = "GET", body } = {}) {
  const token = authApi.getCurrentUser()?.token;
  const headers = { Authorization: `Bearer ${token || ""}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Сервертэй холбогдож чадсангүй", 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.message || "Серверийн алдаа гарлаа", res.status, data?.field);
  }
  return data;
}

export const notesApi = {
  list: () => authFetch("/api/notes"),
  create: (content) => authFetch("/api/notes", { method: "POST", body: { content } }),
  update: (id, content) => authFetch(`/api/notes/${id}`, { method: "PUT", body: { content } }),
  remove: (id) => authFetch(`/api/notes/${id}`, { method: "DELETE" }),
};

// 1c. Хэрэглэгчийн дүр (TASK-01) — MongoDB дээрх User.avatarConfig
export const avatarApi = {
  get: () => authFetch("/api/user/avatar"),
  save: (avatarConfig) => authFetch("/api/user/avatar", { method: "PUT", body: avatarConfig }),
};

// 2. Practice & Quiz Service (TASK-02, Lab 5) — MongoDB дээрх /api/quiz, /api/admin/questions
const LAST_ATTEMPT_KEY = 'studyquest.lastAttempt';

export const quizApi = {
  // GET /api/courses/practice — MongoDB-ийн дадлагын хичээлийн жагсаалт
  getPracticeCourses: () => authFetch('/api/courses/practice'),

  // GET /api/quiz/:unitId — зөв хариултгүй асуултууд. Нэгж байхгүй бол ApiError(status 404).
  getQuestions: (unitId) => authFetch(`/api/quiz/${encodeURIComponent(unitId)}`),

  // POST /api/quiz/check — нэг асуултын inline feedback { correct, correctAnswer, explanation }
  check: (questionId, answer) =>
    authFetch('/api/quiz/check', { method: 'POST', body: { questionId, answer } }),

  // POST /api/quiz/submit — оролдлогыг MongoDB-д хадгална; үр дүнг /quiz/result хуудас уншина.
  async submit(unitId, answers) {
    const attempt = await authFetch('/api/quiz/submit', { method: 'POST', body: { unitId, answers } });
    const userId = attempt.userId || attempt.user || authApi.getCurrentUser()?.id;
    const normalizedAnswers = Array.isArray(attempt.answers)
      ? attempt.answers.map((a) => ({ ...a, questionId: a.questionId || a.question }))
      : answers;
    sessionStorage.setItem(
      LAST_ATTEMPT_KEY,
      JSON.stringify({ ...attempt, userId, answers: normalizedAnswers }),
    );
    return attempt;
  },

  // Багш: асуултын CRUD (TEACHER эрх шаардана)
  listQuestions: (unitId = '') =>
    authFetch(`/api/admin/questions${unitId ? `?unitId=${encodeURIComponent(unitId)}` : ''}`),
  addQuestion: (question) => authFetch('/api/admin/questions', { method: 'POST', body: question }),
  updateQuestion: (id, changes) =>
    authFetch(`/api/admin/questions/${id}`, { method: 'PUT', body: changes }),
  removeQuestion: (id) => authFetch(`/api/admin/questions/${id}`, { method: 'DELETE' }),
};

// 3. Learning Path & Progress Service (TASK-03)
export const pathApi = {
  getCourseOverview: () => authFetch('/api/path/overview'),
  async getUnits(courseId = 'C01') {
    return authFetch(`/api/units/path/${encodeURIComponent(courseId)}`);
  },
  async getLearningPath(_userId, courseId = 'C01') {
    return this.getUnits(courseId);
  },
  createUnit: (courseId, body) => authFetch(`/api/units/path/${encodeURIComponent(courseId)}`, { method: 'POST', body }),
  updateUnit: (id, body) => authFetch(`/api/units/path/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  deleteUnit: (id) => authFetch(`/api/units/path/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  // Result comes from the authenticated user's QuizAttempt in MongoDB.
  getLatestAttempt: (_userId) => authFetch('/api/attempts/latest'),
};

// 4. Course & Teacher Management Service (TASK-04)
// Багшийн өрөө — MongoDB дээрх /api/teacher/* (зөвхөн TEACHER; алдааг ApiError-оор шиднэ)
export const courseApi = {
  // { stats, xpByCourse, courses, students }
  getOverview: () => authFetch('/api/teacher/overview'),
  createCourse: (course) => authFetch('/api/teacher/courses', { method: 'POST', body: course }),
  updateCourse: (id, course) =>
    authFetch(`/api/teacher/courses/${encodeURIComponent(id)}`, { method: 'PUT', body: course }),
  deleteCourse: (id) => authFetch(`/api/teacher/courses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createLecture: (lecture) => authFetch('/api/teacher/lectures', { method: 'POST', body: lecture }),
  // Lab 6: POST /api/uploads/material — файлыг raw body-оор, нэрийг X-File-Name-ээр илгээнэ.
  // 201 → { material: { id, name, type, sizeBytes, url } }; 413 хэт том, 422 буруу төрөл.
  async uploadMaterial(file) {
    const token = authApi.getCurrentUser()?.token;
    let res;
    try {
      res = await fetch('/api/uploads/material', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token || ''}`,
          'Content-Type': file.type || 'application/octet-stream',
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
      });
    } catch {
      throw new ApiError('Сервертэй холбогдож чадсангүй', 0);
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new ApiError(data?.message || 'Файл upload хийж чадсангүй', res.status, data?.field || 'file');
    }
    return data;
  },
};

// 5. Explore & Lectures Service (TASK-05)
// Лекц болон сэдвийн ахицыг анх /mock-оос татаж localStorage-д хадгална,
// ингэснээр багшийн засвар/устгал, оюутны дуусгасан сэдэв хуудас солиход хадгалагдана.
// 5. Explore & Lectures Service (TASK-05, Lab 5)
// Хичээл, сэдэв, лекц — MongoDB дээрх /api/courses/explore, /api/courses/:id/topics, /api/lectures/:id.
// Сэдвийн явц (topic progress) backend-д хараахан байхгүй тул түр localStorage/mock хэвээр.
const TOPIC_PROGRESS_KEY = 'studyquest.topicProgress';

async function loadStored(key, url, field) {
  const saved = localStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.statusText);
  const list = (await res.json())[field] || [];
  localStorage.setItem(key, JSON.stringify(list));
  return list;
}

// Алдаа гарвал ApiError(message, status, field) шиднэ; 422 үед err.fields-д талбар бүрийн алдаа байна.
async function exploreRequest(path, { method = 'GET', body } = {}) {
  const token = authApi.getCurrentUser()?.token;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Сервертэй холбогдож чадсангүй', 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new ApiError(data?.message || 'Серверийн алдаа гарлаа', res.status, data?.field);
    err.fields = data?.fields;
    throw err;
  }
  return data;
}

const enc = encodeURIComponent;

// /api/courses/:id/topics-ийн хариунаас (сэдэв бүрт lectures[] орсон) лекцийн жагсаалт гаргана
const lecturesOf = (topics) =>
  topics.flatMap((t) => (t.lectures || []).map((l) => ({ ...l, courseId: t.courseId, topicId: t.id })));

export const exploreApi = {
  lecturesOf,

  // GET /api/courses/explore?search=&category=
  async searchCourses({ search = '', category = '' } = {}) {
    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (category) qs.set('category', category);
    const query = qs.toString();
    return exploreRequest(`/api/courses/explore${query ? `?${query}` : ''}`);
  },

  async getCourseById(id) {
    const courses = await this.searchCourses();
    return courses.find((c) => c.id === id) || null;
  },

  // GET /api/courses/:courseId/topics (courseId өгөөгүй бол бүх хичээлийнх)
  async getTopics(courseId) {
    const ids = courseId ? [courseId] : (await this.searchCourses()).map((c) => c.id);
    const lists = await Promise.all(ids.map((id) => exploreRequest(`/api/courses/${enc(id)}/topics`)));
    return lists.flat();
  },

  async getLectures() {
    return lecturesOf(await this.getTopics());
  },

  async getByCourse(courseId) {
    return lecturesOf(await this.getTopics(courseId));
  },

  // GET /api/lectures/:id — олдохгүй бол null
  async getLectureById(id) {
    try {
      return await exploreRequest(`/api/lectures/${enc(id)}`);
    } catch (err) {
      if (err.status === 404) return null;
      throw err;
    }
  },

  // PUT /api/lectures/:id
  updateLecture: (id, changes) => exploreRequest(`/api/lectures/${enc(id)}`, { method: 'PUT', body: changes }),

  // DELETE /api/lectures/:id
  async deleteLecture(id) {
    await exploreRequest(`/api/lectures/${enc(id)}`, { method: 'DELETE' });
    return true;
  },

  async getTopicProgress(studentId) {
    const progress = await loadStored(TOPIC_PROGRESS_KEY, '/mock/topic-progress.json', 'topicProgress');
    return progress.filter((p) => p.userId === studentId);
  },

  async completeTopic(studentId, topicId, score) {
    const progress = await loadStored(TOPIC_PROGRESS_KEY, '/mock/topic-progress.json', 'topicProgress');
    const entry = { userId: studentId, topicId, status: 'DONE', knowledgeScore: score };
    const idx = progress.findIndex((p) => p.userId === studentId && p.topicId === topicId);
    if (idx === -1) progress.push(entry);
    else progress[idx] = entry;
    localStorage.setItem(TOPIC_PROGRESS_KEY, JSON.stringify(progress));
    return entry;
  },
};
// 6. Leaderboard Service (TASK-06)
// Чансаа — MongoDB-ийн users-ээс (GET /api/leaderboard), хэрэглэгч бүрийн дүртэй
async function fetchLeaderboard(period) {
  const res = await fetch(`/api/leaderboard?period=${period}`);
  if (!res.ok) throw new Error(res.statusText || "leaderboard failed");
  return res.json();
}

export const leaderboardApi = {
  getWeekly: () => fetchLeaderboard("weekly"),
  getAllTime: () => fetchLeaderboard("allTime"),
};

// 6b. Achievement Service (TASK-06, Lab 5) — MongoDB дээрх /api/achievements.
// Алдаа гарвал ApiError(message, status, field) шиднэ: field нь маягтын аль талбарт харуулахыг заана.
async function achievementRequest(path, { method = "GET", body } = {}) {
  const token = authApi.getCurrentUser()?.token;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Сервертэй холбогдож чадсангүй", 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.message || "Серверийн алдаа гарлаа", res.status, data?.field);
  }
  return data;
}

const achievementPath = (id = "") => `/api/achievements${id ? `/${encodeURIComponent(id)}` : ""}`;

export const achievementsApi = {
  list: () => achievementRequest(achievementPath()),
  create: (data) => achievementRequest(achievementPath(), { method: "POST", body: data }),
  update: (id, data) => achievementRequest(achievementPath(id), { method: "PUT", body: data }),
  remove: (id) => achievementRequest(achievementPath(id), { method: "DELETE" }),
  award: (id, userId) =>
    achievementRequest(`${achievementPath(id)}/award`, { method: "POST", body: { userId } }),
  listForUser: (userId) =>
    achievementRequest(`/api/achievements/user/${encodeURIComponent(userId)}`),
  // Lab 6: нэвтэрсэн хэрэглэгчийн өөрийн хүрээ (JWT шаардана)
  mine: () => achievementRequest("/api/me/achievements"),
  claim: () => achievementRequest("/api/me/achievements/claim", { method: "POST" }),
};
