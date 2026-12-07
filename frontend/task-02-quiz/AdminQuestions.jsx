import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { quizApi } from '../services/api';
import { EMPTY_QUESTION, validateQuestionForm } from './questionValidation';
import './AdminQuestions.css';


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

  const TYPE_LABEL = { MULTIPLE_CHOICE: 'Олон сонголт', TRUE_FALSE: 'Үнэн/Худал', CODE_OUTPUT: 'Кодын гаралт' };
  const errorText = (name) =>
    fieldError(name) && (
      <small data-testid={`question-error-${name}`} className="aq-error">
        {fieldError(name)}
      </small>
    );

  return (
    <div data-testid="page-admin-questions" className="aq-page">
      <Navbar user={user} />
      <main className="aq-main">
        <section className="aq-card brand-enter">
          <header className="aq-head">
            <div>
              <span className="aq-eyebrow">Дадлага · Багш</span>
              <h1>{editingId ? `Асуулт засах (${editingId})` : 'Асуулт үүсгэх'}</h1>
              <p className="aq-lead">Дадлагын нэгжид зориулан сорилын асуулт нэмж, засварлана.</p>
            </div>
            {editingId && (
              <button
                type="button"
                data-testid="question-cancel-edit-btn"
                className="aq-btn ghost"
                onClick={handleCancelEdit}
              >
                Болих
              </button>
            )}
          </header>

          {success && (
            <div role="status" data-testid="admin-success" className="aq-alert ok">
              ✓ {success}
            </div>
          )}
          {error && (
            <div role="alert" data-testid="admin-error" className="aq-alert bad">
              {error.message}{' '}
              {error.auth && (
                <Link to="/login" data-testid="admin-login-link">
                  Дахин нэвтрэх
                </Link>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="aq-form">
            <div className="aq-row">
              <div className="aq-field">
                <label htmlFor="q-unit">Нэгжийн код</label>
                <input
                  id="q-unit"
                  data-testid="question-unit-input"
                  className={fieldError('unitId') ? 'is-error' : ''}
                  value={form.unitId}
                  placeholder="жишээ: UN04, UN05"
                  onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                />
                {errorText('unitId')}
              </div>
              <div className="aq-field">
                <label htmlFor="q-type">Төрөл</label>
                <select
                  id="q-type"
                  data-testid="question-type-select"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value, correctAnswer: '' })}
                >
                  <option value="MULTIPLE_CHOICE">Олон сонголттой</option>
                  <option value="TRUE_FALSE">Үнэн / Худал</option>
                  <option value="CODE_OUTPUT">Кодын гаралт</option>
                </select>
              </div>
              <div className="aq-field aq-field-xp">
                <label htmlFor="q-xp">XP шагнал</label>
                <input
                  id="q-xp"
                  data-testid="question-xp-input"
                  type="number"
                  min={1}
                  max={100}
                  className={fieldError('xpReward') ? 'is-error' : ''}
                  value={form.xpReward}
                  onChange={(e) => setForm({ ...form, xpReward: e.target.value })}
                />
                {errorText('xpReward')}
              </div>
            </div>

            <div className="aq-field">
              <label htmlFor="q-text">Асуултын текст</label>
              <textarea
                id="q-text"
                data-testid="question-text-input"
                rows={3}
                className={fieldError('questionText') ? 'is-error' : ''}
                value={form.questionText}
                placeholder="Асуултаа энд бичнэ үү..."
                onChange={(e) => setForm({ ...form, questionText: e.target.value })}
              />
              {errorText('questionText')}
            </div>

            {form.type === 'CODE_OUTPUT' && (
              <div className="aq-field">
                <label htmlFor="q-code">Кодын жишээ (сонголттой)</label>
                <textarea
                  id="q-code"
                  data-testid="question-code-input"
                  rows={3}
                  className="aq-code"
                  value={form.codeSnippet}
                  placeholder="console.log(typeof null);"
                  onChange={(e) => setForm({ ...form, codeSnippet: e.target.value })}
                />
              </div>
            )}

            {form.type !== 'TRUE_FALSE' && (
              <div className="aq-field">
                <span className="aq-label">Сонголтууд</span>
                <div className="aq-options">
                  {form.options.map((opt, idx) => (
                    <div key={idx} className="aq-option">
                      <span className="aq-option-key" aria-hidden="true">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <input
                        data-testid={`question-option-input-${idx}`}
                        aria-label={`Сонголт ${String.fromCharCode(65 + idx)}`}
                        placeholder={`Сонголт ${String.fromCharCode(65 + idx)}`}
                        value={opt}
                        onChange={(e) => setOption(idx, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
                {errorText('options')}
              </div>
            )}

            <div className="aq-field">
              <label htmlFor="q-correct">Зөв хариулт</label>
              {form.type === 'TRUE_FALSE' ? (
                <select
                  id="q-correct"
                  data-testid="question-correct-input"
                  className={fieldError('correctAnswer') ? 'is-error' : ''}
                  value={form.correctAnswer}
                  onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })}
                >
                  <option value="">— сонгох —</option>
                  <option value="Үнэн">Үнэн</option>
                  <option value="Худал">Худал</option>
                </select>
              ) : (
                <input
                  id="q-correct"
                  data-testid="question-correct-input"
                  className={fieldError('correctAnswer') ? 'is-error' : ''}
                  value={form.correctAnswer}
                  placeholder="Дээрх сонголтуудын нэгийг яг таг хуулж бичнэ үү"
                  onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })}
                />
              )}
              {errorText('correctAnswer')}
            </div>

            <div className="aq-field">
              <label htmlFor="q-explanation">Тайлбар (сонголттой)</label>
              <input
                id="q-explanation"
                data-testid="question-explanation-input"
                value={form.explanation}
                placeholder="Хариултын тайлбар..."
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
              />
            </div>

            <button type="submit" data-testid="question-save-btn" className="aq-btn" disabled={saving}>
              {saving ? 'Хадгалж байна...' : editingId ? 'Өөрчлөлт хадгалах' : '+ Асуулт хадгалах'}
            </button>
          </form>
        </section>

        <section className="aq-card aq-list-card brand-enter" style={{ '--i': 1 }}>
          <h2>
            Хадгалсан асуултууд
            {listStatus === 'ready' && <span className="aq-count">{list.length}</span>}
          </h2>
          {listStatus === 'loading' && (
            <p role="status" data-testid="questions-loading" className="aq-muted">
              Ачаалж байна...
            </p>
          )}
          {listStatus === 'error' && (
            <div role="alert" data-testid="questions-error" className="aq-alert bad">
              {listError}{' '}
              {listAuthError ? (
                <Link to="/login" data-testid="admin-login-link">
                  Дахин нэвтрэх
                </Link>
              ) : (
                <button type="button" className="aq-btn ghost small" onClick={loadList}>
                  Дахин оролдох
                </button>
              )}
            </div>
          )}
          {listStatus === 'ready' && list.length === 0 && (
            <p data-testid="questions-empty" className="aq-muted">
              Асуулт байхгүй байна.
            </p>
          )}
          {listStatus === 'ready' && list.length > 0 && (
            <ul data-testid="questions-list" className="aq-list">
              {list.map((q, index) => (
                <li
                  key={q.id}
                  data-testid={`question-row-${q.id}`}
                  className={`aq-row-item brand-enter${editingId === q.id ? ' is-editing' : ''}`}
                  style={{ '--i': Math.min(index, 12) }}
                >
                  <span className="aq-row-main">
                    <span className="aq-row-meta">
                      <strong>{q.id}</strong>
                      <span className="aq-chip">{q.unitId}</span>
                      <span className="aq-chip soft">{TYPE_LABEL[q.type] || q.type}</span>
                    </span>
                    <span className="aq-row-text">{q.questionText}</span>
                  </span>
                  <span className="aq-row-actions">
                    <button
                      type="button"
                      data-testid={`question-edit-${q.id}`}
                      className="aq-btn ghost small"
                      onClick={() => handleEdit(q)}
                      aria-label={`${q.id} засах`}
                    >
                      Засах
                    </button>
                    <button
                      type="button"
                      data-testid={`question-delete-${q.id}`}
                      className="aq-btn danger small"
                      onClick={() => handleDelete(q.id)}
                      aria-label={`${q.id} устгах`}
                    >
                      Устгах
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
