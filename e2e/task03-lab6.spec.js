import { test, expect } from '@playwright/test';
import { loginAs } from './task06-helpers.js';

test('TASK-03 Lab 6 @integration: real quiz submit -> result -> reload', async ({ page }) => {
  await loginAs(page, 'student');
  const auth = await page.evaluate(() => JSON.parse(sessionStorage.getItem('studyquest.currentUser')));
  const headers = { Authorization: `Bearer ${auth.token}` };
  const quiz = await page.request.get('/api/quiz/UN04', { headers });
  expect(quiz.status()).toBe(200);
  const questions = await quiz.json();
  expect(questions.length).toBeGreaterThan(0);
  const submitted = await page.request.post('/api/quiz/submit', {
    headers,
    data: { unitId: 'UN04', answers: questions.map(q => ({ questionId: q.id, answer: q.options[0] })) },
  });
  expect(submitted.status()).toBe(201);
  const saved = await submitted.json();
  const latest = await page.request.get('/api/attempts/latest', { headers });
  expect(latest.status()).toBe(200);
  expect((await latest.json()).id).toBe(saved.id);
  await page.goto('/quiz/result');
  await expect(page.getByTestId('result-success')).toBeVisible();
  await expect(page.getByTestId('result-score')).toHaveText(`${saved.scorePercent}%`);
  await page.reload();
  await expect(page.getByTestId('result-success')).toBeVisible();
});
