import { Building2, HandHeart, HeartHandshake, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Container } from './Container';

export function SiteShell() {
  const { user, logout } = useAuth();
  const [warning, setWarning] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const isHome = location.pathname === '/';

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isHome) return;
    const handleScroll = () => {
      setScrolled(window.scrollY > 60);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isHome]);

  return (
    <div className={`flex min-h-screen flex-col text-copy ${isHome ? 'bg-cb-ivory' : 'bg-canvas'}`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-surface focus:p-3 focus:text-brand"
      >
        Bỏ qua điều hướng
      </a>

      {isHome ? (
        <>
          <div className="border-b border-cb-border bg-cb-soft py-2 text-xs text-cb-ink" role="note" aria-label="Thông báo môi trường mô phỏng">
            <div className="cb-wrap flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-cb-lime px-2.5 py-0.5 text-[11px] font-bold text-cb-ink">
                  Mô phỏng
                </span>
                Rise AI là môi trường mô phỏng. Không tiếp nhận hoặc chuyển tiền thật.
              </span>
              <span className="text-cb-muted">Bản mô phỏng minh bạch · Không có luồng hoạt động giả</span>
            </div>
          </div>

          <header className="sticky top-0 z-40 border-b border-cb-border bg-cb-ivory py-2.5 transition-all duration-200">
            <div className="cb-wrap">
              <div
                className={`flex items-center justify-between gap-4 rounded-full bg-cb-forest text-white shadow-md transition-all duration-200 ${
                  scrolled ? 'min-h-[46px] px-4 py-1.5' : 'min-h-[54px] px-5 py-2.5'
                }`}
              >
                <Link to="/" className="flex items-center gap-2.5" aria-label="Rise AI — Cộng đồng đồng hành, trang chủ" onClick={() => setMenuOpen(false)}>
                  <span className="flex size-8 items-center justify-center rounded-full bg-cb-lime text-sm font-extrabold text-cb-ink">
                    R
                  </span>
                  <span>
                    <strong className="block text-base font-extrabold leading-tight tracking-tight text-white">Rise AI</strong>
                    <span className="block text-[9px] font-bold tracking-wider text-cb-lime uppercase">Cộng đồng đồng hành</span>
                  </span>
                </Link>

                <nav className="hidden items-center gap-1 text-sm font-semibold lg:flex" aria-label="Điều hướng chính">
                  <NavLink
                    to="/"
                    end
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `inline-flex min-h-9 items-center rounded-full px-3.5 py-1 transition-colors ${
                        isActive ? 'bg-cb-lime font-bold text-cb-ink' : 'text-white/90 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    Trang chủ
                  </NavLink>
                  <NavLink
                    to="/campaigns"
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `inline-flex min-h-9 items-center rounded-full px-3.5 py-1 transition-colors ${
                        isActive ? 'bg-cb-lime font-bold text-cb-ink' : 'text-white/90 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    Chiến dịch
                  </NavLink>
                  <a
                    href="#how"
                    className="inline-flex min-h-9 items-center rounded-full px-3.5 py-1 text-white/90 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    Cách hoạt động
                  </a>
                  {user?.roles?.includes('DONOR') ? (
                    <NavLink
                      to="/donor"
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1 transition-colors ${
                          isActive ? 'bg-cb-lime font-bold text-cb-ink' : 'text-white/90 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <HandHeart size={15} aria-hidden="true" />
                      Đóng góp của tôi
                    </NavLink>
                  ) : null}
                  {user?.roles?.includes('CAMPAIGN_CREATOR') ? (
                    <NavLink
                      to="/creator"
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1 transition-colors ${
                          isActive ? 'bg-cb-lime font-bold text-cb-ink' : 'text-white/90 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Building2 size={15} aria-hidden="true" /> Quản lý dự án
                    </NavLink>
                  ) : null}
                  {user?.roles?.includes('ADMIN') ? (
                    <NavLink
                      to="/admin"
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1 transition-colors ${
                          isActive ? 'bg-cb-lime font-bold text-cb-ink' : 'text-white/90 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <ShieldCheck size={15} aria-hidden="true" /> Quản trị
                    </NavLink>
                  ) : null}
                  {user ? (
                    <NavLink
                      to="/workspace"
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `inline-flex min-h-9 items-center rounded-full px-3.5 py-1 transition-colors ${
                          isActive ? 'bg-cb-lime font-bold text-cb-ink' : 'text-white/90 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      Cá nhân
                    </NavLink>
                  ) : null}
                </nav>

                <div className="flex items-center gap-2">
                  {user ? (
                    <Button
                      variant="outline"
                      className="min-h-9 rounded-full border-white/30 text-xs text-white hover:bg-white/10"
                      onClick={() => {
                        setMenuOpen(false);
                        void logout().catch(() => setWarning('Đã kết thúc phiên trên máy nhưng chưa xác minh thu hồi phiên ở Backend.'));
                      }}
                    >
                      <LogOut size={14} aria-hidden="true" /> Đăng xuất
                    </Button>
                  ) : (
                    <Link
                      to="/login"
                      onClick={() => setMenuOpen(false)}
                      className="inline-flex min-h-9 items-center justify-center rounded-full bg-cb-lime px-4 py-1 text-xs font-bold text-cb-ink transition-transform hover:scale-[1.02] hover:bg-cb-lime-hover"
                    >
                      Đăng nhập
                    </Link>
                  )}

                  <button
                    type="button"
                    className="flex min-h-9 min-w-9 items-center justify-center rounded-full bg-cb-lime text-cb-ink lg:hidden"
                    aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
                    aria-expanded={menuOpen}
                    aria-controls="home-mobile-menu"
                    onClick={() => setMenuOpen(!menuOpen)}
                  >
                    <Menu size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {menuOpen ? (
                <nav
                  id="home-mobile-menu"
                  className="mt-2 flex flex-col gap-2 rounded-2xl bg-cb-forest p-4 text-white shadow-xl lg:hidden"
                  aria-label="Điều hướng trên điện thoại"
                >
                  <NavLink to="/" end onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-semibold hover:bg-white/10">
                    Trang chủ
                  </NavLink>
                  <NavLink to="/campaigns" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-semibold hover:bg-white/10">
                    Chiến dịch
                  </NavLink>
                  <a href="#how" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-semibold hover:bg-white/10">
                    Cách hoạt động
                  </a>
                  {user?.roles?.includes('DONOR') ? (
                    <NavLink to="/donor" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-semibold hover:bg-white/10">
                      Đóng góp của tôi
                    </NavLink>
                  ) : null}
                  {user?.roles?.includes('CAMPAIGN_CREATOR') ? (
                    <NavLink to="/creator" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-semibold hover:bg-white/10">
                      Quản lý dự án
                    </NavLink>
                  ) : null}
                  {user?.roles?.includes('ADMIN') ? (
                    <NavLink to="/admin" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-semibold hover:bg-white/10">
                      Quản trị
                    </NavLink>
                  ) : null}
                  {user ? (
                    <NavLink to="/workspace" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-2 text-sm font-semibold hover:bg-white/10">
                      Cá nhân
                    </NavLink>
                  ) : (
                    <Link to="/login" onClick={() => setMenuOpen(false)} className="mt-2 inline-flex min-h-10 items-center justify-center rounded-xl bg-cb-lime px-4 text-sm font-bold text-cb-ink">
                      Đăng nhập
                    </Link>
                  )}
                </nav>
              ) : null}
            </div>
          </header>
        </>
      ) : (
        <>
          <div className="border-b border-brand/10 bg-soft-mint px-4 py-2 text-center text-xs font-medium text-brand-ink">
            Rise AI là môi trường mô phỏng. Không tiếp nhận hoặc chuyển tiền thật.
          </div>
          <header className="sticky top-0 z-40 border-b border-border bg-surface">
            <Container className="flex min-h-18 items-center justify-between gap-4 py-3">
              <Link to="/" className="flex items-center gap-2.5" aria-label="Rise AI — trang chủ" onClick={() => setMenuOpen(false)}>
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-white">
                  <HeartHandshake size={23} aria-hidden="true" />
                </span>
                <span>
                  <strong className="block text-lg font-extrabold leading-5 text-brand-ink">Rise AI</strong>
                  <span className="block text-[10px] font-medium tracking-wide text-muted">TỪ THIỆN MINH BẠCH</span>
                </span>
              </Link>
              <button
                type="button"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border text-brand lg:hidden"
                aria-label={menuOpen ? 'Đóng điều hướng' : 'Mở điều hướng'}
                aria-expanded={menuOpen}
                aria-controls="site-menu"
                onClick={() => setMenuOpen(!menuOpen)}
              >
                <Menu size={21} aria-hidden="true" />
              </button>
              <nav
                id="site-menu"
                className={
                  (menuOpen ? 'flex ' : 'hidden ') +
                  'absolute left-0 right-0 top-full flex-col gap-3 border-b border-border bg-surface p-4 shadow-lg lg:static lg:flex lg:flex-row lg:items-center lg:gap-7 lg:border-0 lg:p-0 lg:shadow-none'
                }
                aria-label="Điều hướng chính"
              >
                <NavLink to="/" end onClick={() => setMenuOpen(false)} className={({ isActive }) => 'inline-flex min-h-11 items-center text-sm font-semibold hover:text-brand ' + (isActive ? 'text-brand' : 'text-copy')}>
                  Trang chủ
                </NavLink>
                <NavLink to="/campaigns" onClick={() => setMenuOpen(false)} className={({ isActive }) => 'inline-flex min-h-11 items-center text-sm font-semibold hover:text-brand ' + (isActive ? 'text-brand' : 'text-copy')}>
                  Chiến dịch
                </NavLink>
                {user?.roles?.includes('DONOR') ? (
                  <NavLink to="/donor" onClick={() => setMenuOpen(false)} className={({ isActive }) => 'inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:text-brand ' + (isActive ? 'text-brand' : 'text-copy')}>
                    <HandHeart size={16} aria-hidden="true" />
                    Đóng góp của tôi
                  </NavLink>
                ) : null}
                {user?.roles?.includes('CAMPAIGN_CREATOR') ? (
                  <NavLink to="/creator" onClick={() => setMenuOpen(false)} className={({ isActive }) => 'inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:text-brand ' + (isActive ? 'text-brand' : 'text-copy')}>
                    <Building2 size={16} aria-hidden="true" /> Quản lý dự án
                  </NavLink>
                ) : null}
                {user?.roles?.includes('ADMIN') ? (
                  <NavLink to="/admin" onClick={() => setMenuOpen(false)} className={({ isActive }) => 'inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:text-brand ' + (isActive ? 'text-brand' : 'text-copy')}>
                    <ShieldCheck size={16} aria-hidden="true" /> Quản trị
                  </NavLink>
                ) : null}
                {user ? (
                  <NavLink to="/workspace" onClick={() => setMenuOpen(false)} className={({ isActive }) => 'inline-flex min-h-11 items-center text-sm font-semibold hover:text-brand ' + (isActive ? 'text-brand' : 'text-copy')}>
                    Cá nhân
                  </NavLink>
                ) : (
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover">
                    Đăng nhập
                  </Link>
                )}
                {user ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setMenuOpen(false);
                      void logout().catch(() => setWarning('Đã kết thúc phiên trên máy nhưng chưa xác minh thu hồi phiên ở Backend.'));
                    }}
                  >
                    <LogOut size={16} aria-hidden="true" /> Đăng xuất
                  </Button>
                ) : null}
              </nav>
            </Container>
          </header>
        </>
      )}

      {warning ? (
        <Container className="py-3">
          <p role="alert" className="text-sm text-warning">
            {warning}
          </p>
        </Container>
      ) : null}

      <main id="main-content" className="grow">
        <Outlet />
      </main>

      {isHome ? (
        <footer className="mt-8 rounded-t-[32px] border-t border-cb-border bg-cb-forest text-cb-ivory">
          <div className="cb-wrap py-10 sm:py-12">
            <div className="flex flex-wrap items-center justify-between gap-6 border-b border-white/15 pb-8">
              <div>
                <p className="text-xl font-bold tracking-tight text-white">Rise AI · Cộng đồng đồng hành</p>
                <p className="mt-2 max-w-xl text-sm leading-6 text-white/80">
                  Không gian khám phá các sáng kiến cộng đồng và cùng theo dõi từng cột mốc được công bố.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/campaigns" className="cb-btn-lime">
                  Tìm hành trình phù hợp
                </Link>
              </div>
            </div>
            <div className="mt-6 flex flex-col gap-1.5 text-xs text-white/70">
              <p>Rise AI là môi trường mô phỏng nội bộ. Không tiếp nhận hoặc chuyển tiền thật.</p>
              <p>Mọi khoản đóng góp và giải ngân đều được gắn nhãn mô phỏng rõ ràng, không tạo cảm giác thanh toán thương mại điện tử.</p>
              <p>AI chỉ đóng vai trò tham khảo; quyết định cuối cùng thuộc về người quản trị có thẩm quyền.</p>
            </div>
          </div>
        </footer>
      ) : (
        <footer className="border-t border-border bg-brand-ink text-white">
          <Container className="grid gap-8 py-12 sm:grid-cols-[1fr_auto]">
            <div className="max-w-md">
              <Link to="/" className="flex items-center gap-2.5 text-xl font-extrabold">
                <HeartHandshake size={26} aria-hidden="true" /> Rise AI
              </Link>
              <p className="mt-4 text-sm leading-7 text-white/75">Hướng tới hành trình đóng góp có thể theo dõi, đối chiếu và đánh giá công khai.</p>
            </div>
            <div className="flex flex-col items-start gap-3 text-sm font-medium text-white/85">
              <Link to="/campaigns" className="hover:underline">
                Khám phá chiến dịch
              </Link>
              <Link to="/" className="hover:underline">
                Trang chủ
              </Link>
            </div>
            <p className="text-xs leading-6 text-white/65 sm:col-span-2">
              © Rise AI · Mô phỏng nội bộ · Không thanh toán tiền thật · AI chỉ cung cấp cảnh báo hỗ trợ quyết định.
            </p>
          </Container>
        </footer>
      )}
    </div>
  );
}
