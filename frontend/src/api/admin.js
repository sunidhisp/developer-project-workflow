import { api } from './client';

export const adminApi = {
  listUsers: ({ q, page, size }) =>
    api.get('/admin/users', { params: { q: q || undefined, page, size } }).then((r) => r.data),
  changeRole: (id, globalRole) => api.put(`/admin/users/${id}/role`, { globalRole }).then((r) => r.data),
  changeStatus: (id, status) => api.put(`/admin/users/${id}/status`, { status }).then((r) => r.data),
  stats: () => api.get('/admin/stats').then((r) => r.data),
  activity: ({ page, size }) => api.get('/admin/activity', { params: { page, size } }).then((r) => r.data),
};
