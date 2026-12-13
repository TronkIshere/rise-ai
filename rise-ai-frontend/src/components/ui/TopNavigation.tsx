import { Link } from 'react-router';
import { SectionLink } from './SectionLink';

const sections = [
  ['categories', 'Khám phá'],
  ['campaigns', 'Chiến dịch'],
  ['story', 'Câu chuyện'],
  ['milestones', 'Tiến độ'],
  ['transparency', 'Minh bạch'],
] as const;

export function TopNavigation({ site = false, showLogin = false }: { site?: boolean; showLogin?: boolean }) {
  const brand = <><span className="mark"><svg aria-hidden="true"><use href="#i-leaf" /></svg></span>{' '}<b>Riser <span>AI</span></b></>;
  const searchIcon = <svg aria-hidden="true"><use href="#i-search" /></svg>;
  const explore = <>Khám phá chiến dịch <span>↗</span></>;

  return <nav className="site-nav content" aria-label="Điều hướng chính">
    {site
      ? <Link to="/" className="wordmark" aria-label="Riser AI — Trang chủ">{brand}</Link>
      : <a className="wordmark" href="#top" aria-label="Riser AI về đầu trang">{brand}</a>}
    <div className="nav-links">
      {sections.map(([target, label]) => {
        if (target === 'campaigns') return <Link key={target} to="/campaigns">{label}</Link>;
        if (target === 'transparency') return <Link key={target} to="/transparency">{label}</Link>;
        return site
          ? <SectionLink key={target} path="/" target={target}>{label}</SectionLink>
          : <a key={target} href={'#' + target}>{label}</a>;
      })}
    </div>
    <div className="nav-actions">
      <SectionLink path="/campaigns" target="search" className="nav-search" label="Tìm chiến dịch">{searchIcon}</SectionLink>
      <Link className="nav-cta" to="/campaigns">{explore}</Link>
      {showLogin ? <Link className="desktop-shell-login-link" to="/login">Đăng nhập</Link> : null}
    </div>
  </nav>;
}
