import { api } from './client';

export const analysisApi = {
  analyze: (issueId, force = false) =>
    api.post(`/issues/${issueId}/analyze`, null, { params: { force } }).then((r) => r.data),
  get: (issueId) => api.get(`/issues/${issueId}/analysis`).then((r) => r.data),
  approve: (issueId, body) => api.post(`/issues/${issueId}/approve-analysis`, body).then((r) => r.data),
  reject: (issueId, body) => api.post(`/issues/${issueId}/reject-analysis`, body).then((r) => r.data),
};
