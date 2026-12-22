import { Link } from 'react-router';
import { SectionLink } from './SectionLink';

export function FooterAccountLinks({ signedIn }: { signedIn: boolean }) {
  return <>
    {!signedIn && <Link to="/login">Đăng nhập</Link>}
    <Link to="/workspace">Khu vực cá nhân</Link>
    {!signedIn && <small>Cần có phiên đăng nhập<br />và quyền hợp lệ.</small>}
  </>;
}

export function SiteFooter({ site = false, signedIn }: { site?: boolean; signedIn: boolean }) {
  const wordmark = <><span className="mark"><svg aria-hidden="true"><use href="#i-leaf" /></svg></span><b>Rise <span>AI</span></b></>;
  const transparency = <>Hiểu cách đọc trạng thái <svg aria-hidden="true"><use href="#i-arrow" /></svg></>;
  return (
    <>
<footer className="footer" id="footer"><svg className="footer-crest" viewBox="0 0 1440 104" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path className="footer-crest-lip" d="M0 57C140 11 240 28 347 47S605 65 721 35S1000 19 1126 45S1319 66 1440 29V104H0Z"></path><path className="footer-crest-main" d="M0 69C140 23 240 40 347 59S605 77 721 47S1000 31 1126 57S1319 78 1440 41V104H0Z"></path></svg><svg className="footer-hill" viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 137C188 23 349 123 504 75S796 34 945 92s311-80 495-29v97H0Z" fill="var(--paper-art-043)"></path><path d="M0 154C208 83 361 177 537 129s293-33 462-1 277-34 441-48v80H0Z" fill="var(--paper-art-044)"></path></svg><div className="content footer-content"><div className="footer-brand">{site ? <Link className="wordmark" to="/">{wordmark}</Link> : <a className="wordmark" href="#top">{wordmark}</a>}<p>{"Khám phá các sáng kiến cộng đồng và theo dõi từng cột mốc thực hiện."}</p><span className="footer-caption">{"Từ thiện minh bạch cùng Rise AI"}</span></div><div className="footer-column"><h2>{"Khám phá"}</h2>{site ? <Link to="/">Trang chủ</Link> : <a href="#top">Trang chủ</a>}<Link to="/campaigns">{"Tất cả chiến dịch"}</Link>{site ? <SectionLink path="/" target="journey">Cách hoạt động</SectionLink> : <a href="#journey">Cách hoạt động</a>}</div><div className="footer-column"><h2>{"Tài khoản"}</h2><FooterAccountLinks signedIn={signedIn} /></div><div className="footer-disclaimer"><span className="footer-warning">{"BẢN TRÌNH DIỄN MÔ PHỎNG"}</span><p>{"Không nhận hoặc chuyển tiền thật. AI chỉ đưa cảnh báo tham khảo; con người có thẩm quyền xét duyệt và quyết định."}</p><Link to="/transparency">{transparency}</Link></div></div><div className="content footer-bottom"><span>© 2026 Rise AI</span><span>{site ? "Giao dịch trên Rise AI là mô phỏng" : "Ảnh minh họa không phải là minh chứng chiến dịch"}</span><a href="#top">{"Về đầu trang ↑"}</a></div></footer>
    </>
  );
}
