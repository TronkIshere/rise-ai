import { lazy, Suspense, type ReactElement } from 'react';
import { PageTitle } from '@/lib/PageTitle';
import { createBrowserRouter } from 'react-router';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { SiteShell } from '@/components/layout/SiteShell';
import { RequireAuth } from '@/auth/RequireAuth';
import { RequireRole } from '@/auth/RequireRole';
import { ContributePage } from '@/pages/ContributePage';
import { DonorDashboardPage } from '@/pages/DonorDashboardPage';
import { DisputeThreadPage } from '@/pages/DisputeThreadPage';
import { CreatorDashboardPage } from '@/pages/CreatorDashboardPage';
import { CreatorCampaignEditorPage } from '@/pages/CreatorCampaignEditorPage';
import { CreatorCampaignPage } from '@/pages/CreatorCampaignPage';
import { AdminDashboardPage } from '@/pages/AdminDashboardPage';
import { AdminReviewPage } from '@/pages/AdminReviewPage';
import { AdminEscrowPage } from '@/pages/AdminEscrowPage';
import { AdminMonitoringPage } from '@/pages/AdminMonitoringPage';
import { AdminFindingPage } from '@/pages/AdminFindingPage';
import { AdminDeliveryPage } from '@/pages/AdminDeliveryPage';
import { AdminAuditPage } from '@/pages/AdminAuditPage';
import { HomePage } from '@/pages/HomePage';
import { CampaignsPage } from '@/pages/CampaignsPage';
import { CampaignDetailPage } from '@/pages/CampaignDetailPage';
import { LoginPage } from '@/pages/LoginPage';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { TransparencyPage } from '@/pages/TransparencyPage';

// The signing page is the only one that needs the Solana library, so it loads on demand.
const IndependentSigningPage = lazy(() => import('@/pages/IndependentSigningPage'));

function page(name: string, content: ReactElement) {
  return <><PageTitle name={name} />{content}</>;
}

export const router = createBrowserRouter([
  // B2 owns its approved header and footer. Other routes retain SiteShell.
  { path: '/', element: page('Trang chủ', <HomePage />) },
  // Campaign Discovery owns the approved Desktop 1440 header/footer, as Homepage B2 does.
  { path: '/campaigns', element: page('Khám phá chiến dịch', <CampaignsPage />) },
  {
    element: <SiteShell />,
    children: [
      { path: '/transparency', handle: { desktopShell: 'all' }, element: page('Minh bạch và đối chiếu', <TransparencyPage />) },
      { path: '/independent-signing', handle: { desktopShell: 'all' }, element: page('Ký độc lập', <Suspense fallback={<StatusMessage title="Đang tải trang ký…" />}><IndependentSigningPage /></Suspense>) },
      { path: '/campaigns/:slug', handle: { desktopShell: 'all' }, element: page('Chi tiết chiến dịch', <CampaignDetailPage />) },
      { path: '/login', handle: { desktopShell: 'all', footer: false }, element: page('Đăng nhập', <LoginPage />) },
      { path: '/campaigns/:slug/contribute', element: <RequireAuth><RequireRole role="DONOR">{page('Đóng góp mô phỏng', <ContributePage />)}</RequireRole></RequireAuth> },
      { path: '/donor', element: <RequireAuth><RequireRole role="DONOR">{page('Đóng góp của tôi', <DonorDashboardPage />)}</RequireRole></RequireAuth> },
      { path: '/donor/disputes/:id', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="DONOR">{page('Trao đổi tranh chấp', <DisputeThreadPage />)}</RequireRole></RequireAuth> },
      { path: '/creator', element: <RequireAuth><RequireRole role="CAMPAIGN_CREATOR">{page('Quản lý dự án', <CreatorDashboardPage />)}</RequireRole></RequireAuth> },
      { path: '/creator/campaigns/new', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="CAMPAIGN_CREATOR">{page('Tạo chiến dịch', <CreatorCampaignEditorPage />)}</RequireRole></RequireAuth> },
      { path: '/creator/campaigns/:id/edit', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="CAMPAIGN_CREATOR">{page('Chỉnh sửa chiến dịch', <CreatorCampaignEditorPage />)}</RequireRole></RequireAuth> },
      { path: '/creator/campaigns/:id', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="CAMPAIGN_CREATOR">{page('Quản lý chiến dịch', <CreatorCampaignPage />)}</RequireRole></RequireAuth> },
      { path: '/admin', element: <RequireAuth><RequireRole role="ADMIN">{page('Trung tâm xét duyệt', <AdminDashboardPage />)}</RequireRole></RequireAuth> },
      { path: '/admin/review/:kind/:id', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="ADMIN">{page('Chi tiết xét duyệt', <AdminReviewPage />)}</RequireRole></RequireAuth> },
      { path: '/admin/escrow', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="ADMIN">{page('Đối soát ký quỹ', <AdminEscrowPage />)}</RequireRole></RequireAuth> },
      { path: '/admin/monitoring', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="ADMIN">{page('Giám sát', <AdminMonitoringPage />)}</RequireRole></RequireAuth> },
      { path: '/admin/monitoring/findings/:id', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="ADMIN">{page('Chi tiết phát hiện', <AdminFindingPage />)}</RequireRole></RequireAuth> },
      { path: '/admin/monitoring/delivery', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="ADMIN">{page('Theo dõi gửi thông báo', <AdminDeliveryPage />)}</RequireRole></RequireAuth> },
      { path: '/admin/audit', handle: { desktopShell: 'all', footer: false }, element: <RequireAuth><RequireRole role="ADMIN">{page('Nhật ký hoạt động', <AdminAuditPage />)}</RequireRole></RequireAuth> },
      { path: '/workspace', handle: { desktopShell: 'admin', paperFooter: false }, element: <RequireAuth>{page('Khu vực cá nhân', <WorkspacePage />)}</RequireAuth> },
    ],
  },
  { path: '*', element: page('404 · Không tìm thấy trang', <NotFoundPage />) },
]);
