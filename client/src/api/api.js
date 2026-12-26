import axios from 'axios';

const baseURL = import.meta.env?.VITE_API_BASE_URL || '/api';

// In-memory access token storage (session is restored on refresh via httpOnly cookie).
let accessToken = null;
let onAuthRefreshed = null;
let onAuthFailed = null;
let activeRefreshPromise = null;

export const setAccessToken = (token) => {
  accessToken = token || null;
};

export const getAccessToken = () => accessToken;

export const registerAuthCallbacks = ({ refreshed, failed }) => {
  onAuthRefreshed = refreshed;
  onAuthFailed = failed;
};

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    if (accessToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const extractErrorMessage = (error) => {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Unable to connect to server. Please check your connection.';
  }
  return error.message || 'Something went wrong. Please try again.';
};

export const normalizeApiError = (error) => {
  if (error?.status !== undefined && error?.isNetworkError !== undefined) {
    return error;
  }
  const normalized = new Error(extractErrorMessage(error));
  normalized.status = error.response?.status || 0;
  normalized.isNetworkError = error.code === 'ERR_NETWORK';
  return normalized;
};

/**
 * Single-flight refresh: all concurrent callers (StrictMode double-mount,
 * 401 response interceptor queue, etc.) share one in-progress /auth/refresh request.
 */
export const executeSingleFlightRefresh = () => {
  if (!activeRefreshPromise) {
    activeRefreshPromise = api
      .post('/auth/refresh')
      .then((response) => {
        const payload = response.data?.data;
        if (!payload?.token) {
          throw new Error('Refresh failed');
        }
        setAccessToken(payload.token);
        if (onAuthRefreshed) {
          onAuthRefreshed({ user: payload.user, token: payload.token });
        }
        return payload;
      })
      .catch((refreshError) => {
        setAccessToken(null);
        if (onAuthFailed) {
          onAuthFailed();
        }
        throw normalizeApiError(refreshError);
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const url = originalRequest?.url || '';

    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/signup') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout');

    if (status === 401 && !originalRequest?._retry && !isAuthRoute) {
      originalRequest._retry = true;
      try {
        const payload = await executeSingleFlightRefresh();
        originalRequest.headers.Authorization = `Bearer ${payload.token}`;
        return api(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(normalizeApiError(error));
  }
);

export default api;
