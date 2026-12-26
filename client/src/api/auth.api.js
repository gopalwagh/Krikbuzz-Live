import api, { executeSingleFlightRefresh } from './api';

export const signupUser = async ({ name, email, password }) => {
  const { data } = await api.post('/auth/signup', { name, email, password });
  return data.data; // { user, token }
};

export const loginUser = async ({ email, password }) => {
  const { data } = await api.post('/auth/login', { email, password });
  return data.data; // { user, token }
};

export const refreshSession = async () => {
  return executeSingleFlightRefresh(); // { user, token }
};

export const logoutUser = async () => {
  const { data } = await api.post('/auth/logout');
  return data.data; // null
};
