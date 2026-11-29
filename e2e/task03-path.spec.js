import { test, expect } from '@playwright/test';
import { loginAs } from './task06-helpers.js';
test('TASK-03 @integration teacher creates, reloads, edits and deletes a MongoDB unit', async ({ page }) => {
  await loginAs(page, 'teacher');
  const title = `Lab5 unit ${Date.now()}`;
  let id;
  try {
    await page.goto('/practice/C01');
    await expect(page.getByTestId('path-success')).toBeVisible();
    await page.getByTestId('open-create-unit-btn').click();
    await page.getByTestId('unit-title-input').fill(title);
    await page.getByTestId('unit-xp-input').fill('80');
    const response = page.waitForResponse(r => r.url().endsWith('/api/units/path/C01') && r.request().method() === 'POST');
    await page.getByTestId('save-unit-btn').click();
    const created = await response; expect(created.status()).toBe(201); id = (await created.json()).id;
    await expect(page.getByTestId('path-success')).toBeVisible();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    const get = page.waitForResponse(r => r.url().endsWith('/api/units/path/C01') && r.request().method() === 'GET');
    await page.reload(); expect((await get).status()).toBe(200);
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await page.getByTestId(`edit-unit-${id}`).click();
    await page.getByTestId('unit-title-input').fill('Updated Lab5 unit');
    await page.getByTestId('save-unit-btn').click();
    await expect(page.getByText('Updated Lab5 unit', { exact: true })).toBeVisible();
    await page.getByTestId(`delete-unit-${id}`).click();
    await expect(page.getByText('Updated Lab5 unit', { exact: true })).toHaveCount(0);
  } finally {
    if (id) {
      const token = await page.evaluate(() => JSON.parse(sessionStorage.getItem('studyquest.currentUser')).token);
      await page.request.delete(`/api/units/path/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    }
  }
});
test('TASK-03 @integration result is loaded through the real API', async ({ page }) => {
  await loginAs(page, 'student');
  const response = page.waitForResponse(r => r.url().endsWith('/api/attempts/latest') && r.request().method() === 'GET');
  await page.goto('/quiz/result');
  expect((await response).status()).toBe(200);
  await expect(page.getByTestId('result-success')).toBeVisible();
});
test('TASK-03 @integration API failure is visible and retry works', async ({ page }) => {
  await loginAs(page, 'teacher');
  await page.route('**/api/units/path/C01', route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({message:'Test error'}) }));
  await page.goto('/practice/C01');
  await expect(page.getByTestId('path-error')).toBeVisible();
  await page.unroute('**/api/units/path/C01');
  await page.getByTestId('path-retry-btn').click();
  await expect(page.getByTestId('path-success')).toBeVisible();
});
