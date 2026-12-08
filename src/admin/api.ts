export interface AdminStaffUser {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  permissions: string[];
  is_active: number;
  last_login_at: string | null;
}

export class AdminApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function adminFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`/api/admin${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AdminApiError(
      (data as any)?.error || `Erreur HTTP ${res.status}`,
      res.status,
      (data as any)?.code
    );
  }
  return data as T;
}

export function canDo(user: AdminStaffUser | null, permission: string): boolean {
  if (!user) return false;
  if (user.role === 'super_admin') return true;
  return user.permissions.includes(permission);
}
