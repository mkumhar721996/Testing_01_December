import { apiFetch } from './client';

export type Me = { id: number; name: string; email: string; emailVerified: boolean; role: string };

const post = (path: string, body: unknown) =>
  apiFetch(`/api/auth/${path}`, { method: 'POST', body: body ?? {} });

export const register = (name: string, email: string, password: string) =>
  post('register', { name, email, password });
export const login = (email: string, password: string) => post('login', { email, password });
export const getMe = () => apiFetch<Me>('/api/auth/me');
export const verifyEmail = (token: string) => post('verify-email', { token });
export const resendVerification = (body: { email?: string; token?: string }) =>
  post('verification/resend', body);
export const forgotPassword = (email: string) => post('password/forgot', { email });
export const checkResetToken = (token: string) =>
  apiFetch(`/api/auth/password/reset/check?${new URLSearchParams({ token })}`);
export const resetPassword = (token: string, password: string) =>
  post('password/reset', { token, password });
