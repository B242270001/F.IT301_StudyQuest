import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { pathApi, quizApi } from '../services/api';
import './PracticeCourses.css';

export default function PracticeCourses({ user }) {
  const [courses, setCourses] = useState([]);
  // courseId → биелэлт % (TASK-03-ийн GET /api/path/overview, нэвтэрсэн хэрэглэгчийн ахиц)
  const [progress, setProgress] = useState({});
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [authError, setAuthError] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    setError('');
    setAuthError(false);
    try {
      // Хичээлийн жагсаалт заавал; ахиц ачаалагдахгүй бол 0%-иар харуулна (хуудас эвдрэхгүй)
      const [data, overview] = await Promise.all([
        quizApi.getPracticeCourses(),
        pathApi.getCourseOverview().catch(() => []),
      ]);
      setCourses(Array.isArray(data) ? data : data?.data || []);
      setProgress(Object.fromEntries((Array.isArray(overview) ? overview : []).map((o) => [o.id, o.progress])));
      setStatus('ready');
    } catch (err) {
      setAuthError(err.status === 401);
      setError(
        err.status === 401
          ? 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.'
          : err.message || 'Хичээлийн жагсаалтыг ачаалж чадсангүй',
      );
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- хуудас нээгдэхэд дадлагын хичээлүүдийг татна
    load();
  }, [load]);

  return (
    <div className="practice-page" data-testid="page-practice">
      <Navbar user={user} />
      <main className="practice-main">
        <header className="practice-head">
          <span className="practice-eyebrow">Дадлага</span>
          <h1>Дадлага хичээл сонгох</h1>
          <p className="practice-lead">
            Мэдлэгээ баталгаажуулж, интерактив тестийг шийдэж XP цуглуулаарай.
          </p>
        </header>

        {status === 'loading' ? (
          <div className="practice-state" role="status" data-testid="practice-loading">
            <p>Ачаалж байна...</p>
          </div>
        ) : status === 'error' ? (
          <div className="practice-state" role="alert" data-testid="practice-error">
            <p>{error}</p>
            {authError ? (
              <Link className="practice-btn" to="/login" data-testid="practice-login-link">
                Дахин нэвтрэх
              </Link>
            ) : (
              <button
                type="button"
                className="practice-btn"
                data-testid="practice-retry-btn"
                onClick={load}
              >
                Дахин оролдох
              </button>
            )}
          </div>
        ) : courses.length === 0 ? (
          <div className="practice-state" data-testid="practice-empty">
            <p>Дадлага хичээл одоогоор алга байна.</p>
            <Link className="practice-btn" to="/explore">
              Хичээлийн сан руу очих
            </Link>
          </div>
        ) : (
          <div className="practice-grid">
            {courses.map((course) => (
              <article
                key={course.id}
                className={`practice-card${course.isFeatured ? ' featured' : ''}`}
                data-testid="practice-course-card"
              >
                <div className="practice-card-top">
                  <span className="practice-tag">{course.category || 'PROGRAMMING'}</span>
                  {course.isFeatured && <span className="practice-badge">★ Онцлох</span>}
                </div>
                <h2>{course.title}</h2>
                <p className="practice-desc">{course.description}</p>
                {/* Биелэлт % */}
                <div className="practice-progress" data-testid={`practice-progress-${course.id}`}>
                  <div className="practice-progress-label">
                    <span>Биелэлт</span>
                    <strong>{progress[course.id] ?? 0}%</strong>
                  </div>
                  <div
                    className="practice-progress-track"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress[course.id] ?? 0}
                    aria-label={`${course.title} биелэлт`}
                  >
                    <div className="practice-progress-fill" style={{ width: `${progress[course.id] ?? 0}%` }} />
                  </div>
                </div>
                <div className="practice-card-foot">
                  <span className="practice-units">
                    {course.totalUnits ? `${course.totalUnits} нэгж` : 'Бүлэг хичээл'}
                  </span>
                  <Link
                    className="practice-btn"
                    to={`/practice/${course.id}`}
                    data-testid="practice-continue"
                  >
                    {(progress[course.id] ?? 0) > 0 ? 'Үргэлжлүүлэх →' : 'Эхлэх →'}
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
