import { api } from './client';

export const usersApi = {
  me: () => api.get('/users/me').then((r) => r.data),
  updateMe: (body) => api.put('/users/me', body).then((r) => r.data),
  changePassword: (body) => api.put('/users/me/password', body),
  search: (q) => api.get('/users/search', { params: { q } }).then((r) => r.data),
};
