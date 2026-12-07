// TASK-02 (Lab 5): /quiz/:unitId ба /admin/questions — бодит API (fetch mock)-ийн loading/success/error төлөвүүд.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AdminQuestions from "../task-02-quiz/AdminQuestions";
import PracticeCourses from "../task-02-quiz/PracticeCourses";
import QuizQuestion from "../task-02-quiz/QuizQuestion";

const student = { id: "U05", role: "STUDENT", displayName: "Б. Тэмүүлэн", token: "tok" };
const teacher = { id: "U10", role: "TEACHER", displayName: "Багш Дорж", token: "tok" };

const QUESTIONS = [
  { id: "Q01", unitId: "UN04", type: "MULTIPLE_CHOICE", questionText: "div ямар элемент вэ?", options: ["Inline", "Block"], xpReward: 10 },
  { id: "Q02", unitId: "UN04", type: "TRUE_FALSE", questionText: "Class selector # эхэлнэ.", options: ["Үнэн", "Худал"], xpReward: 10 },
];

const json = (status, body) => ({ ok: status < 400, status, json: async () => body });

function serve(routes) {
  const fetch = vi.fn(async (url, { method = "GET" } = {}) => {
    const handler = routes[`${method} ${url}`];
    if (!handler) throw new Error(`unexpected ${method} ${url}`);
    return handler();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function renderQuiz(unitId = "UN04") {
  return render(
    <MemoryRouter initialEntries={[`/quiz/${unitId}`]}>
      <Routes>
        <Route path="/quiz/result" element={<div data-testid="page-quiz-result" />} />
        <Route path="/quiz/:unitId" element={<QuizQuestion user={student} />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  sessionStorage.setItem("studyquest.currentUser", JSON.stringify(student));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("TASK-02: QuizQuestion on /api/quiz", () => {
  it("shows loading, then the question loaded from GET /api/quiz/UN04 with a bearer token", async () => {
    const fetch = serve({ "GET /api/quiz/UN04": () => json(200, QUESTIONS) });
    renderQuiz();
    expect(screen.getByTestId("quiz-loading")).toBeInTheDocument();
    expect(await screen.findByText("div ямар элемент вэ?")).toBeInTheDocument();
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
  });

  it("checks the answer through POST /api/quiz/check and shows green/red feedback", async () => {
    serve({
      "GET /api/quiz/UN04": () => json(200, QUESTIONS),
      "POST /api/quiz/check": () => json(200, { correct: false, correctAnswer: "Block", explanation: "block-level" }),
    });
    renderQuiz();
    fireEvent.click(await screen.findByTestId("quiz-option-0"));
    fireEvent.click(screen.getByTestId("quiz-check-btn"));
    const feedback = await screen.findByTestId("quiz-feedback");
    expect(feedback.dataset.correct).toBe("false");
    expect(feedback).toHaveTextContent("Зөв хариулт: Block");
    expect(feedback).toHaveTextContent("block-level");
  });

  it("submits the attempt via POST /api/quiz/submit after the last question and opens /quiz/result", async () => {
    const attempt = {
      id: "a1",
      user: "U05",
      unitId: "UN04",
      answers: [
        { question: "Q01", answer: "Block", isCorrect: true },
        { question: "Q02", answer: "Худал", isCorrect: true },
      ],
      correctCount: 2,
      totalCount: 2,
      scorePercent: 100,
      xpEarned: 20,
    };
    const fetch = serve({
      "GET /api/quiz/UN04": () => json(200, QUESTIONS),
      "POST /api/quiz/check": () => json(200, { correct: true, correctAnswer: "x", explanation: "" }),
      "POST /api/quiz/submit": () => json(201, attempt),
    });
    renderQuiz();
    for (let i = 0; i < 2; i += 1) {
      fireEvent.click(await screen.findByTestId("quiz-option-1"));
      fireEvent.click(screen.getByTestId("quiz-check-btn"));
      fireEvent.click(await screen.findByTestId("quiz-next-btn"));
    }
    expect(await screen.findByTestId("page-quiz-result")).toBeInTheDocument();
    const submit = fetch.mock.calls.find(([url]) => url === "/api/quiz/submit");
    expect(JSON.parse(submit[1].body)).toEqual({
      unitId: "UN04",
      answers: [{ questionId: "Q01", answer: "Block" }, { questionId: "Q02", answer: "Худал" }],
    });
    const savedAttempt = JSON.parse(sessionStorage.getItem("studyquest.lastAttempt"));
    expect(savedAttempt.xpEarned).toBe(20);
    expect(savedAttempt.userId).toBe("U05");
    expect(savedAttempt.answers.map((a) => a.questionId)).toEqual(["Q01", "Q02"]);
  });

  it("shows state-not-found when the unit does not exist (404)", async () => {
    serve({ "GET /api/quiz/NOPE": () => json(404, { message: "Энэ нэгжид асуулт олдсонгүй" }) });
    renderQuiz("NOPE");
    expect(await screen.findByTestId("state-not-found")).toBeInTheDocument();
  });

  it("shows an error state with retry when the server fails", async () => {
    let fail = true;
    serve({
      "GET /api/quiz/UN04": () => (fail ? json(500, { message: "Серверийн алдаа гарлаа" }) : json(200, QUESTIONS)),
    });
    renderQuiz();
    expect(await screen.findByTestId("quiz-error")).toHaveTextContent("Серверийн алдаа гарлаа");
    fail = false;
    fireEvent.click(screen.getByTestId("quiz-retry-btn"));
    expect(await screen.findByText("div ямар элемент вэ?")).toBeInTheDocument();
  });
});

describe("TASK-02: AdminQuestions on /api/admin/questions", () => {
  const saved = { id: "Q09", unitId: "UN07", questionText: "Шинэ асуулт" };

  function fill() {
    fireEvent.change(screen.getByTestId("question-unit-input"), { target: { value: "UN07" } });
    fireEvent.change(screen.getByTestId("question-text-input"), { target: { value: "Шинэ асуулт" } });
    ["a", "b", "c", "d"].forEach((v, i) =>
      fireEvent.change(screen.getByTestId(`question-option-input-${i}`), { target: { value: v } }),
    );
    fireEvent.change(screen.getByTestId("question-correct-input"), { target: { value: "a" } });
  }

  it("creates a question with POST, shows success and reloads the list", async () => {
    let list = [];
    const fetch = serve({
      "GET /api/admin/questions": () => json(200, list),
      "POST /api/admin/questions": () => {
        list = [saved];
        return json(201, saved);
      },
    });
    render(<MemoryRouter><AdminQuestions user={teacher} /></MemoryRouter>);
    expect(await screen.findByTestId("questions-empty")).toBeInTheDocument();

    fill();
    fireEvent.click(screen.getByTestId("question-save-btn"));
    expect(await screen.findByTestId("admin-success")).toHaveTextContent("Q09");
    expect(await screen.findByTestId("question-row-Q09")).toBeInTheDocument();
    const post = fetch.mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(post[1].body)).toMatchObject({ unitId: "UN07", correctAnswer: "a", options: ["a", "b", "c", "d"] });
  });

  it("blocks invalid form on the client and sends no POST", async () => {
    const fetch = serve({ "GET /api/admin/questions": () => json(200, []) });
    render(<MemoryRouter><AdminQuestions user={teacher} /></MemoryRouter>);
    await screen.findByTestId("questions-empty");

    fireEvent.change(screen.getByTestId("question-xp-input"), { target: { value: "0" } });
    fireEvent.click(screen.getByTestId("question-save-btn"));

    expect(await screen.findByTestId("question-error-questionText")).toBeInTheDocument();
    expect(screen.getByTestId("question-error-options")).toBeInTheDocument();
    expect(screen.getByTestId("question-error-correctAnswer")).toBeInTheDocument();
    expect(screen.getByTestId("question-error-xpReward")).toBeInTheDocument();
    expect(fetch.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(0);
  });

  it("edits a question with PUT and deletes one with DELETE", async () => {
    let list = [{
      id: "Q09",
      unitId: "UN07",
      type: "MULTIPLE_CHOICE",
      questionText: "Анхны асуулт",
      options: ["a", "b", "c", "d"],
      correctAnswer: "a",
      xpReward: 10,
    }];
    const fetch = serve({
      "GET /api/admin/questions": () => json(200, list),
      "PUT /api/admin/questions/Q09": () => {
        list = [{ ...list[0], questionText: "Зассан асуулт" }];
        return json(200, list[0]);
      },
      "DELETE /api/admin/questions/Q09": () => {
        list = [];
        return { ok: true, status: 204, json: async () => null };
      },
    });
    render(<MemoryRouter><AdminQuestions user={teacher} /></MemoryRouter>);
    await screen.findByTestId("question-row-Q09");

    fireEvent.click(screen.getByTestId("question-edit-Q09"));
    fireEvent.change(screen.getByTestId("question-text-input"), { target: { value: "Зассан асуулт" } });
    fireEvent.click(screen.getByTestId("question-save-btn"));
    expect(await screen.findByTestId("admin-success")).toHaveTextContent("Q09 шинэчлэгдлээ");
    const put = fetch.mock.calls.find(([, init]) => init?.method === "PUT");
    expect(JSON.parse(put[1].body).questionText).toBe("Зассан асуулт");

    fireEvent.click(screen.getByTestId("question-delete-Q09"));
    expect(await screen.findByTestId("questions-empty")).toBeInTheDocument();
  });

  it("shows login link on 401 and server message on 403", async () => {
    serve({ "GET /api/admin/questions": () => json(401, { message: "Нэвтрээгүй байна" }) });
    const { unmount } = render(<MemoryRouter><AdminQuestions user={teacher} /></MemoryRouter>);
    expect(await screen.findByTestId("admin-login-link")).toBeInTheDocument();
    unmount();

    serve({
      "GET /api/admin/questions": () => json(200, []),
      "POST /api/admin/questions": () => json(403, { message: "Энэ үйлдлийг хийх эрх танд байхгүй" }),
    });
    render(<MemoryRouter><AdminQuestions user={teacher} /></MemoryRouter>);
    await screen.findByTestId("questions-empty");
    fill();
    fireEvent.click(screen.getByTestId("question-save-btn"));
    expect(await screen.findByTestId("admin-error")).toHaveTextContent("Энэ үйлдлийг хийх эрх танд байхгүй");
  });

  it("shows the server's 422 message on the offending field", async () => {
    serve({
      "GET /api/admin/questions": () => json(200, []),
      "POST /api/admin/questions": () =>
        json(422, { message: "Зөв хариулт нь сонголтуудын нэг байх ёстой", field: "correctAnswer" }),
    });
    render(<MemoryRouter><AdminQuestions user={teacher} /></MemoryRouter>);
    await screen.findByTestId("questions-empty");
    fill();
    fireEvent.click(screen.getByTestId("question-save-btn"));
    const error = await screen.findByTestId("admin-error");
    expect(error).toHaveTextContent("Зөв хариулт нь сонголтуудын нэг");
    await waitFor(() => expect(screen.queryByTestId("admin-success")).not.toBeInTheDocument());
  });

  it("shows an error state when the list cannot be loaded", async () => {
    serve({ "GET /api/admin/questions": () => json(500, { message: "Серверийн алдаа гарлаа" }) });
    render(<MemoryRouter><AdminQuestions user={teacher} /></MemoryRouter>);
    expect(await screen.findByTestId("questions-error")).toHaveTextContent("Серверийн алдаа гарлаа");
  });
});

describe("TASK-02: PracticeCourses on /api/courses/practice", () => {
  const COURSES = [
    { id: "C01", title: "Веб систем ба технологи", description: "Веб суурь", category: "WEB", isFeatured: true, totalUnits: 6 },
    { id: "C02", title: "Үйлдлийн систем", description: "OS суурь", category: "OS", isFeatured: false, totalUnits: 2 },
  ];

  it("loads courses from GET /api/courses/practice without calling /mock/courses.json", async () => {
    const fetch = serve({ "GET /api/courses/practice": () => json(200, COURSES) });
    render(<MemoryRouter><PracticeCourses user={student} /></MemoryRouter>);
    expect(screen.getByTestId("practice-loading")).toBeInTheDocument();
    expect(await screen.findByText("Веб систем ба технологи")).toBeInTheDocument();
    expect(screen.getAllByTestId("practice-course-card")).toHaveLength(2);
    // Зөвхөн /api руу (хичээл + TASK-03-ийн биелэлт %), mock файл хэзээ ч дуудахгүй
    expect(fetch.mock.calls.some(([url]) => url === "/api/courses/practice")).toBe(true);
    expect(fetch.mock.calls.every(([url]) => url.startsWith("/api/"))).toBe(true);
  });

  it("shows an error state and retries when GET /api/courses/practice fails", async () => {
    let fail = true;
    serve({
      "GET /api/courses/practice": () => (fail ? json(500, { message: "Серверийн алдаа гарлаа" }) : json(200, COURSES)),
    });
    render(<MemoryRouter><PracticeCourses user={student} /></MemoryRouter>);
    expect(await screen.findByTestId("practice-error")).toHaveTextContent("Серверийн алдаа гарлаа");
    fail = false;
    fireEvent.click(screen.getByTestId("practice-retry-btn"));
    expect(await screen.findByText("Веб систем ба технологи")).toBeInTheDocument();
  });

  it("shows an empty state when no practice courses exist", async () => {
    serve({ "GET /api/courses/practice": () => json(200, []) });
    render(<MemoryRouter><PracticeCourses user={student} /></MemoryRouter>);
    expect(await screen.findByTestId("practice-empty")).toBeInTheDocument();
  });

  it("shows a login link when quiz or practice API rejects with 401", async () => {
    serve({ "GET /api/quiz/UN04": () => json(401, { message: "Нэвтрээгүй байна" }) });
    const { unmount } = renderQuiz();
    expect(await screen.findByTestId("quiz-login-link")).toBeInTheDocument();
    unmount();

    serve({ "GET /api/courses/practice": () => json(401, { message: "Нэвтрээгүй байна" }) });
    render(<MemoryRouter><PracticeCourses user={student} /></MemoryRouter>);
    expect(await screen.findByTestId("practice-login-link")).toBeInTheDocument();
  });
});
