import { api } from './client';

export const projectsApi = {
  list: (includeArchived = false) =>
    api.get('/projects', { params: { includeArchived } }).then((r) => r.data),
  create: (body) => api.post('/projects', body).then((r) => r.data),
  get: (id) => api.get(`/projects/${id}`).then((r) => r.data),
  update: (id, body) => api.put(`/projects/${id}`, body).then((r) => r.data),
  archive: (id) => api.post(`/projects/${id}/archive`).then((r) => r.data),
  unarchive: (id) => api.post(`/projects/${id}/unarchive`).then((r) => r.data),

  addMember: (id, body) => api.post(`/projects/${id}/members`, body).then((r) => r.data),
  changeMemberRole: (id, userId, projectRole) =>
    api.put(`/projects/${id}/members/${userId}`, { projectRole }).then((r) => r.data),
  removeMember: (id, userId) => api.delete(`/projects/${id}/members/${userId}`),

  createLabel: (id, body) => api.post(`/projects/${id}/labels`, body).then((r) => r.data),
  deleteLabel: (id, labelId) => api.delete(`/projects/${id}/labels/${labelId}`),

  activity: (id, { page, size }) =>
    api.get(`/projects/${id}/activity`, { params: { page, size } }).then((r) => r.data),
};
