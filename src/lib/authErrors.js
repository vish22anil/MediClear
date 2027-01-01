const MESSAGES = {
  'auth/invalid-credential': 'That email or password is not right.',
  'auth/wrong-password': 'That email or password is not right.',
  'auth/user-not-found': 'That email or password is not right.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/email-already-in-use': 'This email already has an account. Try signing in.',
  'auth/weak-password': 'Please choose a longer password.',
  'auth/password-does-not-meet-requirements': 'Please choose a stronger password.',
  'auth/too-many-requests': 'Too many tries. Please wait a few minutes.',
  'auth/network-request-failed': 'Could not connect. Check your internet and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
};

const CLOSED_BY_USER = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

export function authErrorMessage(error) {
  if (CLOSED_BY_USER.includes(error?.code)) return '';
  return MESSAGES[error?.code] || 'Something went wrong. Please try again.';
}
