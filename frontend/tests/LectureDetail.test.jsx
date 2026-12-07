import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import LectureDetail from "../task-05-explore/LectureDetail";

// Navbar-ын тусдаа тест байгаа тул энд хөнгөн stub ашиглана
vi.mock("../components/Navbar", () => ({ default: () => null }));

const PROGRESS_KEY = "studyquest.topicProgress";
const student = { id: "S01", role: "STUDENT", name: "Тэмүүлэн" };
const teacher = { id: "T01", role: "TEACHER", name: "Багш Батбаяр" };

const COURSE = { id: "C01", title: "Веб систем ба технологи", description: "Вебийн үндэс.", category: "WEB", topicCount: 6, lectureCount: 6 };

const TOPICS = ["Client-Server архитектур", "HTTP Request ба Response", "HTML Бүтэц", "JavaScript Events", "React Components", "Props ба State"]
  .map((title, i) => ({
    id: `TP0${i + 1}`,
    courseId: "C01",
    title,
    order: i + 1,
    lectures: [{ id: `L0${i + 1}`, title, summary: "Хураангуй текст." }],
  }));

const baseLecture = () => ({
  id: "L05",
  courseId: "C01",
  topicId: "TP05",
  title: "React Components",
  summary: "React компонентийн тухай ойлголт.",
  content: "Компонент гэдэг нь UI-ийн дахин ашиглагдах хэсэг юм.",
  codeSample: "function App() {\n  return <h1>Сайн уу</h1>;\n}",
  demoType: "REACT_RENDER",
  knowledgeCheck: [
    {
      question: "Component гэж юу вэ?",
      options: ["UI-ийн дахин ашиглагдах хэсэг", "Өгөгдлийн сан", "CSS файл"],
      correctAnswer: "UI-ийн дахин ашиглагдах хэсэг",
    },
  ],
});

const reply = (status, body) => ({ ok: status < 400, status, statusText: "", json: async () => body });

let lecture;
let failLectures;
let lectureStatus; // Lab 6: GET /api/lectures/:id-д буцаах auth алдаа (401/403)

function serveApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, opts = {}) => {
      const u = new URL(url, "http://localhost");
      const method = opts.method || "GET";

      if (u.pathname === "/api/courses/explore") return reply(200, [COURSE]);
      if (/^\/api\/courses\/C01\/topics$/.test(u.pathname)) return reply(200, TOPICS);

      const lec = u.pathname.match(/^\/api\/lectures\/([^/]+)$/);
      if (lec) {
        if (failLectures) throw new Error("network");
        if (lectureStatus) return reply(lectureStatus, { message: "auth" });
        if (lec[1] !== lecture.id) return reply(404, { message: "Лекц олдсонгүй" });
        if (method === "PUT") {
          lecture = { ...lecture, ...JSON.parse(opts.body) };
          return reply(200, lecture);
        }
        if (method === "DELETE") return { ok: true, status: 204, statusText: "", json: async () => null };
        return reply(200, lecture);
      }
      return reply(404, { message: "Not found" });
    }),
  );
}

function memoryStorage(seed = {}) {
  const store = { ...seed };
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    clear: () => Object.keys(store).forEach((k) => delete store[k]),
  };
}

// Оюутан эхний 3 сэдвийг дуусгасан
const seedProgress = () =>
  JSON.stringify(["TP01", "TP02", "TP03"].map((topicId) => ({ userId: "S01", topicId, status: "DONE", knowledgeScore: 100 })));

const renderPage = (user = student, path = "/explore/lecture/L05") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/explore/lecture/:id" element={<LectureDetail user={user} />} />
      </Routes>
    </MemoryRouter>,
  );

const reducedMotion = (matches) =>
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches, addEventListener() {}, removeEventListener() {} })));

