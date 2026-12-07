import { expect, test } from "@playwright/test";
import { loginAs, loginThroughForm } from "./task06-helpers.js";

// TASK-02 (Lab 5–6): Асуулт ба дадлага — frontend → /api/admin/questions, /api/quiz/* → MongoDB end-to-end.
// Backend (`npm run start:grader`, MONGODB_URI тохируулсан) ажиллаж байх ёстой.

const isCall = (path, method) => (req) =>
  new URL(req.url()).pathname === path && req.method() === method;

test.describe("TASK-02: quiz questions integration @integration", () => {
  test("teacher creates a question, student answers it, attempt is saved", async ({ browser }) => {
    const unitId = `E2E${Date.now()}`;
    const questionText = `E2E асуулт ${unitId}`;

    // 1) Багш: POST /api/admin/questions → reload хийхэд GET-ээр хэвээр
    const teacherPage = await (await browser.newContext()).newPage();
    await loginAs(teacherPage, "teacher");
    await teacherPage.goto("/admin/questions");
    await expect(teacherPage.getByTestId("questions-loading")).toBeHidden();

    await teacherPage.getByTestId("question-unit-input").fill(unitId);
    await teacherPage.getByTestId("question-text-input").fill(questionText);
    for (const [i, v] of ["Сонголт А", "Сонголт Б", "Сонголт В", "Сонголт Г"].entries()) {
      await teacherPage.getByTestId(`question-option-input-${i}`).fill(v);
    }
    await teacherPage.getByTestId("question-correct-input").fill("Сонголт Б");

    const [created] = await Promise.all([
      teacherPage.waitForResponse(isResponse("/api/admin/questions", "POST")),
      teacherPage.getByTestId("question-save-btn").click(),
    ]);
    expect(created.status()).toBe(201);
    const { id } = await created.json();
    await expect(teacherPage.getByTestId("admin-success")).toBeVisible();
    await expect(teacherPage.getByText(questionText)).toBeVisible();

    const listResponse = teacherPage.waitForResponse(isResponse("/api/admin/questions", "GET"));
    await teacherPage.reload();
    expect((await listResponse).status()).toBe(200);
    await expect(teacherPage.getByTestId(`question-row-${id}`)).toBeVisible();

    // 2) Оюутан: GET /api/quiz/:unitId → check → submit → /quiz/result
    const studentPage = await (await browser.newContext()).newPage();
    await loginAs(studentPage, "student");
    const quizRequest = studentPage.waitForRequest(isCall(`/api/quiz/${unitId}`, "GET"));
    await studentPage.goto(`/quiz/${unitId}`);
    expect((await quizRequest).url()).toContain("/api/quiz/");
    await expect(studentPage.getByTestId("quiz-question-text")).toHaveText(questionText);

    await studentPage.getByTestId("quiz-option-1").click();
    const [check] = await Promise.all([
      studentPage.waitForResponse(isResponse("/api/quiz/check", "POST")),
      studentPage.getByTestId("quiz-check-btn").click(),
    ]);
    expect(check.status()).toBe(200);
    await expect(studentPage.getByTestId("quiz-feedback")).toHaveAttribute("data-correct", "true");

    const [submit] = await Promise.all([
      studentPage.waitForResponse(isResponse("/api/quiz/submit", "POST")),
      studentPage.getByTestId("quiz-next-btn").click(),
    ]);
    expect(submit.status()).toBe(201);
    expect((await submit.json()).scorePercent).toBe(100);
    await expect(studentPage).toHaveURL(/\/quiz\/result$/);

    // 3) Цэвэрлэгээ: багш асуултыг устгана (DELETE → GET нь 404)
    await teacherPage.getByTestId(`question-delete-${id}`).click();
    await expect(teacherPage.getByTestId(`question-row-${id}`)).toBeHidden();
    const gone = await studentPage.request.get(`/api/quiz/${unitId}`, {
      headers: { Authorization: `Bearer ${(await studentPage.evaluate(() => JSON.parse(sessionStorage.getItem("studyquest.currentUser")))).token}` },
    });
    expect(gone.status()).toBe(404);
  });

  test("unknown unit shows state-not-found from a real 404", async ({ page }) => {
    await loginAs(page, "student");
    const response = page.waitForResponse(isResponse("/api/quiz/NOPE", "GET"));
    await page.goto("/quiz/NOPE");
    expect((await response).status()).toBe(404);
    await expect(page.getByTestId("state-not-found")).toBeVisible();
  });
});

