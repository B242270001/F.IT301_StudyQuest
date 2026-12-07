import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Avatar from '../components/avatar/Avatar';
import { quizApi } from '../services/api';
import './QuizQuestion.css';

const TYPE_LABEL = {
  MULTIPLE_CHOICE: 'Олон сонголттой',
  TRUE_FALSE: 'Үнэн эсвэл худал',
  CODE_OUTPUT: 'Кодын гаралт',
};

// Дүрийн хэлэх үг — хариултаас хамаарна
function avatarLine(feedback, isFirst) {
  if (!feedback) return isFirst ? 'Бэлэн үү? Чи чадна! 💪' : 'Анхааралтай уншаарай 🤔';
  return feedback.correct ? 'Гайхалтай! Зөв байна 🎉' : 'Зүгээр дээ, тайлбарыг уншаад үргэлжлүүлье 💡';
}

// TASK-02 (Lab 5–6): асуултыг GET /api/quiz/:unitId-ээс, хариултыг POST /api/quiz/check-ээр шалгаж,
// дуусгахад POST /api/quiz/submit-аар оролдлогыг MongoDB-д хадгална (JWT шаардана).
export default function QuizQuestion({ user }) {
  const { unitId = 'UN04' } = useParams();
  const navigate = useNavigate();

  const [questions, setQuestions] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | not-found | unauthorized | error
  const [loadError, setLoadError] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState(null); // { correct, correctAnswer, explanation }
  const [answers, setAnswers] = useState([]);
  const [results, setResults] = useState([]); // асуулт бүрийн зөв/буруу — progress-ийн цэгүүдэд
  const [busy, setBusy] = useState(false); // check эсвэл submit явж байна
  const [actionError, setActionError] = useState('');
  const [actionAuthError, setActionAuthError] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    setCurrentIndex(0);
    setSelected(null);
    setFeedback(null);
    setAnswers([]);
    setResults([]);
    setActionError('');
    setActionAuthError(false);
    try {
      setQuestions(await quizApi.getQuestions(unitId));
      setStatus('ready');
    } catch (err) {
      if (err.status === 404) {
        setStatus('not-found');
      } else if (err.status === 401) {
        setLoadError('Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.');
        setStatus('unauthorized');
      } else {
        setLoadError(err.message);
        setStatus('error');
      }
    }
  }, [unitId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- unitId солигдоход асуултыг дахин татна
    load();
  }, [load]);

  const currentQ = questions[currentIndex];
  const isLast = currentIndex === questions.length - 1;
  const checked = feedback !== null;

  const handleCheck = async () => {
    if (selected === null || busy || checked) return;
    setBusy(true);
    setActionError('');
    setActionAuthError(false);
    try {
      const result = await quizApi.check(currentQ.id, currentQ.options[selected]);
      setFeedback(result);
      setResults((prev) => {
        const next = [...prev];
        next[currentIndex] = Boolean(result.correct);
        return next;
      });
    } catch (err) {
      setActionAuthError(err.status === 401);
      setActionError(err.status === 401 ? 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleNext = async () => {
    if (!checked || busy) return;
    const nextAnswers = [...answers, { questionId: currentQ.id, answer: currentQ.options[selected] }];
    if (!isLast) {
      setAnswers(nextAnswers);
      setCurrentIndex((i) => i + 1);
      setSelected(null);
      setFeedback(null);
      return;
    }
    setBusy(true);
    setActionError('');
    setActionAuthError(false);
    try {
      await quizApi.submit(unitId, nextAnswers);
      navigate('/quiz/result');
    } catch (err) {
      setActionAuthError(err.status === 401);
      setActionError(
        err.status === 401
          ? 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.'
          : err.message || 'Оролдлогыг хадгалж чадсангүй',
      );
      setBusy(false);
    }
  };

  // Гарын товч: 1–4 / A–D сонгох, Enter шалгах → дараагийн асуулт
  useEffect(() => {
    if (status !== 'ready' || !currentQ) return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter') {
        if (e.target?.tagName === 'BUTTON' || e.target?.tagName === 'A') return; // товч өөрөө ажиллана
        e.preventDefault();
        if (checked) handleNext();
        else handleCheck();
        return;
      }
      if (checked || busy) return;
      const key = e.key.toLowerCase();
      const idx = /^[1-9]$/.test(key) ? Number(key) - 1 : 'abcdef'.indexOf(key);
      if (idx >= 0 && idx < currentQ.options.length) setSelected(idx);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const shell = (children) => (
    <div data-testid="page-quiz" className="qz-page">
      <Navbar user={user} />
      <main className="qz-main">{children}</main>
    </div>
  );

  if (status === 'loading') {
    return shell(
      <div className="qz-card qz-loading" role="status" data-testid="quiz-loading">
        <span className="qz-sr">Асуулт ачаалж байна...</span>
        <div className="qz-skel qz-skel-line short" />
        <div className="qz-skel qz-skel-bar" />
        <div className="qz-skel qz-skel-line" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="qz-skel qz-skel-option" />
        ))}
      </div>,
    );
  }

  if (status === 'not-found') {
    return shell(
      <div data-testid="state-not-found" className="qz-card qz-state">
        <span className="qz-state-icon" aria-hidden="true">🔍</span>
        <h2>Энэ нэгжид асуулт олдсонгүй</h2>
        <p>«{unitId}» нэгж байхгүй эсвэл асуулт нэмээгүй байна.</p>
        <button type="button" className="qz-btn" onClick={() => navigate('/practice')}>
          Дадлага руу буцах
        </button>
      </div>,
    );
  }

  if (status === 'unauthorized') {
    return shell(
      <div role="alert" data-testid="quiz-error" className="qz-card qz-state">
        <span className="qz-state-icon" aria-hidden="true">🔒</span>
        <h2>Нэвтрэх шаардлагатай</h2>
        <p className="qz-state-error">{loadError}</p>
        <Link to="/login" data-testid="quiz-login-link" className="qz-btn">
          Дахин нэвтрэх
        </Link>
      </div>,
    );
  }

  if (status === 'error') {
    return shell(
      <div role="alert" data-testid="quiz-error" className="qz-card qz-state">
        <span className="qz-state-icon" aria-hidden="true">⚠️</span>
        <h2>Асуултыг ачаалж чадсангүй</h2>
        <p className="qz-state-error">{loadError}</p>
        <button type="button" data-testid="quiz-retry-btn" className="qz-btn" onClick={load}>
          Дахин оролдох
        </button>
      </div>,
    );
  }

  const correctSoFar = results.filter(Boolean).length;
  const answeredSoFar = results.filter((r) => r !== undefined).length;
  const xpSoFar = questions.reduce((sum, q, i) => sum + (results[i] ? q.xpReward || 0 : 0), 0);

  const optionClass = (idx) => {
    const option = currentQ.options[idx];
    if (checked) {
      if (option === feedback.correctAnswer) return 'is-correct';
      if (idx === selected) return 'is-wrong';
      return 'is-dim';
    }
    return idx === selected ? 'is-selected' : '';
  };

  const stepClass = (i) => {
    if (results[i] === true) return 'is-correct';
    if (results[i] === false) return 'is-wrong';
    return i === currentIndex ? 'is-current' : '';
  };

  return shell(
    <div className="qz-layout">
      <section className="qz-card qz-quiz" aria-labelledby="qz-question">
        <header className="qz-head">
          <Link to="/practice" className="qz-back">
            ← Дадлага
          </Link>
          <span className="qz-unit">{unitId}</span>
          <span className="qz-xp-chip" title="Зөв хариултын XP">
            ⚡ +{currentQ.xpReward} XP
          </span>
        </header>

        <div className="qz-progress">
          <span data-testid="quiz-progress" className="qz-count">
            Асуулт {currentIndex + 1} / {questions.length}
          </span>
          <ol className="qz-steps" aria-hidden="true">
            {questions.map((q, i) => (
              <li key={q.id} className={`qz-step ${stepClass(i)}`} />
            ))}
          </ol>
        </div>

        {/* key-ээр асуулт солигдох бүрд зөөлөн гарч ирнэ */}
        <div className="qz-body" key={currentQ.id}>
          <span className="qz-type">{TYPE_LABEL[currentQ.type] || 'Асуулт'}</span>
          <h2 id="qz-question" data-testid="quiz-question-text" className="qz-question">
            {currentQ.questionText}
          </h2>

          {currentQ.codeSnippet && (
            <figure className="qz-code">
              <figcaption>
                <span className="qz-code-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                код
              </figcaption>
              <pre>
                <code>{currentQ.codeSnippet}</code>
              </pre>
            </figure>
          )}

          <div
            className={`qz-options${currentQ.options.length === 2 ? ' is-two' : ''}`}
            role="radiogroup"
            aria-labelledby="qz-question"
          >
            {currentQ.options.map((option, idx) => {
              const cls = optionClass(idx);
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected === idx}
                  data-testid={`quiz-option-${idx}`}
                  disabled={checked || busy}
                  onClick={() => setSelected(idx)}
                  className={`qz-option ${cls}`}
                >
                  <span className="qz-key" aria-hidden="true">
                    {cls === 'is-correct' ? '✓' : cls === 'is-wrong' ? '✗' : String.fromCharCode(65 + idx)}
                  </span>
                  <span className="qz-option-text">{option}</span>
                </button>
              );
            })}
          </div>
        </div>

        {checked && (
          <div
            role="status"
            data-testid="quiz-feedback"
            data-correct={String(feedback.correct)}
            className={`qz-feedback ${feedback.correct ? 'is-ok' : 'is-bad'}`}
          >
            <span className="qz-feedback-icon" aria-hidden="true">
              {feedback.correct ? '✓' : '✗'}
            </span>
            <div>
              <strong>{feedback.correct ? 'Зөв!' : `Буруу. Зөв хариулт: ${feedback.correctAnswer}`}</strong>
              {feedback.explanation && <p>{feedback.explanation}</p>}
            </div>
            {feedback.correct && (
              <span className="qz-xp-float" aria-hidden="true">
                +{currentQ.xpReward} XP
              </span>
            )}
          </div>
        )}

        {actionError && (
          <div role="alert" data-testid="quiz-action-error" className="qz-action-error">
            {actionError}{' '}
            {actionAuthError && (
              <Link to="/login" data-testid="quiz-login-link">
                Дахин нэвтрэх
              </Link>
            )}
          </div>
        )}

        <footer className="qz-foot">
          <span className="qz-hint">
            <kbd>1</kbd>–<kbd>{currentQ.options.length}</kbd> сонгох · <kbd>Enter</kbd>{' '}
            {checked ? 'үргэлжлүүлэх' : 'шалгах'}
          </span>
          {!checked ? (
            <button
              type="button"
              data-testid="quiz-check-btn"
              className="qz-btn"
              disabled={selected === null || busy}
              onClick={handleCheck}
            >
              {busy ? 'Шалгаж байна...' : 'Шалгах'}
            </button>
          ) : (
            <button
              type="button"
              data-testid="quiz-next-btn"
              className={`qz-btn ${feedback.correct ? 'is-ok' : ''}`}
              disabled={busy}
              onClick={handleNext}
            >
              {busy ? 'Хадгалж байна...' : isLast ? 'Дуусгах' : 'Дараагийн асуулт'}
            </button>
          )}
        </footer>
      </section>

      {/* Баруун талд оюутны өөрийн дүр (mobile-д нуугдана) — designV3 §5.5 */}
      <aside className="qz-side" aria-label="Явц">
        <div
          className={`qz-buddy ${checked ? (feedback.correct ? 'is-happy' : 'is-sad') : ''}`}
          key={`${currentIndex}-${checked}`}
        >
          <p className="qz-bubble">{avatarLine(feedback, currentIndex === 0)}</p>
          <div className="qz-buddy-figure">
            <Avatar config={user?.avatarConfig} animated title="Миний дүр" />
          </div>
        </div>
        <dl className="qz-stats">
          <div>
            <dt>Зөв</dt>
            <dd>
              {correctSoFar}/{answeredSoFar}
            </dd>
          </div>
          <div>
            <dt>Энэ сорилд</dt>
            <dd className="qz-stats-xp">+{xpSoFar} XP</dd>
          </div>
        </dl>
      </aside>
    </div>,
  );
}
