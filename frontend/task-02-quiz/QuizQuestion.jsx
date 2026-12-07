import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { quizApi } from '../services/api';

const page = { minHeight: '100vh', background: '#f8fafc' };
const card = { maxWidth: '680px', margin: '40px auto', background: '#fff', padding: '32px', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' };
const primaryBtn = { padding: '10px 24px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: 600, cursor: 'pointer' };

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
  const [busy, setBusy] = useState(false); // check эсвэл submit явж байна
  const [actionError, setActionError] = useState('');
  const [actionAuthError, setActionAuthError] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    setCurrentIndex(0);
    setSelected(null);
    setFeedback(null);
    setAnswers([]);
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

  const shell = (children) => (
    <div data-testid="page-quiz" style={page}>
      <Navbar user={user} />
      {children}
    </div>
  );

  if (status === 'loading') {
    return shell(
      <p role="status" data-testid="quiz-loading" style={{ textAlign: 'center', marginTop: 60 }}>
        Асуулт ачаалж байна...
      </p>,
    );
  }

  if (status === 'not-found') {
    return shell(
      <div data-testid="state-not-found" style={{ ...card, maxWidth: 600, textAlign: 'center' }}>
        <h2>Энэ нэгжид асуулт олдсонгүй</h2>
        <p style={{ color: '#64748b' }}>«{unitId}» нэгж байхгүй эсвэл асуулт нэмээгүй байна.</p>
        <button onClick={() => navigate('/practice')} style={{ ...primaryBtn, marginTop: 16 }}>
          Дадлага руу буцах
        </button>
      </div>,
    );
  }

  if (status === 'unauthorized') {
    return shell(
      <div role="alert" data-testid="quiz-error" style={{ ...card, maxWidth: 600, textAlign: 'center' }}>
        <h2>Нэвтрэх шаардлагатай</h2>
        <p style={{ color: '#b91c1c' }}>{loadError}</p>
        <Link to="/login" data-testid="quiz-login-link" style={{ ...primaryBtn, display: 'inline-block', marginTop: 16, textDecoration: 'none' }}>
          Дахин нэвтрэх
        </Link>
      </div>,
    );
  }

  if (status === 'error') {
    return shell(
      <div role="alert" data-testid="quiz-error" style={{ ...card, maxWidth: 600, textAlign: 'center' }}>
        <h2>Асуултыг ачаалж чадсангүй</h2>
        <p style={{ color: '#b91c1c' }}>{loadError}</p>
        <button data-testid="quiz-retry-btn" onClick={load} style={{ ...primaryBtn, marginTop: 16 }}>
          Дахин оролдох
        </button>
      </div>,
    );
  }

  const currentQ = questions[currentIndex];
  const isLast = currentIndex === questions.length - 1;
  const checked = feedback !== null;

  const handleCheck = async () => {
    if (selected === null) return;
    setBusy(true);
    setActionError('');
    setActionAuthError(false);
    try {
      setFeedback(await quizApi.check(currentQ.id, currentQ.options[selected]));
    } catch (err) {
      setActionAuthError(err.status === 401);
      setActionError(err.status === 401 ? 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleNext = async () => {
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

  const optionStyle = (idx) => {
    const isSelected = selected === idx;
    let border = isSelected ? '2px solid #2563eb' : '1px solid #cbd5e1';
    let background = isSelected ? '#eff6ff' : '#fff';
    if (checked && currentQ.options[idx] === feedback.correctAnswer) {
      border = '2px solid #16a34a';
      background = '#dcfce7';
    } else if (checked && isSelected) {
      border = '2px solid #dc2626';
      background = '#fee2e2';
    }
    return {
      textAlign: 'left', padding: '14px 18px', borderRadius: 10, border, background,
      color: '#334155', cursor: checked ? 'default' : 'pointer', display: 'flex', gap: 12,
    };
  };

  return shell(
    <div style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <span data-testid="quiz-progress" style={{ fontSize: 14, color: '#64748b', fontWeight: 500 }}>
          Асуулт {currentIndex + 1} / {questions.length}
        </span>
        <span style={{ fontSize: 13, background: '#fef3c7', color: '#b45309', padding: '2px 8px', borderRadius: 6, fontWeight: 600 }}>
          +{currentQ.xpReward} XP
        </span>
      </div>

      <div style={{ height: 6, background: '#e2e8f0', borderRadius: 3, marginBottom: 24, overflow: 'hidden' }}>
        <div style={{ width: `${((currentIndex + 1) / questions.length) * 100}%`, height: '100%', background: '#2563eb', transition: 'width .3s' }} />
      </div>

      <h2 data-testid="quiz-question-text" style={{ fontSize: 20, fontWeight: 600, color: '#1e293b', marginBottom: 16 }}>
        {currentQ.questionText}
      </h2>

      {currentQ.codeSnippet && (
        <pre style={{ background: '#1e293b', color: '#38bdf8', padding: 16, borderRadius: 8, fontSize: 14, marginBottom: 20, overflowX: 'auto' }}>
          <code>{currentQ.codeSnippet}</code>
        </pre>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {currentQ.options.map((option, idx) => (
          <button
            key={option}
            data-testid={`quiz-option-${idx}`}
            disabled={checked || busy}
            onClick={() => setSelected(idx)}
            style={optionStyle(idx)}
          >
            <strong>{String.fromCharCode(65 + idx)}</strong>
            <span>{option}</span>
          </button>
        ))}
      </div>

      {checked && (
        <div
          role="status"
          data-testid="quiz-feedback"
          data-correct={String(feedback.correct)}
          style={{
            marginTop: 20, padding: 14, borderRadius: 10,
            background: feedback.correct ? '#dcfce7' : '#fee2e2',
            color: feedback.correct ? '#15803d' : '#b91c1c',
          }}
        >
          <strong>{feedback.correct ? '✓ Зөв!' : `✗ Буруу. Зөв хариулт: ${feedback.correctAnswer}`}</strong>
          {feedback.explanation && <p style={{ margin: '6px 0 0' }}>{feedback.explanation}</p>}
        </div>
      )}

      {actionError && (
        <div role="alert" data-testid="quiz-action-error" style={{ marginTop: 16, padding: 12, borderRadius: 8, background: '#fee2e2', color: '#b91c1c' }}>
          {actionError}{' '}
          {actionAuthError && (
            <Link to="/login" data-testid="quiz-login-link" style={{ fontWeight: 600, color: '#1d4ed8' }}>
              Дахин нэвтрэх
            </Link>
          )}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 28 }}>
        {!checked ? (
          <button data-testid="quiz-check-btn" disabled={selected === null || busy} onClick={handleCheck} style={{ ...primaryBtn, opacity: selected === null || busy ? 0.6 : 1 }}>
            {busy ? 'Шалгаж байна...' : 'Шалгах'}
          </button>
        ) : (
          <button data-testid="quiz-next-btn" disabled={busy} onClick={handleNext} style={{ ...primaryBtn, opacity: busy ? 0.6 : 1 }}>
            {busy ? 'Хадгалж байна...' : isLast ? 'Дуусгах' : 'Дараагийн асуулт'}
          </button>
        )}
      </div>
    </div>,
  );
}