beforeEach(() => {
  lecture = baseLecture();
  failLectures = false;
  lectureStatus = null;
  vi.stubGlobal("localStorage", memoryStorage({ [PROGRESS_KEY]: seedProgress() }));
  reducedMotion(true);
  serveApi();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LectureDetail", () => {
  it("shows the lecture, its course topics with progress, and no teacher controls for a student", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "React Components" })).toBeTruthy();
    expect(screen.getByTestId("page-lecture")).toBeTruthy();
    expect(screen.getByText("3 / 6 сэдэв дууссан")).toBeTruthy();
    expect(screen.getByText("Веб систем ба технологи")).toBeTruthy();
    expect(screen.queryByTestId("lecture-edit-btn")).toBeNull();
    expect(screen.queryByTestId("lecture-delete-btn")).toBeNull();
  });

  it("shows state-not-found for an unknown lecture id", async () => {
    renderPage(student, "/explore/lecture/NOPE");

    expect(await screen.findByTestId("state-not-found")).toBeTruthy();
  });

  it("shows state-error when loading fails and recovers on retry", async () => {
    failLectures = true;
    renderPage();

    const error = await screen.findByTestId("state-error");
    failLectures = false;
    fireEvent.click(within(error).getByRole("button", { name: "Дахин оролдох" }));

    expect(await screen.findByRole("heading", { level: 1, name: "React Components" })).toBeTruthy();
  });

  it("marks the topic DONE only after the knowledge check is answered correctly", async () => {
    renderPage();
    await screen.findByTestId("kc-question-0");

    // хариулаагүй бол анхааруулна
    fireEvent.click(screen.getByTestId("kc-submit"));
    expect(screen.getByText("Бүх асуултад хариулна уу.")).toBeTruthy();

    // буруу хариулт → дуусаагүй хэвээр
    fireEvent.click(screen.getByRole("radio", { name: /Өгөгдлийн сан/ }));
    fireEvent.click(screen.getByTestId("kc-submit"));
    expect(await screen.findByText(/0 \/ 1 зөв/)).toBeTruthy();
    expect(screen.getByText("3 / 6 сэдэв дууссан")).toBeTruthy();

    // зөв хариулт → сэдэв дуусна
    fireEvent.click(screen.getByRole("radio", { name: /UI-ийн дахин ашиглагдах хэсэг/ }));
    fireEvent.click(screen.getByTestId("kc-submit"));
    expect(await screen.findByText("Бүх хариулт зөв! Сэдэв дууссан.")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("4 / 6 сэдэв дууссан")).toBeTruthy());
  });

  it("plays the render steps App → Header → Content, instantly when reduced motion is preferred", async () => {
    renderPage();
    const render = await screen.findByTestId("lecture-render");

    fireEvent.click(render);

    expect(render.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("App дуудагдана")).toBeTruthy();
    expect(screen.getByText("Хүүхэд хэсгүүд үүснэ")).toBeTruthy();
    expect(screen.getByText("Дэлгэц шинэчлэгдэнэ")).toBeTruthy();
    expect(document.querySelectorAll(".lec-step.is-pending")).toHaveLength(0);
  });

  it("lets a teacher edit the lecture with validation, without the student check", async () => {
    renderPage(teacher);

    fireEvent.click(await screen.findByTestId("lecture-edit-btn"));
    expect(screen.queryByTestId("kc-submit")).toBeNull();

    // client validation
    fireEvent.change(screen.getByTestId("lecture-title-input"), { target: { value: "" } });
    fireEvent.change(screen.getByTestId("lecture-summary-input"), { target: { value: "abc" } });
    fireEvent.click(screen.getByTestId("lecture-save"));
    expect(await screen.findByText("Лекцийн гарчиг оруулна уу")).toBeTruthy();
    expect(screen.getByText("Хураангуй 5–300 тэмдэгт байна")).toBeTruthy();

    // зөв утгаар хадгалахад PUT /api/lectures/L05 явна
    fireEvent.change(screen.getByTestId("lecture-title-input"), { target: { value: "Шинэ гарчиг" } });
    fireEvent.change(screen.getByTestId("lecture-summary-input"), { target: { value: "Шинэ хураангуй текст" } });
    fireEvent.click(screen.getByTestId("lecture-save"));

    expect(await screen.findByTestId("lecture-success")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Шинэ гарчиг" })).toBeTruthy();

    const put = fetch.mock.calls.find(([, opts]) => opts?.method === "PUT");
    expect(put[0]).toBe("/api/lectures/L05");
    expect(JSON.parse(put[1].body)).toMatchObject({ title: "Шинэ гарчиг", summary: "Шинэ хураангуй текст" });
  });

  it("shows the server error when saving fails", async () => {
    renderPage(teacher);
    fireEvent.click(await screen.findByTestId("lecture-edit-btn"));

    fetch.mockImplementationOnce(async () => reply(500, { message: "Серверийн алдаа" }));
    fireEvent.click(screen.getByTestId("lecture-save"));

    expect(await screen.findByTestId("lecture-error")).toBeTruthy();
  });

  it("asks for confirmation before a teacher deletes the lecture", async () => {
    renderPage(teacher);

    fireEvent.click(await screen.findByTestId("lecture-delete-btn"));
    fireEvent.click(within(screen.getByTestId("confirm-dialog")).getByTestId("confirm-cancel"));
    expect(screen.queryByTestId("confirm-dialog")).toBeNull();
    expect(fetch.mock.calls.some(([, opts]) => opts?.method === "DELETE")).toBe(false);
  });

  // ---- Lab 6: JWT ----

  it("sends the Bearer token from the session with every explore request", async () => {
    sessionStorage.setItem("studyquest.currentUser", JSON.stringify({ ...student, token: "jwt-abc" }));
    try {
      renderPage();
      await screen.findByRole("heading", { level: 1, name: "React Components" });
      const calls = fetch.mock.calls.filter(([url]) => String(url).startsWith("/api/lectures/"));
      expect(calls.length).toBeGreaterThan(0);
      for (const [, opts] of calls) expect(opts.headers.Authorization).toBe("Bearer jwt-abc");
    } finally {
      sessionStorage.removeItem("studyquest.currentUser");
    }
  });

  it("asks the user to log in again when the API answers 401 (expired or revoked token)", async () => {
    lectureStatus = 401;
    renderPage();

    const error = await screen.findByTestId("state-error");
    expect(within(error).getByTestId("state-unauthorized")).toBeTruthy();
    expect(within(error).getByRole("link", { name: "Нэвтрэх" }).getAttribute("href")).toBe("/login");
  });

  it("keeps the generic retry error for non-auth failures (500)", async () => {
    lectureStatus = 500;
    renderPage();

    const error = await screen.findByTestId("state-error");
    expect(within(error).queryByTestId("state-unauthorized")).toBeNull();
    expect(within(error).getByRole("button", { name: "Дахин оролдох" })).toBeTruthy();
  });
});
