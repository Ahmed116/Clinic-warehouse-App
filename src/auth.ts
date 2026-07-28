export const getAuthHeaders = (userName: string, userRole: string) => ({
  'Content-Type': 'application/json',
  'x-user-name': userName || 'Anonymous',
  'x-user-role': userRole || 'Admin',
});
