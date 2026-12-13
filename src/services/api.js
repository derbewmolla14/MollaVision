import axios from 'axios';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const apiBaseUrl = import.meta.env.PROD ? '/api' : configuredApiUrl || '/api';

const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

export const authAPI = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  refresh: () => api.post('/auth/refresh'),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  updateProfile: (payload) => api.patch('/auth/profile', payload),
  uploadProfileImage: (formData) => api.post('/auth/profile-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token, payload) => api.post(`/auth/reset-password/${token}`, payload),
};

export const upgradeAPI = {
  mine: () => api.get('/upgrades/mine'),
  submit: (payload) => api.post('/upgrades/requests', payload),
  adminList: (params) => api.get('/upgrades/admin/requests', { params }),
  verify: (requestId, payload) => api.put(`/upgrades/admin/requests/${requestId}/verify`, payload),
};

export const certificateAPI = {
  mine: () => api.get('/certificates/eligibility'),
  adminEligibility: (certificateKey) => api.get('/certificates/admin/eligibility', { params: { certificateKey } }),
  updateRevocation: (payload) => api.put('/certificates/admin/revocation', payload),
};

let refreshRequest = null;
api.interceptors.response.use(undefined, async (error) => {
  const request = error.config;
  const authRoute = /^\/?auth\/(login|register|refresh|logout|forgot-password|reset-password)/.test(request?.url || '');
  if (error.response?.status !== 401 || !request || request._retry || authRoute) {
    return Promise.reject(error);
  }

  request._retry = true;
  try {
    if (!refreshRequest) {
      refreshRequest = authAPI.refresh().finally(() => {
        refreshRequest = null;
      });
    }
    await refreshRequest;
    return api(request);
  } catch (refreshError) {
    return Promise.reject(refreshError);
  }
});

export const courseAPI = {
  list: (params) => api.get('/courses', { params }),
  get: (courseId) => api.get(`/courses/${courseId}`),
  create: (payload) => api.post('/courses', payload),
  update: (courseId, payload) => api.put(`/courses/${courseId}`, payload),
  remove: (courseId) => api.delete(`/courses/${courseId}`),
};

export const chapterAPI = {
  list: (courseId) => api.get(`/chapters/course/${courseId}`),
  create: (courseId, payload) => api.post(`/chapters/course/${courseId}`, payload),
  update: (chapterId, payload) => api.put(`/chapters/${chapterId}`, payload),
  remove: (chapterId) => api.delete(`/chapters/${chapterId}`),
};

export const lessonAdminAPI = {
  list: (courseSlug) => api.get(`/lessons/course/${courseSlug}`),
  create: (courseId, payload) => api.post(`/lessons/course/${courseId}`, payload),
  update: (lessonId, payload) => api.put(`/lessons/${lessonId}`, payload),
  remove: (lessonId) => api.delete(`/lessons/${lessonId}`),
};

export const progressAPI = {
  list: () => api.get('/progress'),
  completeLesson: (lessonId) => api.post(`/progress/lessons/${lessonId}/complete`),
  heartbeat: (lessonId, action = 'heartbeat') => api.post(`/progress/lessons/${lessonId}/time`, { action }),
};

export const lessonAPI = {
  list: (courseId) => api.get(`/lessons/course/${courseId}`),
  get: (lessonId) => api.get(`/lessons/${lessonId}`),
  videos: (lessonId) => api.get(`/videos/lesson/${lessonId}`),
};

export const videoAPI = {
  list: (params) => api.get('/videos', { params }),
  create: (payload) => api.post('/videos', payload),
  update: (videoId, payload) => api.put(`/videos/${videoId}`, payload),
  remove: (videoId) => api.delete(`/videos/${videoId}`),
};

export const adminAPI = {
  statistics: () => api.get('/admin/statistics'),
  users: (params) => api.get('/admin/users', { params }),
  user: (userId) => api.get(`/admin/users/${userId}`),
  updateUser: (userId, payload) => api.patch(`/admin/users/${userId}`, payload),
  updateRole: (userId, role) => api.patch(`/admin/users/${userId}/role`, { role }),
  updateStatus: (userId, status) => api.patch(`/admin/users/${userId}/status`, { status }),
  deleteUser: (userId) => api.delete(`/admin/users/${userId}`),
  submissions: (params) => api.get('/admin/submissions', { params }),
  submission: (submissionId) => api.get(`/admin/submissions/${submissionId}`),
  gradeSubmission: (submissionId, payload) => api.patch(`/admin/submissions/${submissionId}/grade`, payload),
};

export const practiceAPI = {
  list: (params) => api.get('/practices', { params }),
  get: (practiceId) => api.get(`/practices/${practiceId}`),
  create: (payload) => api.post('/practices', payload),
  update: (practiceId, payload) => api.put(`/practices/${practiceId}`, payload),
  remove: (practiceId) => api.delete(`/practices/${practiceId}`),
  submit: (practiceId, answers) => api.post(`/practices/${practiceId}/submit`, { answers }),
  mySubmissions: () => api.get('/practices/submissions/me'),
};

export default api;