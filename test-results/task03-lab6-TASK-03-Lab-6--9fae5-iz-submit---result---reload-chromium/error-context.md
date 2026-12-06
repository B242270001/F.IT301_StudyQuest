# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: task03-lab6.spec.js >> TASK-03 Lab 6 @integration: real quiz submit -> result -> reload
- Location: e2e\task03-lab6.spec.js:4:1

# Error details

```
Error: login as temuulen

expect(received).toBe(expected) // Object.is equality

Expected: 200
Received: 502
```

# Test source

```ts
  1  | import { expect } from "@playwright/test";
  2  | 
  3  | // TASK-06 (Lab 3): smoke / responsive / role E2E-ийн нийтлэг туслах функцүүд.
  4  | // Backend (`npm run start:grader`, MONGODB_URI) болон Vite dev server (/api proxy) ажиллаж байх ёстой.
  5  | 
  6  | export const USERS = {
  7  |   student: { username: "temuulen", password: "student123" },
  8  |   teacher: { username: "bagsh", password: "teacher123" },
  9  | };
  10 | 
  11 | // team-spec.json-ийн бүх route + хуудас бүрийн data-testid.
  12 | // as: нэвтрэх хэрэглэгч (null = нэвтрэхгүй), landsOn: redirect хийдэг route-ийн эцсийн зам.
  13 | export const ROUTES = [
  14 |   { path: "/login", as: null, testId: "page-login" },
  15 |   { path: "/register", as: null, testId: "page-register" },
  16 |   { path: "/dashboard", as: "student", testId: "page-dashboard" },
  17 |   { path: "/profile/avatar", as: "student", testId: "page-avatar-editor" },
  18 |   { path: "/practice", as: "student", testId: "page-practice" },
  19 |   { path: "/practice/C01", as: "student", testId: "page-learning-path" },
  20 |   { path: "/topics", as: "student", testId: "page-explore", landsOn: "/explore" },
  21 |   { path: "/quiz/UN01", as: "student", testId: "page-quiz" },
  22 |   { path: "/quiz/result", as: "student", testId: "page-quiz-result" },
  23 |   { path: "/explore", as: "student", testId: "page-explore" },
  24 |   { path: "/explore/lecture/L01", as: "student", testId: "page-lecture" },
  25 |   { path: "/leaderboard", as: "student", testId: "page-leaderboard" },
  26 |   { path: "/achievements", as: "student", testId: "page-achievements" },
  27 |   { path: "/achievements", as: "teacher", testId: "page-achievements" },
  28 |   { path: "/ui-states", as: null, testId: "page-ui-states" },
  29 |   { path: "/teacher", as: "teacher", testId: "page-teacher-room" },
  30 |   { path: "/teacher/courses/new", as: "teacher", testId: "page-teacher-course-form" },
  31 |   { path: "/admin/courses", as: "teacher", testId: "page-teacher-room" },
  32 |   { path: "/admin/questions", as: "teacher", testId: "page-admin-questions" },
  33 | ];
  34 | 
  35 | // Backend-ээс JWT аваад App ачаалахаас өмнө sessionStorage-д session-ийг хадгална
  36 | // (frontend/services/api.js-ийн startSession-тэй ижил хэлбэр). Login хуудсыг тест бүрт давтахгүй.
  37 | export async function loginAs(page, who) {
  38 |   const { username, password } = USERS[who];
  39 |   const login = await page.request.post("/api/auth/login", { data: { username, password } });
> 40 |   expect(login.status(), `login as ${username}`).toBe(200);
     |                                                  ^ Error: login as temuulen
  41 |   const { token } = await login.json();
  42 | 
  43 |   const profileRes = await page.request.get("/api/user/profile", {
  44 |     headers: { Authorization: `Bearer ${token}` },
  45 |   });
  46 |   const profile = profileRes.ok() ? await profileRes.json() : {};
  47 |   const session = { ...profile, username: profile.username || username, token };
  48 | 
  49 |   await page.addInitScript((s) => {
  50 |     sessionStorage.setItem("studyquest.currentUser", JSON.stringify(s));
  51 |   }, session);
  52 |   return session;
  53 | }
  54 | 
  55 | // Нэвтрэх хуудсаар (UI) нэвтрэх — team-spec-ийн role scenario-той ижил алхам.
  56 | export async function loginThroughForm(page, who) {
  57 |   const { username, password } = USERS[who];
  58 |   await page.goto("/login");
  59 |   await page.getByTestId("login-name-input").fill(username);
  60 |   await page.getByTestId("login-password-input").fill(password);
  61 |   await page.getByTestId("login-submit-btn").click();
  62 |   await expect(page).not.toHaveURL(/\/login$/);
  63 | }
  64 | 
  65 | // Тестийн нэр: "/achievements as teacher" — нэг route-ийг хоёр role-оор шалгаж болно.
  66 | export const routeName = (route) => (route.as ? `${route.path} as ${route.as}` : route.path);
  67 | 
  68 | // Хуудсыг нээж, өгөгдөл ачаалж дуустал хүлээнэ.
  69 | export async function openRoute(page, route) {
  70 |   if (route.as) await loginAs(page, route.as);
  71 |   await page.goto(route.path);
  72 |   await page.waitForLoadState("networkidle");
  73 |   await page.getByTestId(route.testId).first().waitFor();
  74 | }
  75 | 
```