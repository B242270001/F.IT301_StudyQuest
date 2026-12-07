import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import request from 'supertest';
import { app, createApp } from '../src/app.js';
import { setupTestDB, reconnectTestDB } from './helpers/db.js';
import { seedUsers } from '../src/store/users.js';
import { seedPathData } from '../src/store/pathUnits.js';
import { seedExplore } from '../src/store/explore.js';
import { UserProgress } from '../src/models/UserProgress.js';
setupTestDB();
let teacher, student;
async function login(username, password) {
  const response = await request(app).post('/api/auth/login').send({ username, password });
  assert.equal(response.status, 200);
  return { Authorization: `Bearer ${response.body.token}` };
}
before(async () => {
  // Хичээлийн байгаа эсэхийг MongoDB-ийн Course-оос шалгадаг тул explore seed хэрэгтэй
  await seedUsers(); await seedExplore(); await seedPathData();
  teacher = await login('bagsh', 'teacher123'); student = await login('temuulen', 'student123');
});
const path = '/api/learning-paths';
const unitPath = '/api/units/path';
const data = { title: 'Lab 5 Redux', xp: 80, unitGroup: 2 };
test('Lab 4 learning-path CRUD now persists across new app and DB reconnect', async () => {
  const payload = { title: 'Lab 5 persistent', description: 'MongoDB example', stepsCount: 6, category: 'Web' };
  const created = await request(app).post(path).set(teacher).send(payload);
  assert.equal(created.status, 201); const id = created.body.id;
  await reconnectTestDB(); assert.equal(await seedPathData(), false);
  const fresh = createApp();
  const got = await request(fresh).get(`${path}/${id}`); assert.equal(got.status, 200); assert.equal(got.body.title, payload.title);
  const list = await request(fresh).get(path); assert.ok(list.body.some(p => p.id === id));
  assert.equal((await request(fresh).put(`${path}/${id}`).set(teacher).send({ ...payload, title: 'Updated' })).status, 200);
  assert.equal((await request(fresh).delete(`${path}/${id}`).set(teacher)).status, 204);
  assert.equal((await request(fresh).get(`${path}/${id}`)).status, 404);
  assert.equal((await request(fresh).post(path).set(teacher).send({ ...payload, stepsCount: -1 })).status, 422);
});
test('Unit CRUD persists, progress links to User + Unit, cascade delete', async () => {
  const created = await request(app).post(`${unitPath}/C01`).set(teacher).send(data);
  assert.equal(created.status, 201); const id = created.body.id;
  try {
    await UserProgress.create({ user: 'U05', unit: id, status: 'AVAILABLE', score: 0 });
    await reconnectTestDB(); assert.equal(await seedPathData(), false);
    const fresh = createApp();
    const list = await request(fresh).get(`${unitPath}/C01`).set(student);
    assert.equal(list.status, 200); assert.equal(list.body.find(u => u.id === id).status, 'AVAILABLE');
    const relation = await UserProgress.findOne({ unit: id }).populate('user').populate('unit');
    assert.equal(relation.user._id, 'U05'); assert.equal(relation.unit.title, data.title);
    const updated = await request(fresh).put(`${unitPath}/${id}`).set(teacher).send({ ...data, title: 'Updated Redux' });
    assert.equal(updated.status, 200); assert.equal(updated.body.title, 'Updated Redux');
    assert.equal((await request(fresh).delete(`${unitPath}/${id}`).set(teacher)).status, 204);
    assert.equal(await UserProgress.countDocuments({ unit: id }), 0);
    assert.equal((await request(fresh).delete(`${unitPath}/${id}`).set(teacher)).status, 404);
  } finally { await request(app).delete(`${unitPath}/${id}`).set(teacher); }
});
test('Unit validation and authentication', async () => {
  assert.equal((await request(app).get(`${unitPath}/C01`)).status, 401);
  assert.equal((await request(app).post(`${unitPath}/C01`).set(student).send(data)).status, 403);
  for (const invalid of [{ title: '' }, { xp: 9 }, { xp: 20.5 }, { unitGroup: 11 }]) {
    assert.equal((await request(app).post(`${unitPath}/C01`).set(teacher).send({ ...data, ...invalid })).status, 422);
  }
  assert.equal((await request(app).post(`${unitPath}/missing`).set(teacher).send(data)).status, 404);
  assert.equal((await request(app).put(`${unitPath}/missing`).set(teacher).send(data)).status, 404);
});
test('Quiz result is graded server-side, scoped, durable and replay-safe', async () => {
  const payload = { unitId: 'UN04', submittedAt: new Date().toISOString(), answers: [
    { questionId: 'Q01', answer: 'Block элемент' }, { questionId: 'Q02', answer: 'Худал' },
    { questionId: 'Q03', answer: 'object' }, { questionId: 'Q04', answer: 'Хэвтээ чиглэлд голлуулна (main axis)' },
  ] };
  const made = await request(app).post('/api/attempts/result').set(student).send({ ...payload, scorePercent: 0 });
  assert.equal(made.status, 200); assert.equal(made.body.scorePercent, 100); assert.equal(made.body.xpEarned, 40);
  assert.equal((await request(app).post('/api/attempts/result').set(student).send({ ...payload, answers: [] })).status, 422);
  await reconnectTestDB();
  const fresh = createApp();
  const latest = await request(fresh).get('/api/attempts/latest').set(student);
  assert.equal(latest.status, 200); assert.equal(latest.body.scorePercent, 100);
  const replay = await request(fresh).post('/api/attempts/result').set(student).send(payload);
  assert.equal(replay.body.submittedAt, latest.body.submittedAt); assert.equal(replay.body.scorePercent, latest.body.scorePercent);
  assert.equal((await request(fresh).get('/api/attempts/latest').set(teacher)).body, null);
});
