import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { pathApi, quizApi } from '../services/api';
import './PracticeCourses.css';

// Хичээлийн дүрс: course.icon (TASK-04 форм) эсвэл ангиллаар
const ICONS = { web: '🌐', os: '🖥️', db: '🗄️', code: '💻', mobile: '📱', ai: '🤖' };
const CATEGORY_ICON = { WEB: '🌐', OS: '🖥️', DATABASE: '🗄️', PROGRAMMING: '💻' };
const courseIcon = (c) => ICONS[c.icon] || CATEGORY_ICON[c.category] || '📘';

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
          <div className="practice-head-text">
            <span className="practice-eyebrow">Дадлага</span>
            <h1>Дадлага хичээл сонгох</h1>
            <p className="practice-lead">
              Мэдлэгээ баталгаажуулж, интерактив тестийг шийдэж XP цуглуулаарай.
            </p>
          </div>
          {status === 'ready' && courses.length > 0 && (
            <dl className="practice-stats" aria-label="Миний ахиц">
              <div className="brand-enter" style={{ '--i': 0 }}>
                <dt>Хичээл</dt>
                <dd>{courses.length}</dd>
              </div>
              <div className="brand-enter" style={{ '--i': 1 }}>
                <dt>Дундаж биелэлт</dt>
                <dd>
                  {Math.round(courses.reduce((sum, c) => sum + (progress[c.id] ?? 0), 0) / courses.length)}%
                </dd>
              </div>
              <div className="brand-enter practice-stat-xp" style={{ '--i': 2 }}>
                <dt>Нийт XP</dt>
                <dd>⚡ {(user?.totalXp ?? 0).toLocaleString('en-US')}</dd>
              </div>
            </dl>
          )}
        </header>

        {status === 'loading' ? (
          <div className="practice-grid" role="status" data-testid="practice-loading">
            <span className="practice-sr">Ачаалж байна...</span>
            {[0, 1, 2].map((i) => (
              <div key={i} className="practice-card practice-skeleton" aria-hidden="true" />
            ))}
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
            {courses.map((course, index) => (
              <article
                key={course.id}
                className={`practice-card brand-enter${course.isFeatured ? ' featured' : ''}${
                  (progress[course.id] ?? 0) >= 100 ? ' done' : ''
                }`}
                style={{ '--i': index }}
                data-testid="practice-course-card"
              >
                <div className="practice-card-top">
                  <span className="practice-icon" aria-hidden="true">
                    {courseIcon(course)}
                  </span>
                  <span className="practice-tag">{course.category || 'PROGRAMMING'}</span>
                  {(progress[course.id] ?? 0) >= 100 ? (
                    <span className="practice-badge done">✓ Дууссан</span>
                  ) : (
                    course.isFeatured && <span className="practice-badge">★ Онцлох</span>
                  )}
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
