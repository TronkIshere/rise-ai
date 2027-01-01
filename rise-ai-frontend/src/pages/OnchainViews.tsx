import { reconcile } from '@/lib/reconciliation';
import { Reconciliation } from './Reconciliation';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { ReactNode } from 'react';
import { RiseIcon, type RiseIconName } from '@/components/ui/RiseIcon';
import { explorerLink, safeExplorer } from '@/lib/solana-explorer';
import { needsReview, signatureState, validInstant } from '@/lib/co-signer';
import {
  getCampaignChain,
  getChainConfig,
  isDevnet,
  remaining,
  viChain,
} from '@/api/transparency';
import type { ChainDisbursement } from '@/api/transparency';
import '../components/ui/onchain-views.css';

const REFRESH_MS = 30_000;
const date = (s: string | null | undefined) => (s ? new Date(s).toLocaleString('vi-VN') : 'Chưa có dữ liệu');
const short = (s: string) => (s.length > 25 ? s.slice(0, 12) + '…' + s.slice(-8) : s);
function useClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), REFRESH_MS);
    return () => window.clearInterval(id);
  }, []);
  return now;
}
export function ChainBadge() {
  const query = useQuery({
    queryKey: ['transparency', 'chain'],
    queryFn: getChainConfig,
    staleTime: REFRESH_MS,
    refetchInterval: REFRESH_MS,
  });
  if (query.isPending)
    return (
      <span className="chain-badge chain-badge-muted" data-chain-state="loading">
        Đang kiểm tra ký quỹ…
      </span>
    );
  if (!query.isError && isDevnet(query.data))
    return (
      <span className="chain-badge" data-chain-state="devnet">
        <RiseIcon name="shield" size={18} /> Ký quỹ on-chain · Solana Devnet
      </span>
    );
  if (query.isError || query.data?.onChain)
    return (
      <span className="chain-badge chain-badge-muted" data-chain-state="unavailable">
        Chưa xác minh trạng thái ký quỹ
      </span>
    );
  return (
    <span className="chain-badge chain-badge-muted" data-chain-state="off-chain">
      Ký quỹ mô phỏng · Không phải Devnet
    </span>
  );
}
function ChainExplorer({ url, label }: { url?: string | null; label: string }) {
  const href = safeExplorer(url);
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="chain-link">
      {label}
      <RiseIcon name="external" size={17} />
    </a>
  ) : null;
}
const icons: Partial<Record<string, RiseIconName>> = {
  AWAITING_CO_SIGN: 'request',
  RESERVED_ON_CHAIN: 'lock',
  QUEUING: 'queue',
  IN_OBJECTION_WINDOW: 'clock',
  BLOCKED_BY_DISPUTE: 'dispute',
  HELD_BY_GUARDIAN: 'hold',
  RELEASED_ON_CHAIN: 'release',
  CANCELLED_ON_CHAIN: 'cancel',
  FAILED: 'failed',
};
const messages = {
  waiting: [
    'Đang chờ xác nhận từ Co-signer độc lập',
    'Hệ thống chưa xác nhận đồng thuận cho đề nghị này. Chưa có thời hạn ký được quy định. Điều này không đồng nghĩa Co-signer đã từ chối.',
  ],
  signed: [
    'Đã ghi nhận đồng thuận độc lập',
    'Đồng thuận cho đề nghị này không phải xác nhận đã giải ngân. Trạng thái giải ngân và quyền phản đối vẫn được theo dõi riêng.',
  ],
  unknown: [
    'Chưa xác minh thời điểm đồng thuận',
    'Hệ thống chưa cung cấp thời điểm hợp lệ. Không suy diễn việc đã ký hoặc bị từ chối.',
  ],
  conflict: [
    'Chưa thể xác minh đồng thuận',
    'Trạng thái chờ và thời điểm đồng thuận không nhất quán. Cần xem lại dữ liệu từ hệ thống.',
  ],
};
function DisbursementItem({
  item,
  txUrl,
  now,
}: {
  item: ChainDisbursement;
  txUrl?: string | null;
  now: number;
}) {
  const status = item.chainStatus;
  const state = signatureState(item);
  const review = needsReview(status);
  const blocked = status === 'BLOCKED_BY_DISPUTE' || status === 'HELD_BY_GUARDIAN';
  const showTime = (blocked || status === 'IN_OBJECTION_WINDOW') && validInstant(item.releaseAt);
  const time = showTime ? remaining(item.releaseAt, now, blocked) : null;
  const tx = item.releaseTxHash || item.queueTxHash || item.reserveTxHash || item.payoutTxHash;
  const tone = review
    ? 'attention'
    : state === 'conflict' || state === 'unknown'
      ? 'unknown'
      : state === 'waiting'
        ? 'waiting'
        : status === 'CANCELLED_ON_CHAIN'
          ? 'sage'
          : 'mint';
  return (
    <li className="chain-flow-step u10-card" data-tone={tone}>
      <header className="chain-flow-step-top u10-head">
        <span className="u10-tile">
          <RiseIcon name={icons[status] ?? 'request'} size={25} />
        </span>
        <strong>{item.requestCode || 'Yêu cầu ' + short(item.disbursementId)}</strong>
        <span className={review || state === 'waiting' ? 'chain-state chain-state-warning' : 'chain-state'}>
          {state === 'conflict' ? messages.conflict[0] : viChain(status)}
        </span>
      </header>
      <div className="u10-body">
        {state && (
          <aside className="u10-notice" data-tone={state === 'conflict' ? 'unknown' : state} role="status">
            <RiseIcon name={state} size={30} />
            <div>
              <strong>{messages[state][0]}</strong>
              <p>{messages[state][1]}</p>
              {state === 'signed' && <div className="u10-date">Đồng thuận lúc {date(item.coSignedAt)}</div>}
            </div>
          </aside>
        )}
        {time && (
          <p className="chain-flow-timer" role="status">
            {time}
          </p>
        )}
        {showTime && <p>Thời điểm mở giải ngân: {date(item.releaseAt)}</p>}
        {item.openGuardianHolds != null && (
          <div className="u10-row">
            Guardian hold đang mở <strong>{item.openGuardianHolds}</strong>
          </div>
        )}
        {reconcile(item).time && (
          <div className="u10-row chain-flow-received">
            Người nhận đã xác nhận: <strong>{date(item.receiptConfirmedAt)}</strong>
          </div>
        )}
        <ChainExplorer url={explorerLink(txUrl, tx)} label="Kiểm tra giao dịch trên Solana Explorer" />
      </div>
    </li>
  );
}
function PanelState({ icon, children }: { icon: RiseIconName; children: ReactNode }) {
  return (
    <div className="u10-card" data-tone="unknown">
      <div className="u10-head">
        <span className="u10-tile">
          <RiseIcon name={icon} />
        </span>
        <strong>Trạng thái on-chain</strong>
      </div>
      <div className="u10-body">{children}</div>
    </div>
  );
}
function useCampaignChain(campaignId: string, observeOnly = false) {
  return useQuery({
    queryKey: ['transparency', 'campaign', campaignId],
    queryFn: () => getCampaignChain(campaignId),
    enabled: Boolean(campaignId) && !observeOnly,
    refetchInterval: REFRESH_MS,
  });
}
function ChainContent({
  query,
  now,
  admin = false,
}: {
  query: ReturnType<typeof useCampaignChain>;
  now: number;
  admin?: boolean;
}) {
  const config = useQuery({
    queryKey: ['transparency', 'chain'],
    queryFn: getChainConfig,
    enabled: !!query.data?.onChain,
    staleTime: REFRESH_MS,
    refetchInterval: REFRESH_MS,
  });
  const campaign = query.data;
  if (query.isError || (campaign?.onChain && config.isError))
    return (
      <PanelState icon="failed">
        <div role="alert" className="chain-error">
          Không thể lấy trạng thái on-chain.{' '}
          <button type="button" onClick={() => void (query.isError ? query.refetch() : config.refetch())}>
            Thử lại
          </button>
        </div>
      </PanelState>
    );
  if (!campaign || (campaign.onChain && config.isPending))
    return (
      <PanelState icon="loading">
        <p role="status">Đang tải trạng thái…</p>
      </PanelState>
    );
  if (!campaign.onChain)
    return (
      <PanelState icon="offchain">
        <p className="chain-muted">
          Chiến dịch đang dùng sổ ký quỹ mô phỏng, chưa có lịch sử giao dịch on-chain.
        </p>
      </PanelState>
    );
  if (!isDevnet(config.data))
    return (
      <PanelState icon="unknown">
        <p>Chưa thể xác minh cấu hình Solana Devnet. Không công bố trạng thái đồng thuận chưa xác minh.</p>
      </PanelState>
    );
  const needReview = campaign.disbursements.filter((x) => needsReview(x.chainStatus)).length;
  const waiting = campaign.disbursements.filter((x) => signatureState(x) === 'waiting').length;
  return (
    <>
      {campaign.disbursements.length > 0 && (
        <>
          <p className="u10-summary">
            Mở chiến dịch: {viChain(campaign.openStatus)} · {campaign.disbursements.length} yêu cầu giải ngân
          </p>
          {admin && (
            <div className="u10-metrics">
              <div data-tone={needReview ? 'attention' : 'sage'}>
                Cần xem xét: <strong>{needReview}</strong>
              </div>
              <div data-tone="waiting">
                Chờ xác nhận đồng thuận: <strong>{waiting}</strong>
              </div>
            </div>
          )}
        </>
      )}
      {campaign.disbursements.length ? (
        <ol className="chain-flow-list">
          {campaign.disbursements.map((item) => (
            <DisbursementItem
              key={item.disbursementId}
              item={item}
              txUrl={campaign.explorerTxUrl}
              now={now}
            />
          ))}
        </ol>
      ) : (
        <PanelState icon="empty">
          <p className="chain-muted">Chưa có yêu cầu giải ngân on-chain.</p>
        </PanelState>
      )}
      {admin && campaign.transactions.length ? (
        <div className="chain-transactions">
          <h4>Nhật ký lệnh on-chain</h4>
          {campaign.transactions
            .slice(-8)
            .reverse()
            .map((tx, index) => (
              <div key={tx.txHash || tx.action + '-' + index} className="chain-transaction">
                <span>
                  {tx.action} · {viChain(tx.status)} · {date(tx.recordedAt)}
                </span>
                <ChainExplorer url={tx.explorerUrl} label="Solana Explorer" />
              </div>
            ))}
        </div>
      ) : null}
    </>
  );
}
export function CampaignChainPanel({ campaignId }: { campaignId: string }) {
  const now = useClock();
  const query = useCampaignChain(campaignId);
  return (
    <section
      className="chain-panel campaign-flow-onchain u10-panel"
      aria-label="Dòng thời gian giải ngân on-chain"
    >
      <div className="chain-heading campaign-flow-heading-row">
        <span className="campaign-flow-heading-icon" aria-hidden="true">
          <RiseIcon name="shield" size={36} />
        </span>
        <div className="chain-heading-copy">
          <p className="chain-eyebrow">MINH BẠCH GIẢI NGÂN</p>
          <h2>Minh bạch &amp; Xác thực</h2>
          <p>Dữ liệu trạng thái được đồng bộ từ hệ thống; không thay thế xác nhận của người thụ hưởng.</p>
        </div>
        <Link to="/transparency" className="chain-link">
          Đối chiếu on-chain
        </Link>
        <Link to={'/independent-signing?campaign=' + campaignId} className="chain-link">
          Ký độc lập
        </Link>
      </div>
      {query.isSuccess && !query.data.onChain ? (
        <span className="detail-chain-offchain hidden xl:inline-flex">Off-chain</span>
      ) : null}
      <ChainContent query={query} now={now} />
      <p className="chain-footnote">
        Tự làm mới mỗi 30 giây · Số tiền và giải ngân trên Rise AI đều là mô phỏng.
      </p>
    </section>
  );
}
export function AdminChainPanel({ campaignId }: { campaignId: string }) {
  const now = useClock();
  const query = useCampaignChain(campaignId);
  if (!campaignId) return null;
  return (
    <section className="chain-panel chain-panel-admin u10-panel" aria-label="Lệnh on-chain của chiến dịch">
      <div className="chain-heading">
        <div>
          <p className="chain-eyebrow">QUẢN TRỊ / ON-CHAIN</p>
          <h3>Lệnh và thời gian chờ on-chain</h3>
        </div>
        <button className="chain-refresh" type="button" onClick={() => void query.refetch()}>
          <RiseIcon name="refresh" size={18} /> Làm mới
        </button>
      </div>
      <ChainContent query={query} now={now} admin />
      <p className="chain-footnote">Chỉ theo dõi. Hệ thống quản lý các quyết định xét duyệt.</p>
    </section>
  );
}

// U2 already owns the 30s refresh. Subscribe to the same cache without another polling timer.
export function CampaignReconciliation({ campaignId }: { campaignId: string }) {
  const query = useCampaignChain(campaignId, true);
  const config = useQuery({
    queryKey: ['transparency', 'chain'],
    queryFn: getChainConfig,
    enabled: false,
  });
  const campaign = query.data;
  const mode = query.isError
    ? 'error'
    : !campaign
      ? 'loading'
      : !campaign.onChain
        ? 'offchain'
        : config.isError
          ? 'error'
          : config.isPending
            ? 'loading'
            : !isDevnet(config.data)
              ? 'unavailable'
              : !campaign.disbursements.length
                ? 'empty'
                : null;
  return (
    <Reconciliation
      items={mode ? [] : (campaign?.disbursements ?? [])}
      mode={mode}
      retry={() => void (query.isError ? query.refetch() : config.refetch())}
    />
  );
}
