// Helpers for turning Axios errors into something the UI can show.
// The backend error body is: { status, error, message, path, fieldErrors? }

export function getStatus(error) {
  return error?.response?.status ?? null;
}

export function getErrorMessage(error, fallback = 'Something went wrong. Try again.') {
  if (!error) return fallback;
  const data = error.response?.data;
  if (data && typeof data.message === 'string' && data.message.trim()) return data.message;
  if (error.response == null && error.message === 'Network Error') {
    return 'Cannot reach the server. Check your connection.';
  }
  return fallback;
}

export function getFieldErrors(error) {
  const fieldErrors = error?.response?.data?.fieldErrors;
  return fieldErrors && typeof fieldErrors === 'object' ? fieldErrors : {};
}
