import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { UserRole } from '@/api/contracts';
import { PageTitle } from '@/lib/PageTitle';
import { useAuth } from './auth-context';

const roleNames: Record<UserRole, string> = {
  ADMIN: 'quản trị viên',
  CAMPAIGN_CREATOR: 'người tạo chiến dịch',
  DONOR: 'người đóng góp',
};

export function RequireRole({ role, children }: { role: UserRole; children: ReactNode }) {
  const { user } = useAuth();
  if (!user?.roles?.includes(role)) return <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
    <PageTitle name="Không có quyền truy cập" />
    <h1 className="text-2xl font-bold text-brand-ink">Tài khoản không có quyền truy cập</h1>
    <p className="mt-3 text-sm text-muted">Chức năng này dành cho {roleNames[role]}. Vui lòng trở về khu vực cá nhân để chọn chức năng phù hợp.</p>
    <Link className="mt-6 inline-block text-sm font-semibold text-brand underline" to="/workspace">Trở về không gian cá nhân</Link>
  </div>;
  return <>{children}</>;
}
