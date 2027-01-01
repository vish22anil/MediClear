import { expect, it } from 'vitest';
import { authErrorMessage } from '../src/lib/authErrors';

it('does not reveal whether an email has an account', () => {
  const messages = ['auth/user-not-found', 'auth/wrong-password', 'auth/invalid-credential'].map((code) =>
    authErrorMessage({ code })
  );
  expect(new Set(messages).size).toBe(1);
});

it('stays quiet when the user closes the Google window', () => {
  expect(authErrorMessage({ code: 'auth/popup-closed-by-user' })).toBe('');
  expect(authErrorMessage(new Error('anything'))).toMatch(/try again/);
});
