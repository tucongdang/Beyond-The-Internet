export function getStoredAdminToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (
      sessionStorage.getItem('BTI2026_ADMIN_TOKEN') ||
      localStorage.getItem('BTI2026_ADMIN_TOKEN') ||
      ''
    );
  } catch {
    return '';
  }
}

export function getAdminJsonHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getStoredAdminToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}
