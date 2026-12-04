import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { analysisApi } from '../../api/analysis';
import AnalysisPanel, { buildApproval } from './AnalysisPanel';

vi.mock('../../api/analysis', () => ({
  analysisApi: { get: vi.fn(), analyze: vi.fn(), approve: vi.fn(), reject: vi.fn() },
}));

const analysis = {
  id: 21, taskId: 12, status: 'PENDING_REVIEW', summary: 'Intermittent login failure',
  suggestedSeverity: 'HIGH', suggestedPriority: 'CRITICAL',
  suggestedLabels: [{ name: 'authentication', existing: true }, { name: 'session', existing: false }],
  suggestions: ['Check authentication logs'], missingInformation: ['Browser version'],
  model: 'llama', cached: false, createdAt: '2026-12-01T10:00:00Z', reviewedBy: null, acceptedFields: [],
};
const task = { id: 12, type: 'BUG', severity: null, priority: 'LOW' };

describe('AnalysisPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders suggestions, marks new labels and the missing-info checklist', async () => {
    analysisApi.get.mockResolvedValue(analysis);
    render(<AnalysisPanel task={task} canRequest canReview onTaskUpdated={() => {}} />);
    expect(await screen.findByText('Intermittent login failure')).toBeInTheDocument();
    expect(screen.getByText('Check authentication logs')).toBeInTheDocument();
    expect(screen.getByText('Browser version')).toBeInTheDocument();
    expect(screen.getByText('new')).toBeInTheDocument();
    expect(screen.getByText(/not applied yet/i)).toBeInTheDocument();
  });

  it('sends only the fields the manager kept checked', async () => {
    analysisApi.get.mockResolvedValue(analysis);
    analysisApi.approve.mockResolvedValue({ analysis: { ...analysis, status: 'PARTIALLY_APPROVED' }, task });
    const user = userEvent.setup();
    render(<AnalysisPanel task={task} canRequest canReview onTaskUpdated={() => {}} />);
    await screen.findByText('Intermittent login failure');

    await user.click(screen.getByLabelText('Accept suggested Priority'));   // untick priority
    await user.click(screen.getByText('session'));                         // untick one label
    await user.click(screen.getByRole('button', { name: 'Apply selected' }));

    await waitFor(() => expect(analysisApi.approve).toHaveBeenCalledWith(12, {
      analysisId: 21, acceptSeverity: true, acceptPriority: false, acceptedLabels: ['authentication'],
    }));
  });

  it('members see a read-only view without approve controls', async () => {
    analysisApi.get.mockResolvedValue(analysis);
    render(<AnalysisPanel task={task} canRequest canReview={false} onTaskUpdated={() => {}} />);
    await screen.findByText('Intermittent login failure');
    expect(screen.queryByRole('button', { name: 'Apply selected' })).not.toBeInTheDocument();
    expect(screen.getByText(/manager must approve/i)).toBeInTheDocument();
  });

  it('shows a manual-fallback message when the AI service is down', async () => {
    analysisApi.get.mockRejectedValue({ response: { status: 404 } });
    analysisApi.analyze.mockRejectedValue({ response: { status: 503, data: {} } });
    const user = userEvent.setup();
    render(<AnalysisPanel task={task} canRequest canReview onTaskUpdated={() => {}} />);
    await user.click(await screen.findByRole('button', { name: /analyze with ai/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/set severity and priority manually/i);
  });

  it('buildApproval ignores fields that were never suggested', () => {
    const body = buildApproval({ ...analysis, suggestedSeverity: null },
      { severity: true, priority: true, labels: ['session', 'not-suggested'] });
    expect(body).toEqual({ analysisId: 21, acceptSeverity: false, acceptPriority: true, acceptedLabels: ['session'] });
  });
});
