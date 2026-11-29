import { useCallback, useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import { quizApi } from '../services/api';

const EMPTY = { unitId: 'UN04', type: 'MULTIPLE_CHOICE', questionText: '', options: ['', '', '', ''], correctAnswer: '', xpReward: 10 };
const input = { width: '100%', padding: 10, border: '1px solid #cbd5e1', borderRadius: 8 };
const label = { display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 6 };

// TASK-02 (Lab 5): багшийн асуултын CRUD — POST/GET/DELETE /api/admin/questions (MongoDB)
export default function AdminQuestions({ user }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState(null); // { message, field }

  const [list, setList] = useState([]);
  const [listStatus, setListStatus] = useState('loading'); // loading | ready | error
  const [listError, setListError] = useState('');

  const loadList = useCallback(async () => {
    setListStatus('loading');
    try {
      setList(await quizApi.listQuestions());
      setListStatus('ready');
    } catch (err) {
      setListError(err.message);
      setListStatus('error');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- анх ачаалахад жагсаалтыг татна
    loadList();
  }, [loadList]);

  const fieldError = (name) => (error?.field === name ? error.message : null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess('');
    setError(null);
    if (!form.questionText.trim()) {
      setError({ message: 'Асуултын текст оруулна уу', field: 'questionText' });
      return;
    }
    setSaving(true);
    try {
      const options = form.type === 'TRUE_FALSE' ? ['Үнэн', 'Худал'] : form.options;
      const created = await quizApi.addQuestion({ ...form, options });
      setSuccess(`Асуулт амжилттай нэмэгдлээ (${created.id})`);
      setForm({ ...EMPTY, unitId: form.unitId, type: form.type });
      await loadList();
    } catch (err) {
      setError({ message: err.message, field: err.field });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setError(null);
    setSuccess('');
    try {
      await quizApi.removeQuestion(id);
      setSuccess(`Асуулт ${id} устгагдлаа`);
      await loadList();
    } catch (err) {
      setError({ message: err.message });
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
        <h1 style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 8, color: '#1e293b' }}>Багш: Асуулт үүсгэх (CRUD)</h1>
        <p style={{ color: '#64748b', marginBottom: 24 }}>Дадлагын нэгжид зориулан шинэ сорил асуулт нэмнэ.</p>

        {success && (
          <div role="status" data-testid="admin-success" style={{ padding: 12, background: '#dcfce7', color: '#15803d', borderRadius: 8, marginBottom: 16 }}>
            ✓ {success}
          </div>
        )}
        {error && (
          <div role="alert" data-testid="admin-error" style={{ padding: 12, background: '#fee2e2', color: '#b91c1c', borderRadius: 8, marginBottom: 16 }}>
            {error.message}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label htmlFor="q-unit" style={label}>Нэгжийн код (Unit ID)</label>
            <input id="q-unit" data-testid="question-unit-input" style={input} value={form.unitId} placeholder="жишээ: UN04, UN05" onChange={(e) => setForm({ ...form, unitId: e.target.value })} />
            {fieldError('unitId') && <small style={{ color: '#b91c1c' }}>{fieldError('unitId')}</small>}
          </div>

          <div>
            <label htmlFor="q-type" style={label}>Төрөл</label>
            <select id="q-type" data-testid="question-type-select" style={input} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, correctAnswer: '' })}>
              <option value="MULTIPLE_CHOICE">Олон сонголттой</option>
              <option value="TRUE_FALSE">Үнэн / Худал</option>
              <option value="CODE_OUTPUT">Кодын гаралт</option>
            </select>
          </div>

          <div>
            <label htmlFor="q-text" style={label}>Асуултын текст</label>
            <textarea id="q-text" data-testid="question-text-input" style={{ ...input, minHeight: 80 }} value={form.questionText} placeholder="Асуултаа энд бичнэ үү..." onChange={(e) => setForm({ ...form, questionText: e.target.value })} />
            {fieldError('questionText') && <small style={{ color: '#b91c1c' }}>{fieldError('questionText')}</small>}
          </div>

          {form.type !== 'TRUE_FALSE' && (
            <div>
              <span style={label}>Сонголтууд (4 сонголт)</span>
              {form.options.map((opt, idx) => (
                <input key={idx} data-testid={`question-option-input-${idx}`} aria-label={`Сонголт ${String.fromCharCode(65 + idx)}`} style={{ ...input, marginBottom: 8 }} placeholder={`Сонголт ${String.fromCharCode(65 + idx)}`} value={opt} onChange={(e) => setOption(idx, e.target.value)} />
              ))}
              {fieldError('options') && <small style={{ color: '#b91c1c' }}>{fieldError('options')}</small>}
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
            {fieldError('correctAnswer') && <small style={{ color: '#b91c1c' }}>{fieldError('correctAnswer')}</small>}
          </div>

          <button type="submit" data-testid="question-save-btn" disabled={saving} style={{ padding: 12, background: '#16a34a', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer', marginTop: 12, opacity: saving ? 0.6 : 1 }}>
            {saving ? 'Хадгалж байна...' : '+ Асуулт хадгалах'}
          </button>
        </form>

        <h2 style={{ fontSize: 18, margin: '32px 0 12px' }}>Хадгалсан асуултууд</h2>
        {listStatus === 'loading' && <p role="status" data-testid="questions-loading">Ачаалж байна...</p>}
        {listStatus === 'error' && (
          <div role="alert" data-testid="questions-error" style={{ color: '#b91c1c' }}>
            {listError} <button onClick={loadList}>Дахин оролдох</button>
          </div>
        )}
        {listStatus === 'ready' && list.length === 0 && <p data-testid="questions-empty">Асуулт байхгүй байна.</p>}
        {listStatus === 'ready' && list.length > 0 && (
          <ul data-testid="questions-list" style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {list.map((q) => (
              <li key={q.id} data-testid={`question-row-${q.id}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: 10, border: '1px solid #e2e8f0', borderRadius: 8 }}>
                <span><strong>{q.id}</strong> · {q.unitId} · {q.questionText}</span>
                <button data-testid={`question-delete-${q.id}`} onClick={() => handleDelete(q.id)} aria-label={`${q.id} устгах`}>Устгах</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
