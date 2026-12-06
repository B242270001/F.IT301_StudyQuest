import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { quizApi } from '../services/api';
import './PracticeCourses.css';

export default function PracticeCourses({ user }) {
  const [courses, setCourses] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setStatus('loading');
    setError('');
    try {
      const data = await quizApi.getPracticeCourses();
      setCourses(Array.isArray(data) ? data : data?.data || []);
      setStatus('ready');
    } catch (err) {
      setError(err.message || 'Хичээлийн жагсаалтыг ачаалж чадсангүй');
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
            <button
              type="button"
              className="practice-btn"
              data-testid="practice-retry-btn"
              onClick={load}
            >
              Дахин оролдох
            </button>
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
                <div className="practice-card-foot">
                  <span className="practice-units">
                    {course.totalUnits ? `${course.totalUnits} нэгж` : 'Бүлэг хичээл'}
                  </span>
                  <Link
                    className="practice-btn"
                    to={`/practice/${course.id}`}
                    data-testid="practice-continue"
                  >
                    Зам руу очих →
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
