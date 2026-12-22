import { Building2, HandHeart, HeartHandshake, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, NavLink, Outlet, useMatches } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { SiteFooter } from '@/components/ui/SiteFooter';
import { SiteIconSprite } from '@/components/ui/SiteIconSprite';
import { TopNavigation } from '@/components/ui/TopNavigation';
import { useDesktopViewport } from '@/lib/useDesktopViewport';
import { Container } from './Container';

// Shared look of the primary navigation links; `extra` adds layout for links with an icon.
function navLinkClass(extra: string) {
  return ({ isActive }: { isActive: boolean }) => `inline-flex min-h-11 items-center ${extra}text-sm font-semibold hover:text-brand ${isActive ? 'text-brand' : 'text-copy'}`;
}

export function SiteShell() {
  const { user, logout } = useAuth();
  const [warning, setWarning] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const matches = useMatches();
  const layout = matches.at(-1)?.handle as { desktopShell?: 'all' | 'admin'; footer?: false; paperFooter?: false } | undefined;
  const shellMode = layout?.desktopShell;
  const showFooter = layout?.footer !== false;
  const desktop = useDesktopViewport();

  function signOut() {
    setMenuOpen(false);
    void logout().catch(() => setWarning('Đã kết thúc phiên trên máy nhưng chưa xác minh thu hồi phiên ở Backend.'));
  }

  if (desktop && (shellMode === 'all' || (shellMode === 'admin' && user?.roles?.includes('ADMIN')))) {
    return <div className="desktop-shell-shell">
      <div id="top" className="paper-homepage paper-shared-chrome">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:p-3">Bỏ qua điều hướng</a>
        <SiteIconSprite />
        <div className="preview-ribbon" role="note"><span className="ribbon-dot" aria-hidden="true" />Rise AI · Mô phỏng, không tiếp nhận hoặc chuyển tiền thật</div>
        <header className="desktop-shell-header">
          <TopNavigation site showLogin={!user} />
          {user ? <nav className="content desktop-shell-account" aria-label="Điều hướng tài khoản">
            {user.roles?.includes('DONOR') ? <NavLink to="/donor">Đóng góp của tôi</NavLink> : null}
            {user.roles?.includes('CAMPAIGN_CREATOR') ? <NavLink to="/creator">Quản lý dự án</NavLink> : null}
            {user.roles?.includes('ADMIN') ? <NavLink to="/admin">Quản trị</NavLink> : null}
            <NavLink to="/workspace">Cá nhân</NavLink>
            <button type="button" onClick={signOut}><LogOut size={16} aria-hidden="true" /> Đăng xuất</button>
          </nav> : null}
        </header>
      </div>
      {warning ? <Container className="py-3"><p role="alert" className="text-sm text-warning">{warning}</p></Container> : null}
      <main key="route-content" id="main-content" className="desktop-shell-main" tabIndex={-1}><Outlet /></main>
      {showFooter && layout?.paperFooter !== false && <div className="paper-homepage paper-shared-chrome"><SiteFooter site signedIn={Boolean(user)} /></div>}
    </div>;
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-copy">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-surface focus:p-3 focus:text-brand">Bỏ qua điều hướng</a>
      <div className="border-b border-brand/10 bg-soft-mint px-4 py-2 text-center text-xs font-medium text-brand-ink">
        Rise AI là môi trường mô phỏng. Không tiếp nhận hoặc chuyển tiền thật.
      </div>
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-md">
        <Container className="flex min-h-18 items-center justify-between gap-4 py-3">
          <Link to="/" className="flex items-center gap-2.5" aria-label="Rise AI — trang chủ" onClick={() => setMenuOpen(false)}>
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-white"><HeartHandshake size={23} aria-hidden="true"/></span>
            <span><strong className="block text-lg font-extrabold leading-5 text-brand-ink">Rise AI</strong><span className="block text-[10px] font-medium tracking-wide text-muted">TỪ THIỆN MINH BẠCH</span></span>
          </Link>
          <div className="contents"
            onKeyDown={event => {
              if (!menuOpen || event.key !== 'Escape') return;
              event.preventDefault();
              setMenuOpen(false);
              menuButton.current?.focus();
            }}
            onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
            }}
          >
            <button ref={menuButton} type="button" className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border text-brand lg:hidden" aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'} aria-expanded={menuOpen} aria-controls="site-menu" onClick={event => { event.currentTarget.focus(); setMenuOpen(!menuOpen); }}><Menu size={21} aria-hidden="true"/></button>
            <nav id="site-menu" className={(menuOpen ? 'flex ' : 'hidden ') + 'absolute left-0 right-0 top-full flex-col gap-3 border-b border-border bg-surface p-4 shadow-lg lg:static lg:flex lg:flex-row lg:items-center lg:gap-7 lg:border-0 lg:p-0 lg:shadow-none'} aria-label="Điều hướng chính">
              <NavLink to="/" end onClick={() => setMenuOpen(false)} className={navLinkClass('')}>Trang chủ</NavLink>
              <NavLink to="/campaigns" onClick={() => setMenuOpen(false)} className={navLinkClass('')}>Chiến dịch</NavLink>
              <NavLink to="/transparency" onClick={() => setMenuOpen(false)} className={navLinkClass('')}>Đối chiếu on-chain</NavLink>
              {user?.roles?.includes('DONOR') ? <NavLink to="/donor" onClick={() => setMenuOpen(false)} className={navLinkClass('gap-2 ')}><HandHeart size={16} aria-hidden="true" />Đóng góp của tôi</NavLink> : null}
              {user?.roles?.includes('CAMPAIGN_CREATOR') ? <NavLink to="/creator" onClick={() => setMenuOpen(false)} className={navLinkClass('gap-2 ')}><Building2 size={16} aria-hidden="true"/> Quản lý dự án</NavLink> : null}
              {user?.roles?.includes('ADMIN') ? <NavLink to="/admin" onClick={() => setMenuOpen(false)} className={navLinkClass('gap-2 ')}><ShieldCheck size={16} aria-hidden="true"/> Quản trị</NavLink> : null}
              {user ? <NavLink to="/workspace" onClick={() => setMenuOpen(false)} className={navLinkClass('')}>Cá nhân</NavLink> : <Link to="/login" onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover">Đăng nhập</Link>}
              {user ? <Button variant="outline" onClick={signOut}>
                <LogOut size={16} aria-hidden="true"/> Đăng xuất
              </Button> : null}
            </nav>
          </div>
        </Container>
      </header>
      {warning ? <Container className="py-3"><p role="alert" className="text-sm text-warning">{warning}</p></Container> : null}
      <main key="route-content" id="main-content" className="grow"><Outlet /></main>
      {showFooter && <footer className="border-t border-border bg-brand-ink text-white">
        <Container className="grid gap-8 py-12 sm:grid-cols-[1fr_auto]">
          <div className="max-w-md">
            <Link to="/" className="flex items-center gap-2.5 text-xl font-extrabold"><HeartHandshake size={26} aria-hidden="true"/> Rise AI</Link>
            <p className="mt-4 text-sm leading-7 text-white/75">Hướng tới hành trình đóng góp có thể theo dõi, đối chiếu và đánh giá công khai.</p>
          </div>
          <div className="flex flex-col items-start gap-3 text-sm font-medium text-white/85">
            <Link to="/campaigns" className="hover:underline">Khám phá chiến dịch</Link>
            <Link to="/" className="hover:underline">Trang chủ</Link>
          </div>
          <p className="text-xs leading-6 text-white/65 sm:col-span-2">© Rise AI · Mô phỏng nội bộ · Không thanh toán tiền thật · AI chỉ cung cấp cảnh báo hỗ trợ quyết định.</p>
        </Container>
      </footer>}
    </div>
  );
}
