import { CoSignerRole } from '@/components/ui/CoSignerRole';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ArrowLeft, Clock3, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  getChainActivity, getChainAnchors, getChainConfig, getChainReserves,
  isFuji, safeSnowtrace, viChain,
} from '@/api/transparency';
import { reserveAttestationView } from '@/lib/reserve-attestation';
import '../components/ui/onchain-views.css';

const REFRESH_MS=30_000;
const short=(text:string|null|undefined)=>text?(text.length>30?text.slice(0,16)+'…'+text.slice(-10):text):'Chưa có dữ liệu';
const date=(value:string|null|undefined)=>value?new Date(value).toLocaleString('vi-VN'):'Chưa có dữ liệu';
const vnd=(amount:number|null|undefined)=>amount==null?'Chưa có dữ liệu':new Intl.NumberFormat('vi-VN').format(amount)+' VND mô phỏng';
const reserveVnd=(amount:number|null|undefined)=>vnd(typeof amount==='number'&&Number.isFinite(amount)?amount:null);
function ReserveNotice({title,detail,unknown=false}:{title:string;detail:string;unknown?:boolean}){
  return <aside className="transparency-art-reserve-notice" data-tone={unknown?'unknown':'warning'} role="status">
    <Clock3 size={23} aria-hidden="true"/><div><strong>{title}</strong><p>{detail}</p></div>
  </aside>;
}
function Explorer({url}:{url:string|null|undefined}){
  const link=safeSnowtrace(url);
  return link?<a className="chain-link" href={link} target="_blank" rel="noopener noreferrer">Xem Snowtrace <ExternalLink size={14} aria-hidden="true"/></a>:null;
}
export function TransparencyPage(){
  const [tokens,setTokens]=useState<(string|null)[]>([null]);
  const token=tokens[tokens.length-1]??null;
  const chain=useQuery({queryKey:['transparency','chain'],queryFn:getChainConfig,refetchInterval:REFRESH_MS});
  const enabled=isFuji(chain.data);
  const anchors=useQuery({queryKey:['transparency','anchors'],queryFn:getChainAnchors,enabled,refetchInterval:REFRESH_MS});
  const reserveEnabled=enabled&&!chain.isError;
  const reserves=useQuery({queryKey:['transparency','reserves'],queryFn:getChainReserves,enabled:reserveEnabled,refetchInterval:REFRESH_MS});
  const reserveView=reserveAttestationView(reserves.status,reserves.data);
  const activity=useQuery({queryKey:['transparency','activity',token],queryFn:()=>getChainActivity(token),enabled,refetchInterval:REFRESH_MS});
  return <div className="chain-public-page transparency-art-scope"><div className="chain-container">
    <Link to="/campaigns" className="chain-link"><ArrowLeft size={15} aria-hidden="true"/> Trở về chiến dịch</Link>
    <header className="chain-public-hero">
      <div className="transparency-art-hero-copy">
      <div className="transparency-art-kicker">✦ 04 / MINH BẠCH VÀ ĐỐI CHIẾU</div>
      <h1>Mỗi dữ liệu,<br/><em>một cơ sở xác minh.</em></h1>
      <p>Tra cứu tình trạng ký quỹ, chứng thực số dư, dấu ghi lịch sử và kết quả đối chiếu. Phân biệt dữ liệu đã xác minh với thông tin chưa khả dụng.</p>
      <span className="chain-badge"><ShieldCheck size={16} aria-hidden="true"/> Chỉ đọc · Không kết nối ví trong ứng dụng</span>
      </div>
      <div className="transparency-art-hero-art"><img src="/page-art/transparency-hero.svg" width="230" height="210" alt="Minh họa sổ ghi chép và khiên xác minh"/></div>
    </header>
    {chain.isPending?<div className="chain-panel transparency-art-state-banner" role="status"><span className="transparency-art-state-icon" aria-hidden="true">▤</span><p>Đang xác minh kết nối chain với Backend…</p></div>:null}
    {chain.isError?<div className="chain-panel chain-error transparency-art-state-banner transparency-art-state-error" role="alert"><span className="transparency-art-state-icon" aria-hidden="true">!</span><div>Không tải được cấu hình chain: {chain.error.message}
      <button type="button" onClick={()=>void chain.refetch()}>Thử lại</button></div></div>:null}
    {chain.data&&!enabled?<div className={'chain-panel transparency-art-state-banner'+(chain.data.onChain?' transparency-art-state-warn':'')} role="status"><span className="transparency-art-state-icon" aria-hidden="true">▤</span><div><h2>Chưa thể công bố dữ liệu Fuji</h2>
      <p>Backend hiện {chain.data.onChain?'không kết nối được Fuji hoặc đang chạy mạng khác':'sử dụng ký quỹ mô phỏng (off-chain)'}. Không tạo dữ liệu blockchain hoặc liên kết Snowtrace giả.</p>
    </div></div>:null}
    <div className="transparency-art-section-label">01—04 / NGUỒN DỮ LIỆU VÀ QUY TẮC</div>
    <div className="chain-public-grid">
      <section className="chain-panel transparency-art-card transparency-art-mint">
        <div className="transparency-art-card-band"><span>01 / PLAN · HỢP ĐỒNG</span><span aria-hidden="true">▧</span></div>
        <div className="transparency-art-card-body"><h2>Trạng thái ký quỹ</h2>
        {!enabled?<div className="transparency-art-infobox"><strong>{chain.isPending?'Đang tải…':chain.isError?'Không thể xác minh Fuji':'Chưa xác minh Fuji'}</strong><p>{chain.isPending?'Đang xác minh kết nối chain với Backend…':chain.isError?'Không tải được cấu hình chain. Chưa thể xác minh hợp đồng và mạng blockchain.':'Hợp đồng và mạng blockchain chưa được công bố ở trạng thái hiện tại.'}</p></div>:null}
        {enabled?<p className="chain-public-value">Avalanche Fuji · Chain ID 43113</p>:null}
        {enabled&&chain.data?<><div className="chain-public-row"><strong>Hợp đồng ký quỹ</strong><span>{short(chain.data.escrowContract)}</span></div>
          <div className="chain-public-row"><strong>Token mô phỏng</strong><span>{short(chain.data.tokenContract)}</span></div>
          <div className="chain-public-row"><strong>Hợp đồng ghi dấu</strong><span>{short(chain.data.anchorContract)}</span></div>
          <div className="chain-public-row"><strong>Trạng thái hợp đồng</strong><span>{chain.data.paused===true?'Đang tạm dừng':chain.data.paused===false?'Đang hoạt động':'Chưa có dữ liệu'}</span></div>
          {chain.isSuccess && <CoSignerRole address={chain.data.coSignerAddress}/>}
        </>:null}
          <p className="chain-public-foot">Guardian và người nhận xác nhận qua công cụ ngoài ứng dụng. Rise AI không thao tác ví.</p>
        </div>
      </section>
      <section className="chain-panel transparency-art-card transparency-art-apricot transparency-art-reserves" aria-labelledby="reserve-attestation-title">
        <div className="transparency-art-card-band"><span>02 / RECORD · DỰ TRỮ</span><span aria-hidden="true">◇</span></div>
        <div className="transparency-art-card-body"><h2 id="reserve-attestation-title">Chứng thực số dư</h2>
        {!reserveEnabled?<div className="transparency-art-infobox"><strong>{chain.isPending?'Đang xác minh kết nối…':chain.isError||chain.data?.onChain?'Chưa thể xác minh chứng thực':'Chưa có chứng thực số dư'}</strong><p>Chỉ hiển thị khi Backend xác minh đang hoạt động trên Fuji.</p></div>:null}
        {reserveEnabled&&reserveView.kind==='loading'?<p role="status">Đang lấy dữ liệu Backend…</p>:null}
        {reserveEnabled&&reserveView.kind==='error'?<div className="chain-error" role="alert">
          <p>Không thể tải dữ liệu chứng thực.</p>
          <button className="transparency-art-reserve-retry" type="button" disabled={reserves.isFetching} onClick={()=>void reserves.refetch()}>Thử lại</button>
        </div>:null}
        {reserveEnabled&&reserveView.kind==='offchain'?<div className="transparency-art-infobox"><strong>Chưa có chứng thực số dư</strong><p>Backend hiện sử dụng ký quỹ mô phỏng (off-chain).</p></div>:null}
        {reserveEnabled&&reserveView.kind==='unavailable'?<p className="chain-muted">Chưa thể lấy dữ liệu chứng thực.</p>:null}
        {reserveEnabled&&reserveView.kind==='absent'?<p className="chain-muted">Chưa có chứng thực số dư từ Guardian.</p>:null}
        {reserveEnabled&&reserveView.kind==='attested'?<>
          {reserveView.freshness==='stale'?<ReserveNotice title="Xác nhận dự trữ đã quá 7 ngày" detail="Số liệu bên dưới là tại thời điểm chứng thực, không phải số dư ngân hàng hiện tại."/>:null}
          {reserveView.freshness==='missing-date'?<ReserveNotice title="Không xác định được thời điểm xác nhận dự trữ" detail="Backend báo chứng thực cần cập nhật nhưng chưa có thời điểm xác nhận."/>:null}
          {reserveView.freshness==='unknown'?<ReserveNotice unknown title="Chưa thể xác định độ mới của chứng thực" detail="Không có trạng thái độ mới hoặc thời điểm hợp lệ từ Backend; không mặc định chứng thực còn hạn."/>:null}
          <div className="chain-public-row"><strong>Ngân hàng theo chứng thực</strong><span>{reserveVnd(reserves.data?.bankBalance)}</span></div>
          <div className="chain-public-row"><strong>Ký quỹ tại thời điểm chứng thực</strong><span>{reserveVnd(reserves.data?.heldAtAttestation)}</span></div>
          <div className="chain-public-row"><strong>Chênh lệch</strong><span>{reserveVnd(reserves.data?.gap)}</span></div>
          {reserveView.positiveGap?<p className="transparency-art-reserve-gap">Số dư ngân hàng tại kỳ chứng thực thấp hơn số ký quỹ: cần xem xét.</p>:null}
          <div className="chain-public-row"><strong>Ngày xác nhận</strong><span>{date(reserveView.attestedAt)}</span></div>
        </>:null}
        </div>
      </section>
      <section className="chain-panel transparency-art-card transparency-art-sky">
        <div className="transparency-art-card-band"><span>03 / REVIEW · BẰNG CHỨNG</span><span aria-hidden="true">♧</span></div>
        <div className="transparency-art-card-body"><h2>Dấu ghi lịch sử</h2>
        {enabled&&anchors.isPending?<p className="chain-muted">Đang đối chiếu với Backend…</p>:null}
        {enabled&&anchors.isError?<p className="chain-error" role="alert">{anchors.error.message}</p>:null}
        {enabled&&anchors.data&&!anchors.data.anchors?.length?<p className="chain-muted">Chưa có mốc ghi dấu để đối chiếu.</p>:null}
        {enabled&&anchors.data?.anchors?.map(a=><div className="chain-public-row transparency-art-anchor-row" key={a.kind}>
          <div className="transparency-art-anchor-summary"><strong>{a.kind} · {a.anchoredRecordCount??0}/{a.currentRecordCount??0} bản ghi</strong>
          <span className={'transparency-art-tag'+(a.status==='CONSISTENT'?'':a.status==='MISMATCH'?' transparency-art-tag-coral':a.status==='NOT_ANCHORED'?' transparency-art-tag-amber':' transparency-art-tag-sky')}>{viChain(a.status)}</span></div>
          <p>{a.anchoredRecordCount??0} bản ghi được ghi dấu / {a.currentRecordCount??0} hiện tại</p>
          <p>{a.anchoredAt?date(a.anchoredAt):'Chưa ghi dấu'}</p><Explorer url={a.explorerUrl}/>
        </div>)}
        {!enabled?<div className="transparency-art-infobox"><strong>{chain.isPending?'Đang xác minh kết nối…':chain.isError||chain.data?.onChain?'Chưa thể xác minh dấu ghi':'Chưa có dấu ghi on-chain'}</strong><p>{chain.isPending||chain.isError||chain.data?.onChain?'Chưa thể đối chiếu với Backend.':'Chưa có đối chiếu on-chain khi chạy mô phỏng.'}</p></div>:null}
        </div>
      </section>
      <section className="chain-panel transparency-art-card transparency-art-sage">
        <div className="transparency-art-card-band"><span>04 / REVIEW · XÁC MINH</span><span aria-hidden="true">✳</span></div>
        <div className="transparency-art-card-body"><h2>Hiểu đúng các trạng thái</h2>
        <div className="transparency-art-rules">
        <div className="transparency-art-rule"><span className="transparency-art-tag">Khớp</span><div><strong>Đã đối chiếu</strong><p>Chỉ dùng khi hash và dữ liệu Backend khớp.</p></div></div>
        <div className="transparency-art-rule"><span className="transparency-art-tag transparency-art-tag-amber">Xem xét</span><div><strong>Cần xem xét</strong><p>MISMATCH hoặc giao dịch PLATFORM không có trong sổ.</p></div></div>
        <div className="transparency-art-rule"><span className="transparency-art-tag transparency-art-tag-sky">Chưa rõ</span><div><strong>Không thể xác minh</strong><p>Khi Data API hoặc Gateway không khả dụng.</p></div></div>
        </div>
        <p className="chain-public-foot transparency-art-rules-foot">Không coi dữ liệu không khả dụng là bằng chứng sai phạm.</p>
        </div>
      </section>
    </div>
    <section className="chain-panel chain-public-full">
      <div className="chain-heading"><div><p className="chain-eyebrow">05 / DATA API · NHẬT KÝ ĐỐI CHIẾU</p><h2>Lịch sử giao dịch</h2></div>
        <button type="button" className="chain-refresh" disabled={!enabled} onClick={()=>void activity.refetch()}><RefreshCw size={15} aria-hidden="true"/> Làm mới</button></div>
      <div className="transparency-art-history-main">
      {!enabled?<div className="transparency-art-empty"><div className={'transparency-art-empty-icon'+(chain.isError?' transparency-art-empty-error':'')} aria-hidden="true">{chain.isError?'!':'▤'}</div><h3>{chain.isPending?'Đang xác minh kết nối…':chain.isError?'Không thể tải dữ liệu Fuji':chain.data?.onChain?'Dữ liệu Fuji chưa khả dụng':'Chưa có giao dịch Fuji để hiển thị'}</h3><p className="chain-muted">{chain.isPending?'Đang xác minh kết nối chain với Backend…':chain.isError?'Không tải được cấu hình chain. Có thể thử lại ở thông báo phía trên.':chain.data?.onChain?'Chưa thể xác minh mạng Fuji từ Backend.':'Chưa có dữ liệu Avalanche Fuji để hiển thị.'}</p></div>:null}
      {enabled&&activity.isPending?<p className="chain-muted">Đang đọc Avalanche Data API qua Backend…</p>:null}
      {enabled&&activity.isError?<p className="chain-error" role="alert">Không thể tải lịch sử: {activity.error.message}</p>:null}
      {enabled&&activity.data&&!activity.data.available?<p className="chain-muted">Data API chưa khả dụng. Không hiển thị giao dịch giả.</p>:null}
      {enabled&&activity.data?.available&&!activity.data.items.length?<p className="chain-muted">Trang này chưa có giao dịch.</p>:null}
      {enabled&&activity.data?.items.map((x,index)=><article key={x.txHash} className="chain-public-row transparency-art-transaction">
        <span className="transparency-art-tx-number" aria-hidden="true">{index+1}</span><div className="transparency-art-tx-description">
        <strong>{x.method} · {viChain(x.check)}</strong>
        <span>{date(x.timestamp)} · Block #{x.blockNumber} · {x.success?'Thành công':'Thất bại'}</span>
        <p>{short(x.txHash)} · {x.rvndToBeneficiary!=null?vnd(x.rvndToBeneficiary):'Không có chuyển rVND xác định tới người nhận'}</p>
        <Explorer url={x.explorerUrl}/></div>
      </article>)}
      {enabled&&activity.data?.available?<nav className="chain-pagination" aria-label="Phân trang hoạt động">
        <button type="button" disabled={tokens.length===1} onClick={()=>setTokens(t=>t.slice(0,-1))}>Trang trước</button>
        <button type="button" disabled={!activity.data.nextPageToken} onClick={()=>{const next=activity.data?.nextPageToken;if(next)setTokens(t=>[...t,next]);}}>Trang sau</button>
      </nav>:null}
      </div>
      <p className="chain-footnote">Làm mới sau mỗi 30 giây. Dữ liệu truy xuất từ Backend; mọi giao dịch token chỉ là mô phỏng.</p>
    </section>
  </div></div>;
}
