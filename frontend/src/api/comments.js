import { api } from './client';

export const commentsApi = {
  list: (taskId) => api.get(`/tasks/${taskId}/comments`).then((r) => r.data),
  add: (taskId, body) => api.post(`/tasks/${taskId}/comments`, { body }).then((r) => r.data),
  edit: (id, body) => api.put(`/comments/${id}`, { body }).then((r) => r.data),
  remove: (id) => api.delete(`/comments/${id}`),
};
