import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import request from 'supertest';
import { app } from '../src/app.js';
import { setupTestDB, reconnectTestDB } from './helpers/db.js';
import { seedUsers } from '../src/store/users.js';
import { seedPathData } from '../src/store/pathUnits.js';
import { seedQuestions } from '../src/store/quiz.js';
import { seedExplore } from '../src/store/explore.js';
import { QuizQuestion } from '../src/models/QuizQuestion.js';

setupTestDB();
let studentToken, teacherToken;
const bearer = token => ({ Authorization: `Bearer ${token}` });

before(async () => {
  await seedUsers();
  await seedExplore();
  await seedQuestions();
  await seedPathData();
  for (const [username, password, setToken] of [
    ['temuulen', 'student123', t => { studentToken = t; }],
    ['bagsh', 'teacher123', t => { teacherToken = t; }],
  ]) {
    const login = await request(app).post('/api/auth/login').send({ username, password });
    assert.equal(login.status, 200);
    setToken(login.body.token);
  }
});

test('TASK-03 Lab 6: anonymous=401, student write=403, teacher write=201', async () => {
  assert.equal((await request(app).get('/api/units/path/C01')).status, 401);
  assert.equal((await request(app).get('/api/attempts/latest')).status, 401);
  assert.equal((await request(app).get('/api/path/overview')).status, 401);
  const data = { title: 'Lab6 auth unit', xp: 60, unitGroup: 2 };
  assert.equal((await request(app).post('/api/units/path/C01').set(bearer(studentToken)).send(data)).status, 403);
  const created = await request(app).post('/api/units/path/C01').set(bearer(teacherToken)).send(data);
  assert.equal(created.status, 201);
  assert.equal((await request(app).delete(`/api/units/path/${created.body.id}`).set(bearer(teacherToken))).status, 204);
});

test('TASK-03 Lab 6: current MongoDB QuizAttempt is the result source, scoped and restart-safe', async () => {
  const questions = await QuizQuestion.find({ unitId: 'UN04' }).lean();
  assert.ok(questions.length > 0);
  const answers = questions.map(q => ({ questionId: q._id, answer: q.correctAnswer }));
  const submitted = await request(app).post('/api/quiz/submit').set(bearer(studentToken))
    .send({ unitId: 'UN04', answers });
  assert.equal(submitted.status, 201);
  assert.equal(submitted.body.scorePercent, 100);

  const latest = await request(app).get('/api/attempts/latest').set(bearer(studentToken));
  assert.equal(latest.status, 200);
  assert.equal(latest.body.unitId, 'UN04');
  assert.equal(latest.body.scorePercent, 100);
  assert.equal(latest.body.id, submitted.body.id);
  assert.deepEqual(latest.body.weakTopics, []);

  const teacherLatest = await request(app).get('/api/attempts/latest').set(bearer(teacherToken));
  assert.equal(teacherLatest.status, 200);
  assert.equal(teacherLatest.body, null);

  const path = await request(app).get('/api/units/path/C01').set(bearer(studentToken));
  assert.equal(path.status, 200);
  assert.equal(path.body.find(u => u.id === 'UN04')?.status, 'COMPLETED');

  const overview = await request(app).get('/api/path/overview').set(bearer(studentToken));
  assert.equal(overview.status, 200);
  assert.ok(Array.isArray(overview.body));
  assert.ok(overview.body.some(c => c.id === 'C01' && Number.isInteger(c.progress)));

  await reconnectTestDB();
  const afterRestart = await request(app).get('/api/attempts/latest').set(bearer(studentToken));
  assert.equal(afterRestart.status, 200);
  assert.equal(afterRestart.body.id, latest.body.id);
});
