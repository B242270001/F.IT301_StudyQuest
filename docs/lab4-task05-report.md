# Лаб 4. NodeJS/ExpressJS REST API — TASK-05 тайлан

**Хичээл:** F.ITM301 — Веб систем ба технологи (MERN Stack)
**Оюутан:** О.Хүслэн · **Код:** B242270073 · **taskId:** TASK-05
**Төсөл:** StudyQuest (багийн нэг repository) · **Хэсэг:** Хичээлийн сан, сэдэв, лекц

---

## 1. Зорилго
Сонгосон системийн backend суурийг NodeJS/ExpressJS ашиглан үүсгэж, REST endpoint болон сервер талын validation хэрэгжүүлэх. Бодит өгөгдлийн сан (MongoDB) Lab 5, нэвтрэлт Lab 6 дээр холбогдоно.

## 2. Хамрах хүрээ
Багийн repository-д backend суурь (`app.js`, `server.js`, `GET /api/health`, User, auth) TASK-01-ийнх. Би өөрийн хариуцсан **Хичээлийн сан, Сэдэв, Лекц** модулийг тусдаа router, store, validator, тестээр нэмж, `app.js`-д зөвхөн router-оо холбосон.

| Entity | Үйлдэл | Endpoint |
|---|---|---|
| Course | Жагсаалт (хайлт, шүүлт) | `GET /api/courses/explore` |
| Topic | Хичээлийн сэдвүүд + лекцүүд | `GET /api/courses/:courseId/topics` |
| Lecture | Дэлгэрэнгүй | `GET /api/lectures/:id` |
| Lecture | Засах | `PUT /api/lectures/:id` |
| Lecture | Устгах | `DELETE /api/lectures/:id` |
| KnowledgeCheck | Оролдлого үүсгэх, оноо тооцох | `POST /api/lectures/:id/knowledge-check` |

(Lecture-ийн Create нь WORK_ALLOCATION-ээр TASK-04-ийнх тул давхцуулаагүй. "POST create" шаардлагыг мэдлэг шалгах оролдлого `201` үүсгэснээр хангасан.)

## 3. Бүтэц
```
backend/src/routes/explore.js        router
backend/src/store/explore.js         санах ойн store: searchCourses, listTopicsByCourse, find/update/deleteLecture, createKnowledgeCheckAttempt
backend/src/store/exploreSeed.js     seed (6 лекц, 6 сэдэв, хичээлүүд)
backend/src/validators/lecture.js    validateUpdateLecture, validateKnowledgeCheck
backend/tests/explore.test.js        19 Supertest тест
backend/src/app.js                   +2 мөр: import ба app.use("/api", exploreRouter)
team-spec.json                       lab: 4, TASK-05 — 13 endpoint
WORK_ALLOCATION.md                   Lab 4 хамрах хүрээ ба хүлээн авах шалгуур
```

## 4. API-ийн тодорхойлолт

### 4.1 `GET /api/courses/explore?search=&category=`
- `search` — нэр, тайлбараар хайна, том жижгийг ялгахгүй.
- `category` — `WEB`, `OS`, `DATABASE` (жижиг үсгээр ирсэн ч хүлээн авна).
- Тохирох хичээл байхгүй бол `200 []`. Мэдэгдэхгүй `category` → `422`.
- Элемент бүрт `topicCount`, `lectureCount` орно.

### 4.2 `GET /api/courses/:courseId/topics`
`order`-оор эрэмбэлсэн сэдвүүд, сэдэв бүрийн `lectures: [{ id, title, summary }]`. Байхгүй хичээл → `404 { message: "Хичээл олдсонгүй" }`.

### 4.3 `GET /api/lectures/:id`
Агуулга, кодын жишээ, мэдлэг шалгах асуулт бүхий бүтэн лекц. Байхгүй → `404 { message: "Лекц олдсонгүй" }`.

### 4.4 `PUT /api/lectures/:id`
Зөвхөн ирсэн талбарыг шинэчилнэ (`title`, `summary`, `content`, `codeSample`, `demoType`). Алдаа бүр `fields`-д нэг дор буцна.

### 4.5 `DELETE /api/lectures/:id`
Амжилттай бол `204` (бие хоосон), дараагийн `GET` нь `404`.

### 4.6 `POST /api/lectures/:id/knowledge-check`
Хүсэлт: `{ "answers": ["Серверт хүсэлт илгээгч програм"] }` — асуулт бүрт нэг хариулт.
Хариу `201`: `{ "id": "KC001", "lectureId": "L01", "score": 1, "total": 1, "results": [true], "createdAt": "…" }`

## 5. Validation дүрэм (`422`)

