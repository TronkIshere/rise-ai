import { useState } from 'react';
import { TransparencyOverview } from './TransparencyOverview';
import { overview } from '@/lib/transparency-overview';
import { StatusGuide } from './StatusGuide';
import { HistoryAnchors } from './HistoryAnchors';
import { ActivityJournal } from './ActivityJournal';
import { EscrowStatus } from './EscrowStatus';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ArrowLeft, Clock3 } from 'lucide-react';
import {
  getChainConfig, getChainReserves, getChainAnchors, getChainActivity,
  isDevnet,
} from '@/api/transparency';
import { reserveAttestationView } from '@/lib/reserve-attestation';
import '../components/ui/onchain-views.css';

const REFRESH_MS=30_000;
const date=(value:string|null|undefined)=>value?new Date(value).toLocaleString('vi-VN'):'Chưa có dữ liệu';
const vnd=(amount:number|null|undefined)=>amount==null?'Chưa có dữ liệu':new Intl.NumberFormat('vi-VN').format(amount)+' VND mô phỏng';
const reserveVnd=(amount:number|null|undefined)=>vnd(typeof amount==='number'&&Number.isFinite(amount)?amount:null);
function ReserveNotice({title,detail,unknown=false}:{title:string;detail:string;unknown?:boolean}){
  return <aside className="transparency-art-reserve-notice" data-tone={unknown?'unknown':'warning'} role="status">
    <Clock3 size={23} aria-hidden="true"/><div><strong>{title}</strong><p>{detail}</p></div>
  </aside>;
}
export function TransparencyPage(){
  const chain=useQuery({queryKey:['transparency','chain'],queryFn:getChainConfig,refetchInterval:REFRESH_MS});
  const enabled=isDevnet(chain.data);
  const chainMode=chain.isError?'error':chain.isPending?'loading':enabled?null:chain.data?.onChain===false?'offchain':'unavailable';
  const reserveEnabled=enabled&&!chain.isError;
  const reserves=useQuery({queryKey:['transparency','reserves'],queryFn:getChainReserves,enabled:reserveEnabled,refetchInterval:REFRESH_MS});
  const [tokens,setTokens]=useState<(string|null)[]>([null]);
  if(chainMode && tokens.length>1) setTokens([null]);
  const token=tokens[tokens.length-1]??null;
  const anchors=useQuery({queryKey:['transparency','anchors'],queryFn:getChainAnchors,enabled:chainMode===null,refetchInterval:REFRESH_MS});
  const activity=useQuery({queryKey:['transparency','activity',token],queryFn:()=>getChainActivity(token),enabled:chainMode===null,refetchInterval:REFRESH_MS});
  const reserveView=reserveAttestationView(reserves.status,reserves.data);
  return <div className="chain-public-page transparency-art-scope"><div className="chain-container">
    <Link to="/campaigns" className="chain-link"><ArrowLeft size={15} aria-hidden="true"/> Trở về chiến dịch</Link>
    <TransparencyOverview items={overview(chain,reserves,anchors,activity,tokens.length)} blocked={chainMode!==null}/>
    {chain.isSuccess&&chain.data&&!enabled?<div className={'chain-panel transparency-art-state-banner'+(chain.data.onChain?' transparency-art-state-warn':'')} role="status"><span className="transparency-art-state-icon" aria-hidden="true">▤</span><div><h2>Chưa thể công bố dữ liệu Devnet</h2>
      <p>Hệ thống hiện {chain.data.onChain?'không kết nối được Devnet hoặc đang chạy mạng khác':'sử dụng ký quỹ mô phỏng (off-chain)'}. Chỉ hiển thị dữ liệu blockchain và liên kết Solana Explorer khi đã xác minh.</p>
    </div></div>:null}
    <div className="transparency-art-section-label">01—04 / NGUỒN DỮ LIỆU VÀ QUY TẮC</div>
    <div className="chain-public-grid">
      <EscrowStatus config={chain.data} status={chain.status} fetching={chain.isFetching} retry={()=>void chain.refetch()}/>
      <section className="chain-panel transparency-art-card transparency-art-apricot transparency-art-reserves" aria-labelledby="reserve-attestation-title">
        <div className="transparency-art-card-band"><span>02 / RECORD · DỰ TRỮ</span><span aria-hidden="true">◇</span></div>
        <div className="transparency-art-card-body"><h2 id="reserve-attestation-title">Chứng thực số dư</h2>
        {!reserveEnabled?<div className="transparency-art-infobox"><strong>{chain.isPending?'Đang xác minh kết nối…':chain.isError||chain.data?.onChain?'Chưa thể xác minh chứng thực':'Chưa có chứng thực số dư'}</strong><p>Chỉ hiển thị khi hệ thống xác minh được kết nối với Devnet.</p></div>:null}
        {reserveEnabled&&reserveView.kind==='loading'?<p role="status">Đang tải chứng thực số dư…</p>:null}
        {reserveEnabled&&reserveView.kind==='error'?<div className="chain-error" role="alert">
          <p>Không thể tải dữ liệu chứng thực.</p>
          <button className="transparency-art-reserve-retry" type="button" disabled={reserves.isFetching} onClick={()=>void reserves.refetch()}>Thử lại</button>
        </div>:null}
        {reserveEnabled&&reserveView.kind==='offchain'?<div className="transparency-art-infobox"><strong>Chưa có chứng thực số dư</strong><p>Hệ thống hiện sử dụng ký quỹ mô phỏng (off-chain).</p></div>:null}
        {reserveEnabled&&reserveView.kind==='unavailable'?<p className="chain-muted">Chưa thể lấy dữ liệu chứng thực.</p>:null}
        {reserveEnabled&&reserveView.kind==='absent'?<p className="chain-muted">Chưa có chứng thực số dư từ Guardian.</p>:null}
        {reserveEnabled&&reserveView.kind==='attested'?<>
          {reserveView.freshness==='stale'?<ReserveNotice title="Xác nhận dự trữ đã quá 7 ngày" detail="Số liệu bên dưới là tại thời điểm chứng thực, không phải số dư ngân hàng hiện tại."/>:null}
          {reserveView.freshness==='missing-date'?<ReserveNotice title="Không xác định được thời điểm xác nhận dự trữ" detail="Hệ thống báo chứng thực cần cập nhật nhưng chưa có thời điểm xác nhận."/>:null}
          {reserveView.freshness==='unknown'?<ReserveNotice unknown title="Chưa thể xác định độ mới của chứng thực" detail="Không có trạng thái độ mới hoặc thời điểm hợp lệ từ hệ thống; không mặc định chứng thực còn hạn."/>:null}
          <div className="chain-public-row"><strong>Ngân hàng theo chứng thực</strong><span>{reserveVnd(reserves.data?.bankBalance)}</span></div>
          <div className="chain-public-row"><strong>Ký quỹ tại thời điểm chứng thực</strong><span>{reserveVnd(reserves.data?.heldAtAttestation)}</span></div>
          <div className="chain-public-row"><strong>Chênh lệch</strong><span>{reserveVnd(reserves.data?.gap)}</span></div>
          {reserveView.positiveGap?<p className="transparency-art-reserve-gap">Số dư ngân hàng tại kỳ chứng thực thấp hơn số ký quỹ: cần xem xét.</p>:null}
          <div className="chain-public-row"><strong>Ngày xác nhận</strong><span>{date(reserveView.attestedAt)}</span></div>
        </>:null}
        </div>
      </section>
      <HistoryAnchors query={anchors} mode={chainMode} retry={()=>void chain.refetch()}/>
      <StatusGuide />
    </div>
    <ActivityJournal activity={activity} tokens={tokens} setTokens={setTokens}
      mode={chainMode}
      retry={()=>void chain.refetch()}/>
  </div></div>;
}
