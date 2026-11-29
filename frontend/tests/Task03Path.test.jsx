import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import HorizontalLearningPath from '../task-03-path/HorizontalLearningPath';
import QuizResult from '../task-03-path/QuizResult';
import { pathApi } from '../services/api';
vi.mock('../services/api', () => ({ pathApi: { getLearningPath: vi.fn(), getLatestAttempt: vi.fn(), createUnit: vi.fn(), updateUnit: vi.fn(), deleteUnit: vi.fn() } }));
const student = { id: 'U05', role: 'STUDENT' }, teacher = { id: 'U10', role: 'TEACHER' };
const unit = { id: 'UN01', title: 'HTML суурь', xp: 50, unitGroup: 1, status: 'CURRENT' };
const open = user => render(<MemoryRouter initialEntries={['/practice/C01']}><Routes><Route path='/practice/:courseId' element={<HorizontalLearningPath user={user} />} /></Routes></MemoryRouter>);
describe('TASK-03 Lab 5 real API integration UI', () => {
  beforeEach(() => { vi.resetAllMocks(); });
  it('loads API, shows error then retries, and does not substitute mock units', async () => {
    pathApi.getLearningPath.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce([unit]);
    open(student);
    expect(await screen.findByTestId('path-error')).toBeInTheDocument();
    expect(screen.queryByTestId('path-node-UN01')).not.toBeInTheDocument();
    expect(screen.queryByTestId('teacher-path-controls')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('path-retry-btn'));
    expect(await screen.findByTestId('path-node-UN01')).toBeInTheDocument();
    expect(screen.getByTestId('path-success')).toBeInTheDocument();
  });
  it('empty API result is not replaced by fixture data', async () => {
    pathApi.getLearningPath.mockResolvedValue([]); open(student);
    expect(await screen.findByTestId('path-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('path-node-UN01')).not.toBeInTheDocument();
  });
  it('teacher validates, creates, edits and deletes through API', async () => {
    let rows = [unit];
    pathApi.getLearningPath.mockImplementation(async () => rows);
    pathApi.createUnit.mockImplementation(async (_course, input) => { rows = [...rows, { id: 'NEW1', status: 'LOCKED', ...input }]; });
    pathApi.updateUnit.mockImplementation(async (id, input) => { rows = rows.map(u => u.id === id ? { ...u, ...input } : u); });
    pathApi.deleteUnit.mockImplementation(async id => { rows = rows.filter(u => u.id !== id); });
    open(teacher); await screen.findByTestId('path-success');
    fireEvent.click(screen.getByTestId('open-create-unit-btn')); fireEvent.click(screen.getByTestId('save-unit-btn'));
    expect(screen.getByTestId('error-unit-title')).toBeInTheDocument(); expect(pathApi.createUnit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByTestId('unit-title-input'), { target: { value: 'Redux Toolkit' } });
    fireEvent.click(screen.getByTestId('save-unit-btn'));
    expect(await screen.findByTestId('path-node-NEW1')).toBeInTheDocument();
    expect(pathApi.createUnit).toHaveBeenCalledWith('C01', { title: 'Redux Toolkit', xp: 50, unitGroup: 2 });
    fireEvent.click(screen.getByTestId('edit-unit-NEW1'));
    fireEvent.change(screen.getByTestId('unit-title-input'), { target: { value: 'Redux advanced' } });
    fireEvent.click(screen.getByTestId('save-unit-btn'));
    await screen.findByText('Redux advanced', { exact: true });
    fireEvent.click(screen.getByTestId('delete-unit-NEW1'));
    await waitFor(() => expect(screen.queryByTestId('path-node-NEW1')).not.toBeInTheDocument());
    expect(pathApi.deleteUnit).toHaveBeenCalledWith('NEW1');
  });
  it('quiz result distinguishes error and empty data', async () => {
    pathApi.getLatestAttempt.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(null);
    render(<MemoryRouter><QuizResult user={student} /></MemoryRouter>);
    expect(await screen.findByTestId('result-error')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('result-retry-btn'));
    expect(await screen.findByTestId('state-empty')).toBeInTheDocument();
  });
});