| Endpoint | Талбар | Дүрэм |
|---|---|---|
| `GET /courses/explore` | `category` | `WEB`, `OS`, `DATABASE`-ийн нэг |
| `PUT /lectures/:id` | бие | Объект, дор хаяж нэг засах талбартай |
| | `title` | 2–120 тэмдэгт (хоосон зай тооцохгүй) |
| | `summary` | 5–300 тэмдэгт |
| | `content` | Хоосон биш текст |
| | `codeSample` | Текст |
| | `demoType` | Seed-д байгаа төрлүүдийн нэг (`CLIENT_SERVER`, `HTTP`, `NONE`, `REACT_RENDER`, `STATE`) |
| `POST /lectures/:id/knowledge-check` | `answers` | Массив, урт нь асуултын тоотой тэнцүү, элемент бүр хоосон биш текст; лекцэд асуулт байхгүй бол `422` |

Статус кодын сонголт: байхгүй resource → `404`, буруу оролт → `422`, үүсгэсэн → `201`, устгасан → `204`.

## 6. Автомат тест (`backend/tests/explore.test.js`, Supertest)

| № | Шалгах зүйл | Хүлээгдэх статус |
|---|---|---|
| 1 | Бүх хичээл, `topicCount`/`lectureCount` | 200 |
| 2 | `search` том жижгийг ялгахгүй шүүнэ | 200 |
| 3 | Тохирох зүйлгүй хайлт хоосон жагсаалт | 200 `[]` |
| 4 | `category` шүүлт | 200 |
| 5 | Мэдэгдэхгүй `category` | 422 |
| 6 | Сэдвүүд эрэмбэтэй, лекцүүдтэй | 200 |
| 7 | Байхгүй `courseId` | 404 |
| 8 | Лекцийн бүтэн мэдээлэл | 200 |
| 9 | Байхгүй лекц | 404 |
| 10 | `PUT` зөвхөн ирсэн талбарыг шинэчилнэ | 200 |
| 11 | `PUT` хоосон `title` | 422 |
| 12 | `PUT` буруу `demoType`, хоосон бие | 422 |
| 13 | `PUT` бүх алдааг `fields`-д нэг дор | 422 |
| 14 | `PUT` байхгүй лекц | 404 |
| 15 | `DELETE` дараа нь `GET` 404 | 204 |
| 16 | `DELETE` байхгүй лекц | 404 |
| 17 | `knowledge-check` оноо тооцож үүсгэнэ | 201 |
| 18 | `answers` дутуу, илүү, хоосон | 422 |
| 19 | Асуултгүй лекц 422, байхгүй лекц 404 | 422 / 404 |

Тест бүр өмнө нь `resetStore()`-оор seed-д буцдаг тул бие биедээ нөлөөлөхгүй.

## 7. `team-spec.json` гэрээ (`lab: 4`, TASK-05)
13 endpoint, expected status-тай: `explore-list` 200, `explore-search` 200, `explore-invalid-category` 422, `course-topics` 200, `course-topics-missing` 404, `lecture-detail` 200, `lecture-detail-missing` 404, `lecture-update` 200, `lecture-update-invalid` 422, `knowledge-check-create` 201, `knowledge-check-invalid` 422, `lecture-delete` 204, `lecture-delete-missing` 404.
Эдгээрийг spec-ийн дарааллаар бодит app руу илгээж шалгахад бүгд хүлээсэн status-тай таарсан.

## 8. Ажиллуулсан үр дүн
```
$ cd backend && npm run test:ci
ℹ tests 31
ℹ pass 31        (TASK-05: 19, бусад гишүүдийн: 12)
ℹ fail 0
```
Нотолгоо хавсаргах: `npm run test:ci` дэлгэцийн зураг, browser дээр `/api/courses/explore` болон `/api/lectures/NOPE` (404) хариуны зураг.

## 9. Хязгаарлалт ба цаашдын ажил
- Хадгалалт нь санах ойд, сервер дахин асахад seed-д буцна → **Lab 5**: MongoDB.
- `PUT`/`DELETE` нь нэвтрэлтгүй, багшийн эрх шалгахгүй → **Lab 6**: `requireAuth` ба role шалгалт.
- `GET /api/lectures/:id`-ийн `knowledgeCheck.correctAnswer` нь одоогоор хариунд орж байна. Бодит нэвтрэлт орсны дараа сурагчид нууцлах хэрэгтэй.

## 10. Илгээлт

| Зүйл | Утга |
|---|---|
| Repository URL | https://github.com/B242270001/F.IT301_StudyQuest |
| taskId | TASK-05 |
| Салбар | `feature/task-05-lab4-express-api` |
| Commit hash | `<git log --oneline -1>` |
| Merge request | `<MR/PR холбоос>` |
| Ажиллах үр дүн | `npm run test:ci` → 31/31 |