test.describe("TASK-02: quiz & admin questions auth @auth @integration", () => {
  test("anonymous gets 401 and student gets 403 on teacher-only /api/admin/questions", async ({ page }) => {
    const payload = {
      unitId: "UN07",
      questionText: "Эрхийн тест",
      options: ["А", "Б"],
      correctAnswer: "А",
      xpReward: 10,
    };
    expect((await page.request.get("/api/quiz/UN04")).status()).toBe(401);
    expect((await page.request.post("/api/quiz/check", { data: { questionId: "Q01", answer: "Block элемент" } })).status()).toBe(401);
    expect((await page.request.post("/api/quiz/submit", { data: { unitId: "UN04", answers: [{ questionId: "Q01", answer: "Block элемент" }] } })).status()).toBe(401);
    expect((await page.request.get("/api/admin/questions")).status()).toBe(401);
    expect((await page.request.post("/api/admin/questions", { data: payload })).status()).toBe(401);

    const { token } = await loginAs(page, "student");
    const headers = { Authorization: `Bearer ${token}` };
    expect((await page.request.get("/api/quiz/UN04", { headers })).status()).toBe(200);
    expect((await page.request.get("/api/admin/questions", { headers })).status()).toBe(403);
    expect((await page.request.post("/api/admin/questions", { data: payload, headers })).status()).toBe(403);
    expect((await page.request.put("/api/admin/questions/Q01", { data: { xpReward: 15 }, headers })).status()).toBe(403);
    expect((await page.request.delete("/api/admin/questions/Q01", { headers })).status()).toBe(403);
  });

  test("anonymous visitor is redirected to /login and student sees state-forbidden on /admin/questions", async ({ page }) => {
    await page.goto("/quiz/UN04");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/admin/questions");
    await expect(page.getByTestId("state-login-required")).toBeVisible();

    await loginThroughForm(page, "student");
    await page.goto("/admin/questions");
    await expect(page.getByTestId("state-forbidden")).toBeVisible();
  });

  test("teacher edits an existing question via PUT /api/admin/questions/:id and reloads", async ({ page }) => {
    const { token } = await loginAs(page, "teacher");
    const headers = { Authorization: `Bearer ${token}` };
    const created = await page.request.post("/api/admin/questions", {
      headers,
      data: {
        unitId: "UN07",
        questionText: `Засах тест ${Date.now()}`,
        options: ["А", "Б", "В", "Г"],
        correctAnswer: "А",
        xpReward: 10,
      },
    });
    expect(created.status()).toBe(201);
    const { id } = await created.json();
    const updatedText = `Шинэчилсэн тест ${Date.now()}`;

    try {
      await page.goto("/admin/questions");
      await expect(page.getByTestId(`question-row-${id}`)).toBeVisible();
      await page.getByTestId(`question-edit-${id}`).click();
      await page.getByTestId("question-text-input").fill(updatedText);

      const [updated] = await Promise.all([
        page.waitForResponse(isResponse(`/api/admin/questions/${id}`, "PUT")),
        page.getByTestId("question-save-btn").click(),
      ]);
      expect(updated.status()).toBe(200);
      await expect(page.getByTestId("admin-success")).toContainText(id);

      await page.reload();
      await expect(page.getByTestId(`question-row-${id}`)).toContainText(updatedText);
    } finally {
      await page.request.delete(`/api/admin/questions/${id}`, { headers });
    }
  });
});

test.describe("TASK-02: admin questions validation @validation", () => {
  test("invalid question form shows field errors and sends no POST", async ({ page }) => {
    const posts = [];
    page.on("request", (req) => isCall("/api/admin/questions", "POST")(req) && posts.push(req.url()));

    await loginThroughForm(page, "teacher");
    await page.goto("/admin/questions");
    await expect(page.getByTestId("questions-loading")).toBeHidden();

    await page.getByTestId("question-save-btn").click();
    await expect(page.getByTestId("question-error-questionText")).toBeVisible();
    await expect(page.getByTestId("question-error-options")).toBeVisible();
    await expect(page.getByTestId("question-error-correctAnswer")).toBeVisible();
    expect(posts).toEqual([]);
  });
});

function isResponse(pathname, method) {
  return (res) => new URL(res.url()).pathname === pathname && res.request().method() === method;
}
