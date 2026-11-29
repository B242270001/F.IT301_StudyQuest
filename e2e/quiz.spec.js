import { expect, test } from "@playwright/test";
import { loginAs } from "./task06-helpers.js";

// TASK-02 (Lab 5): Асуулт — frontend → /api/admin/questions, /api/quiz/* → MongoDB end-to-end.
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

function isResponse(pathname, method) {
  return (res) => new URL(res.url()).pathname === pathname && res.request().method() === method;
}
