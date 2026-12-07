# StudyQuest-ийг интернетэд байршуулах (үнэгүй)

| Хэсэг | Үйлчилгээ | Үнэ |
|---|---|---|
| Өгөгдлийн сан | **MongoDB Atlas** — M0 cluster | Үнэгүй (512 MB) |
| Node сервер (frontend + API) | **Render** — Free Web Service | Үнэгүй |

Backend нь frontend-ийн build (`dist/`)-ийг өөрөө үйлчилдэг тул **нэг л сервер** хангалттай.
Render-ийн тохиргоо `render.yaml`-д бичигдсэн (build, start, `/api/health` шалгалт, орчны хувьсагчид).

---

## 1. MongoDB Atlas — өгөгдлийн сан үүсгэх

1. https://www.mongodb.com/cloud/atlas/register дээр бүртгүүлнэ (Google account-аар болно).
2. **Create a cluster** → **M0 (Free)** сонгоно.
   - Provider: **AWS**, Region: **Singapore (ap-southeast-1)** — Render-ийн серверт ойр.
   - Cluster name: `studyquest` → **Create Deployment**.
3. **Database user** үүсгэх цонх гарна:
   - Username: `studyquest`
   - Password: **Autogenerate** дарж үүсгэсэн нууц үгийг **хадгалж аваарай** (дараа хэрэгтэй).
     Тусгай тэмдэгтгүй (зөвхөн үсэг, тоо) нууц үг хамгийн найдвартай.
4. Зүүн цэс → **Network Access** → **Add IP Address** → **Allow access from anywhere** (`0.0.0.0/0`) → **Confirm**.
   Render-ийн үнэгүй сервер тогтмол IP-гүй тул энэ шаардлагатай.
5. Зүүн цэс → **Database** → **Connect** → **Drivers** → connection string-ийг хуулна. Жишээ:
   ```
   mongodb+srv://studyquest:<db_password>@studyquest.ab1cd.mongodb.net/?retryWrites=true&w=majority&appName=studyquest
   ```
6. Үүнийг **засна**:
   - `<db_password>`-ийг 3-р алхмын нууц үгээр солино.
   - `.mongodb.net/` ба `?`-ийн хооронд DB-ийн нэр `studyquest`-ийг нэмнэ:
   ```
   mongodb+srv://studyquest:НУУЦ_ҮГ@studyquest.ab1cd.mongodb.net/studyquest?retryWrites=true&w=majority&appName=studyquest
   ```
   Энэ бол **`MONGODB_URI`**. ⚠️ Хэнд ч бүү харуул, git-д бүү оруул.

---

## 2. Render — серверийг байршуулах

1. https://render.com дээр **GitHub account-аараа** бүртгүүлнэ.
2. Dashboard → **New +** → **Blueprint**.
3. GitHub-ийн repo жагсаалтаас **`F.IT301_StudyQuest`**-ийг сонгоно
   (харагдахгүй бол **Configure account** дарж Render-т тухайн repo-д хандах эрх өгнө).
4. Branch: **`main`**. Render `render.yaml`-ийг уншиж `studyquest` web service-ийг харуулна.
5. **`MONGODB_URI`** талбарт 1-р хэсгийн connection string-ийг буулгана.
   (`JWT_SECRET`-ийг Render өөрөө санамсаргүй үүсгэнэ.)
6. **Apply** дарна. Build 3–5 минут үргэлжилнэ (**Logs** дээр харж болно).
   Амжилттай бол лог дээр:
   ```
   MongoDB хоосон байсан тул анхны хэрэглэгчдийг үүсгэлээ
   StudyQuest API listening on 10000
   ```
7. Хаяг: `https://studyquest-xxxx.onrender.com` (service-ийн дээд хэсэгт харагдана).

---

## 3. Шалгах

| Шалгалт | Хүлээгдэж буй үр дүн |
|---|---|
| `https://<хаяг>/api/health` | `{"status":"ok"}` |
| `https://<хаяг>/login` → `temuulen` / `student123` | Миний өрөө нээгдэнэ |
| `bagsh` / `teacher123` | Багшийн өрөө нээгдэнэ |
| `/register` дээр шинэ хэрэглэгч | Бүртгүүлээд шууд өрөөнд орно |

Atlas-ийн **Browse Collections** дээр `users`, `courses`, `notes` гэх мэт collection-ууд харагдана.

---

## 4. Анхаарах зүйлс

- **Унтах горим:** Render-ийн үнэгүй сервер 15 минут ашиглагдаагүй бол унтдаг.
  Дараагийн хандалт ~50 секунд ачаална. **Үзүүлэхээс 2–3 минутын өмнө** хаягаа нэг нээгээрэй.
- **Автомат шинэчлэл:** `main` branch руу шинэ commit merge хийх бүрд Render автоматаар дахин build хийнэ.
- **Seed өгөгдөл:** Хоосон DB дээр анх асахад тестийн хэрэглэгчид, хичээл, асуулт үүснэ.
  Дахин асахад өгөгдөл устахгүй.
- **Нууц мэдээлэл:** `MONGODB_URI`, `JWT_SECRET` зөвхөн Render-ийн **Environment** хэсэгт байна; repo-д байхгүй.

## 5. Алдаа гарвал

| Лог дээрх алдаа | Шалтгаан / шийдэл |
|---|---|
| `MONGODB_URI орчны хувьсагч тохируулаагүй` | Render → Environment → `MONGODB_URI` нэмнэ |
| `MongoServerSelectionError` / `timed out` | Atlas → Network Access-д `0.0.0.0/0` нэмээгүй |
| `bad auth : authentication failed` | URI доторх нууц үг буруу (эсвэл `<db_password>` солиогүй) |
| `vite: not found` (build) | Build command `npm ci --include=dev && npm run build` эсэхийг шалгана |
| Хуудас нээгдэхгүй, удаан | Сервер унтаж байсан — 1 минут хүлээгээд refresh |

## 6. Өөр сонголт: Docker (local)

Интернэтгүй үзүүлэх бол: `docker compose up --build -d` → http://localhost:4000 (`docker-compose.yml`).
