import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { quizApi } from '../services/api';
import { EMPTY_QUESTION, validateQuestionForm } from './questionValidation';

const input = { width: '100%', padding: 10, border: '1px solid #cbd5e1', borderRadius: 8 };
const label = { display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 6 };

function toFormState(q) {
  const opts = Array.isArray(q.options) ? q.options : ['', '', '', ''];
  return {
    unitId: q.unitId || 'UN04',
    type: q.type || 'MULTIPLE_CHOICE',
    questionText: q.questionText || '',
    codeSnippet: q.codeSnippet || '',
    options: opts.length >= 2 ? [...opts, ...Array(Math.max(0, 4 - opts.length)).fill('')].slice(0, 6) : ['', '', '', ''],
    correctAnswer: q.correctAnswer || '',
    explanation: q.explanation || '',
    xpReward: q.xpReward ?? 10,
  };
}

// TASK-02 (Lab 5–6): багшийн асуултын CRUD — POST/GET/PUT/DELETE /api/admin/questions (JWT + TEACHER эрх)
export default function AdminQuestions({ user }) {
  const [form, setForm] = useState(EMPTY_QUESTION);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState(null); // { message, field, auth }
  const [fieldErrors, setFieldErrors] = useState({});

  const [list, setList] = useState([]);
  const [listStatus, setListStatus] = useState('loading'); // loading | ready | error
  const [listError, setListError] = useState('');
  const [listAuthError, setListAuthError] = useState(false);

  const loadList = useCallback(async () => {
    setListStatus('loading');
    setListAuthError(false);
    try {
      setList(await quizApi.listQuestions());
      setListStatus('ready');
    } catch (err) {
      setListAuthError(err.status === 401);
      setListError(
        err.status === 401
          ? 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.'
          : err.message || 'Асуултуудыг ачаалж чадсангүй',
      );
      setListStatus('error');
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const fieldError = (name) => fieldErrors[name] || (error?.field === name ? error.message : null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess('');
    setError(null);
    const { errors, value } = validateQuestionForm(form);
    setFieldErrors(errors);
    if (!value) {
      const firstField = Object.keys(errors)[0];
      setError({ message: errors[firstField], field: firstField });
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const updated = await quizApi.updateQuestion(editingId, value);
        setSuccess(`Асуулт ${updated.id} шинэчлэгдлээ`);
        setEditingId(null);
        setForm({ ...EMPTY_QUESTION, unitId: value.unitId, type: value.type });
      } else {
        const created = await quizApi.addQuestion(value);
        setSuccess(`Асуулт амжилттай нэмэгдлээ (${created.id})`);
        setForm({ ...EMPTY_QUESTION, unitId: value.unitId, type: value.type });
      }
      setFieldErrors({});
      await loadList();
    } catch (err) {
      if (err.status === 401) {
        setError({ message: 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.', auth: true });
      } else {
        if (err.field) setFieldErrors((prev) => ({ ...prev, [err.field]: err.message }));
        setError({ message: err.message, field: err.field });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (q) => {
    setSuccess('');
    setError(null);
    setFieldErrors({});
    setEditingId(q.id);
    setForm(toFormState(q));
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setError(null);
    setFieldErrors({});
    setForm(EMPTY_QUESTION);
  };

  const handleDelete = async (id) => {
    setError(null);
    setSuccess('');
    try {
      await quizApi.removeQuestion(id);
      if (editingId === id) {
        setEditingId(null);
        setForm(EMPTY_QUESTION);
      }
      setSuccess(`Асуулт ${id} устгагдлаа`);
      await loadList();
    } catch (err) {
      if (err.status === 401) {
        setError({ message: 'Нэвтрэх хугацаа дууссан байна. Дахин нэвтэрнэ үү.', auth: true });
      } else {
        setError({ message: err.message });
      }
    }
  };

  const setOption = (idx, value) => {
    const options = [...form.options];
    options[idx] = value;
    setForm({ ...form, options });
  };

  return (
    <div data-testid="page-admin-questions" style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Navbar user={user} />
      <div style={{ maxWidth: 700, margin: '40px auto', background: '#fff', padding: 32, borderRadius: 16, boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h1 style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 8, color: '#1e293b' }}>
            {editingId ? `Багш: Асуулт засах (${editingId})` : 'Багш: Асуулт үүсгэх (CRUD)'}
          </h1>
          {editingId && (
            <button
              type="button"
              data-testid="question-cancel-edit-btn"
              onClick={handleCancelEdit}
              style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}
            >
              Болих
            </button>
          )}
        </div>
        <p style={{ color: '#64748b', marginBottom: 24 }}>Дадлагын нэгжид зориулан шинэ сорил асуулт нэмнэ.</p>

        {success && (
          <div role="status" data-testid="admin-success" style={{ padding: 12, background: '#dcfce7', color: '#15803d', borderRadius: 8, marginBottom: 16 }}>
            ✓ {success}
          </div>
        )}
        {error && (
          <div role="alert" data-testid="admin-error" style={{ padding: 12, background: '#fee2e2', color: '#b91c1c', borderRadius: 8, marginBottom: 16 }}>
            {error.message}{' '}
            {error.auth && (
              <Link to="/login" data-testid="admin-login-link" style={{ fontWeight: 600, color: '#1d4ed8' }}>
                Дахин нэвтрэх
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label htmlFor="q-unit" style={label}>Нэгжийн код (Unit ID)</label>
            <input id="q-unit" data-testid="question-unit-input" style={input} value={form.unitId} placeholder="жишээ: UN04, UN05" onChange={(e) => setForm({ ...form, unitId: e.target.value })} />
            {fieldError('unitId') && <small data-testid="question-error-unitId" style={{ color: '#b91c1c' }}>{fieldError('unitId')}</small>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 12 }}>
            <div>
              <label htmlFor="q-type" style={label}>Төрөл</label>
              <select id="q-type" data-testid="question-type-select" style={input} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, correctAnswer: '' })}>
                <option value="MULTIPLE_CHOICE">Олон сонголттой</option>
                <option value="TRUE_FALSE">Үнэн / Худал</option>
                <option value="CODE_OUTPUT">Кодын гаралт</option>
              </select>
            </div>
            <div>
              <label htmlFor="q-xp" style={label}>XP шагнал</label>
              <input id="q-xp" data-testid="question-xp-input" type="number" min={1} max={100} style={input} value={form.xpReward} onChange={(e) => setForm({ ...form, xpReward: e.target.value })} />
              {fieldError('xpReward') && <small data-testid="question-error-xpReward" style={{ color: '#b91c1c' }}>{fieldError('xpReward')}</small>}
            </div>
          </div>

          <div>
            <label htmlFor="q-text" style={label}>Асуултын текст</label>
            <textarea id="q-text" data-testid="question-text-input" style={{ ...input, minHeight: 80 }} value={form.questionText} placeholder="Асуултаа энд бичнэ үү..." onChange={(e) => setForm({ ...form, questionText: e.target.value })} />
            {fieldError('questionText') && <small data-testid="question-error-questionText" style={{ color: '#b91c1c' }}>{fieldError('questionText')}</small>}
          </div>

          {form.type === 'CODE_OUTPUT' && (
            <div>
              <label htmlFor="q-code" style={label}>Кодын жишээ (сонголттой)</label>
              <textarea id="q-code" data-testid="question-code-input" style={{ ...input, minHeight: 70, fontFamily: 'monospace' }} value={form.codeSnippet} placeholder="console.log(typeof null);" onChange={(e) => setForm({ ...form, codeSnippet: e.target.value })} />
            </div>
          )}

          {form.type !== 'TRUE_FALSE' && (
            <div>
              <span style={label}>Сонголтууд (4 сонголт)</span>
              {form.options.map((opt, idx) => (
                <input key={idx} data-testid={`question-option-input-${idx}`} aria-label={`Сонголт ${String.fromCharCode(65 + idx)}`} style={{ ...input, marginBottom: 8 }} placeholder={`Сонголт ${String.fromCharCode(65 + idx)}`} value={opt} onChange={(e) => setOption(idx, e.target.value)} />
              ))}
              {fieldError('options') && <small data-testid="question-error-options" style={{ color: '#b91c1c' }}>{fieldError('options')}</small>}
            </div>
          )}

          <div>
            <label htmlFor="q-correct" style={label}>Зөв хариулт</label>
            {form.type === 'TRUE_FALSE' ? (
              <select id="q-correct" data-testid="question-correct-input" style={input} value={form.correctAnswer} onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })}>
                <option value="">— сонгох —</option>
                <option value="Үнэн">Үнэн</option>
                <option value="Худал">Худал</option>
              </select>
            ) : (
              <input id="q-correct" data-testid="question-correct-input" style={input} value={form.correctAnswer} placeholder="Дээрх сонголтуудын нэгийг яг таг хуулж бичнэ үү" onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })} />
            )}
            {fieldError('correctAnswer') && <small data-testid="question-error-correctAnswer" style={{ color: '#b91c1c' }}>{fieldError('correctAnswer')}</small>}
          </div>

          <div>
            <label htmlFor="q-explanation" style={label}>Тайлбар (сонголттой)</label>
            <input id="q-explanation" data-testid="question-explanation-input" style={input} value={form.explanation} placeholder="Хариултын тайлбар..." onChange={(e) => setForm({ ...form, explanation: e.target.value })} />
          </div>

          <button type="submit" data-testid="question-save-btn" disabled={saving} style={{ padding: 12, background: '#16a34a', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer', marginTop: 12, opacity: saving ? 0.6 : 1 }}>
            {saving ? 'Хадгалж байна...' : editingId ? 'Өөрчлөлт хадгалах' : '+ Асуулт хадгалах'}
          </button>
        </form>

        <h2 style={{ fontSize: 18, margin: '32px 0 12px' }}>Хадгалсан асуултууд</h2>
        {listStatus === 'loading' && <p role="status" data-testid="questions-loading">Ачаалж байна...</p>}
        {listStatus === 'error' && (
          <div role="alert" data-testid="questions-error" style={{ color: '#b91c1c' }}>
            {listError}{' '}
            {listAuthError ? (
              <Link to="/login" data-testid="admin-login-link" style={{ fontWeight: 600, color: '#1d4ed8' }}>
                Дахин нэвтрэх
              </Link>
            ) : (
              <button onClick={loadList}>Дахин оролдох</button>
            )}
          </div>
        )}
        {listStatus === 'ready' && list.length === 0 && <p data-testid="questions-empty">Асуулт байхгүй байна.</p>}
        {listStatus === 'ready' && list.length > 0 && (
          <ul data-testid="questions-list" style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {list.map((q) => (
              <li key={q.id} data-testid={`question-row-${q.id}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 10, border: '1px solid #e2e8f0', borderRadius: 8 }}>
                <span><strong>{q.id}</strong> · {q.unitId} · {q.questionText}</span>
                <span style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  <button type="button" data-testid={`question-edit-${q.id}`} onClick={() => handleEdit(q)} aria-label={`${q.id} засах`}>Засах</button>
                  <button type="button" data-testid={`question-delete-${q.id}`} onClick={() => handleDelete(q.id)} aria-label={`${q.id} устгах`}>Устгах</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
