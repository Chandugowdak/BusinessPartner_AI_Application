import apiClient from './axiosInstance';

export const loginUser = async (payload) => {
  const response = await apiClient.post('/user/login', payload);
  return response.data;
};

export const getAdminBootstrapStatus = async () => {
  const response = await apiClient.get('/user/admin-bootstrap-status');
  return response.data;
};

export const getCurrentUser = async () => {
  const response = await apiClient.get('/user/me');
  return response.data.user;
};

export const getManagedUsers = async () => {
  const response = await apiClient.get('/user/admin/users');
  return response.data.users;
};

export const getUserRolePermissions = async () => {
  const response = await apiClient.get('/user/admin/role-permissions');
  return response.data.permissions;
};

export const updateUserRolePermissions = async (permissions) => {
  const response = await apiClient.put('/user/admin/role-permissions', { permissions });
  return response.data;
};

export const createManagedAdmin = async (payload) => {
  const response = await apiClient.post('/user/admin/users', payload);
  return response.data;
};

export const deleteManagedUser = async (userId) => {
  const response = await apiClient.delete(`/user/admin/users/${userId}`);
  return response.data;
};

export const updateUser = async (userId, payload) => {
  const response = await apiClient.put(`/user/update/${userId}`, payload);
  return response.data;
};

export const getUsers = async (params) => {
  const response = await apiClient.get('/user/users', { params });
  return response.data;
};

export const getConnections = async () => {
  const response = await apiClient.get('/connections');
  return response.data;
};

export const getConnectionRequests = async () => {
  const response = await apiClient.get('/connections/requests');
  return response.data;
};

export const sendConnectionRequest = async (userId) => {
  const response = await apiClient.post(`/connections/request/${userId}`);
  return response.data;
};

export const acceptConnection = async (connectionId) => {
  const response = await apiClient.patch(`/connections/${connectionId}/accept`);
  return response.data;
};

export const rejectConnection = async (connectionId) => {
  const response = await apiClient.patch(`/connections/${connectionId}/reject`);
  return response.data;
};

export const cancelConnectionRequest = async (connectionId) => {
  const response = await apiClient.patch(`/connections/${connectionId}/cancel`);
  return response.data;
};

export const getNotifications = async () => {
  const response = await apiClient.get('/notifications');
  return response.data;
};

export const markNotificationsRead = async () => {
  const response = await apiClient.patch('/notifications/read');
  return response.data;
};

export const deleteNotification = async (notificationId) => {
  const response = await apiClient.delete(`/notifications/${notificationId}`);
  return response.data;
};

export const deleteAllNotifications = async () => {
  const response = await apiClient.delete('/notifications');
  return response.data;
};

export const getConversation = async (connectionId) => {
  const response = await apiClient.get(`/connections/${connectionId}/messages`);
  return response.data;
};

export const sendMessage = async (connectionId, body) => {
  const response = await apiClient.post(`/connections/${connectionId}/messages`, { body });
  return response.data;
};

export const registerUser = async (payload) => {
  const formattedPayload = {
    ...payload,
    confirmPassword: payload.confirmPassword ?? payload.confirm,
  };

  delete formattedPayload.confirm;

  const response = await apiClient.post('/user/register', formattedPayload);
  return response.data;
};

export const forgotPassword = async (email) => {
  const response = await apiClient.post('/user/forgot-password', { email });
  return response.data;
};

export const resetPassword = async (token, password) => {
  const response = await apiClient.post('/user/reset-password', { token, password });
  return response.data;
};
