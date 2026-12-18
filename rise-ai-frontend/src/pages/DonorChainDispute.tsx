import { useId, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, CircleAlert, Clock3, Info, ShieldCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { listCampaignMilestones } from '@/api/campaigns';
import { ApiError } from '@/api/client';
import type { DonationResponse, DonorChainDisputeResponse } from '@/api/contracts';
import { getDonationChainDispute, openChainDispute } from '@/api/donor';
import { getCampaignChain, safeSnowtrace, type ChainConfig } from '@/api/transparency';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { disputeMilestoneIds, disputeProof, supportsDonorDisputes } from '@/lib/donor-chain-dispute';
import { isCountedDonation, refundableAmount } from '@/lib/donor-display';

function statusNotice(status: DonorChainDisputeResponse['status'] | undefined, relayStatus?: DonorChainDisputeResponse['relayStatus']) {
  switch (status) {
    case 'OPEN': return { tone: 'amber', icon: Clock3, title: 'Đang tranh chấp on-chain', detail: 'Contract xác nhận tranh chấp của cột mốc này còn mở.' };
    case 'EXPIRED_OPEN': return { tone: 'amber', icon: Clock3, title: 'Đã hết thời hạn · còn mở', detail: 'Đã đến hạn theo thời gian on-chain. Tranh chấp vẫn còn hiệu lực cho tới khi contract ghi nhận đóng.' };
    case 'CLOSED': return { tone: 'mint', icon: ShieldCheck, title: 'Đã đóng on-chain', detail: 'Contract xác nhận tranh chấp này đã đóng. Cột mốc có thể vẫn chịu điều kiện giải ngân khác.' };
    case 'UNVERIFIABLE': return { tone: 'cyan', icon: Info, title: 'Không thể xác minh trạng thái on-chain', detail: 'Chưa lấy được trạng thái từ contract. Hãy kiểm tra lại.' };
    case 'UNCONFIRMED':
      switch (relayStatus) {
        case 'PENDING': return { tone: 'cyan', icon: Info, title: 'Backend đã tiếp nhận yêu cầu', detail: 'Yêu cầu đang ở hàng đợi. Chưa có xác nhận on-chain.' };
        case 'SUBMITTED': return { tone: 'cyan', icon: Info, title: 'Đã phát giao dịch, đang chờ xác nhận', detail: 'Chưa thấy tranh chấp ở block đã kiểm tra.' };
        case 'FAILED': return { tone: 'coral', icon: CircleAlert, title: 'Lần gửi đến chain không thành công', detail: 'Chưa thấy tranh chấp ở block đã kiểm tra. Bạn có thể thử lại.' };
        default: return { tone: 'cyan', icon: Info, title: 'Chưa xác nhận tranh chấp on-chain', detail: 'Chưa thấy tranh chấp của cột mốc này ở block đã kiểm tra.' };
      }
    default: return null;
  }
}

const chainDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

export function DonorChainDispute({ donation, config }: { donation: DonationResponse; config: ChainConfig }) {
  const id = useId();
  const { user } = useAuth();
  const { id: donationId, campaignId, disputeRoot } = donation;
  const [expanded, setExpanded] = useState(false);
  const [milestoneId, setMilestoneId] = useState('');
  const [accepted, setAccepted] = useState<Set<string>>(() => new Set());
  const [checking, setChecking] = useState(false);
  const [uncertain, setUncertain] = useState<Set<string>>(() => new Set());
  const [formError, setFormError] = useState('');
  const inFlight = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const chainSupported = supportsDonorDisputes(config);
  const canRead = Boolean(chainSupported && donationId && campaignId && disputeRoot && isCountedDonation(donation.donationStatus));
  const canDispute = canRead && refundableAmount(donation.amount, donation.refundedAmount) > 0;
  const enabled = expanded && canRead;
  const allMilestones = useQuery({
    queryKey: ['donor-chain-milestones', campaignId],
    queryFn: () => listCampaignMilestones(campaignId!),
    enabled,
  });
  const chain = useQuery({
    queryKey: ['donor-campaign-chain', campaignId],
    queryFn: () => getCampaignChain(campaignId!),
    enabled: enabled && canDispute,
    refetchInterval: enabled && canDispute ? 30000 : false,
  });
  const lookup = useQuery({
    queryKey: ['donor', user?.id, 'chain-dispute', donationId, milestoneId],
    queryFn: () => getDonationChainDispute(donationId!, milestoneId),
    enabled: enabled && Boolean(milestoneId),
    refetchInterval: enabled && milestoneId ? 15000 : false,
  });
  const milestoneIds = allMilestones.data && disputeMilestoneIds(allMilestones.data);
  const current = lookup.data?.donationId === donationId && lookup.data?.milestoneId === milestoneId ? lookup.data : undefined;
  const status = lookup.isError || (lookup.isSuccess && !current) ? 'UNVERIFIABLE' : current?.status;
  const localAccepted = accepted.has(milestoneId);
  const relayStatus = current?.relayStatus ?? (localAccepted ? 'PENDING' : null);
  const notice = statusNotice(status, relayStatus);
  const NoticeIcon = notice?.icon;
  const chainConfirmed = status === 'OPEN' || status === 'EXPIRED_OPEN' || status === 'CLOSED';
  const explorer = config.chainId === 43113 && /^0x[\da-f]{64}$/i.test(current?.relayTxHash ?? '')
    ? safeSnowtrace((config.explorerTxUrl ?? '').replace(/\/?$/, '/') + current?.relayTxHash) : null;
  const address = config.escrowContract?.match(/^0x[\da-f]{40}$/i)?.[0];
  const escrow = config.chainId === 43113 && address ? safeSnowtrace((config.explorerAddressUrl ?? '').replace(/\/?$/, '/') + address) : null;
  const contributionVerified = !chain.isError && chain.data?.onChain === true && chain.data.campaignId === campaignId &&
    chain.data.transactions?.some(transaction => transaction.action === 'contribution' && transaction.referenceId === donationId && transaction.status === 'CONFIRMED');
  const maySend = canDispute && contributionVerified && status === 'UNCONFIRMED' &&
    relayStatus !== 'PENDING' && relayStatus !== 'SUBMITTED' && relayStatus !== 'CONFIRMED' && !uncertain.has(milestoneId);
  const reason = !chainSupported ? 'Chưa thể dùng mã tranh chấp trên mạng hiện tại.'
    : !disputeRoot ? 'Khoản đóng góp này được tạo mà không có mã tranh chấp.'
    : 'Khoản đóng góp chưa được xác nhận hoặc không còn đủ điều kiện.';

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!maySend || !donationId || !disputeRoot || !milestoneIds || !milestoneId || inFlight.current) return;
    const input = event.currentTarget.elements.namedItem('disputeCode');
    if (!(input instanceof HTMLInputElement)) return;
    inFlight.current = true;
    setChecking(true);
    setFormError('');
    try {
      const proof = await disputeProof(input.value.trim(), disputeRoot, milestoneIds, milestoneId);
      if (!proof) {
        setFormError('Mã không khớp. Chưa gửi yêu cầu.');
        requestAnimationFrame(() => input.focus());
        return;
      }
      input.value = '';
      try {
        await openChainDispute(donationId, proof);
        setAccepted(previous => new Set(previous).add(milestoneId));
      } catch (error) {
        const duplicate = error instanceof ApiError && error.code === 'DUPLICATE_OPERATION';
        if (duplicate || !(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
          setUncertain(previous => new Set(previous).add(milestoneId));
          setFormError(duplicate ? 'Đã có yêu cầu cho cột mốc này. Hãy kiểm tra trạng thái.'
            : 'Chưa xác định được kết quả gửi. Hãy kiểm tra trước khi gửi lại.');
        } else {
          setFormError(error.status === 401 ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
            : 'Backend không tiếp nhận yêu cầu. Kiểm tra điều kiện và thử lại.');
        }
      }
      await lookup.refetch();
    } catch {
      setFormError('Không thể kiểm tra mã trên trình duyệt. Chưa gửi yêu cầu.');
    } finally {
      inFlight.current = false;
      setChecking(false);
    }
  }

  async function refresh() {
    const [fresh] = await Promise.all([
      milestoneId ? lookup.refetch() : undefined,
      canDispute && !chainConfirmed ? chain.refetch() : undefined,
      allMilestones.refetch(),
    ]);
    if (fresh?.isSuccess && fresh.data.status !== 'UNVERIFIABLE' && fresh.data.donationId === donationId && fresh.data.milestoneId === milestoneId) {
      setUncertain(previous => {
        const next = new Set(previous);
        next.delete(milestoneId);
        return next;
      });
      setFormError('');
    }
  }

  return <section className="donor-dispute-card" data-tone="cyan" aria-labelledby={id + '-heading'}>
    <header className="donor-dispute-head">
      <span className="donor-dispute-icon"><ShieldCheck size={19} aria-hidden="true"/></span>
      <h3 ref={heading} tabIndex={-1} id={id + '-heading'}>Tranh chấp on-chain</h3>
      {expanded && <Button type="button" variant="outline" className="donor-dispute-collapse" disabled={checking}
        onClick={() => { setExpanded(false); requestAnimationFrame(() => toggle.current?.focus()); }}>Thu gọn</Button>}
    </header>
    <div className="donor-dispute-body">
      {!canRead ? <p>{reason}</p> : !expanded ?
        <button ref={toggle} type="button" className="donor-dispute-button" aria-expanded={false}
          onClick={() => { setExpanded(true); requestAnimationFrame(() => heading.current?.focus()); }}>Mở tranh chấp on-chain</button> :
        <div>
          {allMilestones.isPending && <p role="status">Đang tải cột mốc…</p>}
          {allMilestones.isError && <p role="alert">Không thể tải danh sách cột mốc.</p>}
          {allMilestones.isSuccess && !milestoneIds && <p>Chưa có danh sách cột mốc hợp lệ để đối chiếu mã.</p>}
          {milestoneIds && <form className="donor-dispute-form" onSubmit={event => void send(event)}>
            <label htmlFor={id + '-milestone'}>Cột mốc cần tranh chấp</label>
            <select id={id + '-milestone'} value={milestoneId} disabled={checking} required
              onChange={event => { setMilestoneId(event.target.value); setFormError(''); }}>
              <option value="">Chọn cột mốc</option>
              {allMilestones.data?.map((item, index) => <option key={milestoneIds[index]} value={milestoneIds[index]}>{item.title || 'Cột mốc ' + (index + 1)}</option>)}
            </select>
            {relayStatus && (chainConfirmed || relayStatus === 'PENDING' || relayStatus === 'SUBMITTED') &&
              <ol className="donor-dispute-steps" aria-label="Tiến trình tranh chấp">
                <li data-current={relayStatus === 'PENDING' && !chainConfirmed} data-done={relayStatus === 'SUBMITTED' || relayStatus === 'CONFIRMED'}>Backend tiếp nhận</li>
                <li data-current={relayStatus === 'SUBMITTED' && !chainConfirmed} data-done={relayStatus === 'CONFIRMED'}>Phát giao dịch</li>
                <li data-current={chainConfirmed}>Chain xác nhận</li>
              </ol>}
            {milestoneId && lookup.isPending && <p role="status">Đang đối chiếu trạng thái on-chain…</p>}
            {notice && NoticeIcon && <div role="status" className="donor-dispute-notice" data-tone={notice.tone}>
              <NoticeIcon size={18} aria-hidden="true"/>
              <div><strong>{notice.title}</strong><p>{notice.detail}</p>
                {chainConfirmed && current?.expiresAt && <p>Thời điểm hết hạn: {chainDate.format(new Date(current.expiresAt))}</p>}
                {explorer && <a href={explorer} target="_blank" rel="noreferrer">Xem giao dịch <ArrowUpRight size={14} aria-hidden="true"/></a>}
              </div>
            </div>}
            {status === 'UNCONFIRMED' && canDispute && !contributionVerified &&
              <p>Chưa xác minh khoản đóng góp này đã được ghi nhận on-chain.</p>}
            {!canDispute && <p>Khoản đóng góp đã hoàn toàn bộ. Bạn vẫn có thể xem trạng thái đã ghi nhận.</p>}
            {maySend && <div className="donor-dispute-proof-input">
              <Input key={milestoneId} id={id + '-code'} name="disputeCode" type="password" autoComplete="off"
                autoCapitalize="off" spellCheck={false} maxLength={70} required disabled={checking}
                aria-invalid={Boolean(formError)} aria-describedby={id + '-code-hint'}
                label="Mã tranh chấp" placeholder="Dán mã bạn đã lưu"/>
              <p id={id + '-code-hint'}>Mã được kiểm tra trên trình duyệt. Backend chỉ nhận bằng chứng cho cột mốc đã chọn.</p>
              <Button type="submit" className="donor-dispute-button" loading={checking}>Gửi yêu cầu tranh chấp</Button>
            </div>}
            {formError && <p role="alert" className="donor-dispute-notice" data-tone="coral">{formError}</p>}
          </form>}
          <Button type="button" variant="outline" className="donor-dispute-button" aria-busy={lookup.isFetching} disabled={checking}
            onClick={() => void refresh()}>Kiểm tra trạng thái</Button>
          <details className="donor-dispute-evidence"><summary>Đối chiếu cam kết công khai</summary>
            <p>Cam kết là dữ liệu công khai, khác mã bí mật.</p><code className="donor-dispute-code">{disputeRoot}</code>
            {escrow && <a href={escrow} target="_blank" rel="noreferrer">Xem contract trên Snowtrace <ArrowUpRight size={14} aria-hidden="true"/></a>}
          </details>
          {escrow && <details className="donor-dispute-evidence"><summary>Tự gửi bằng ví</summary>
            <p>Contract hỗ trợ gửi bằng chứng của riêng cột mốc qua <code>openDonorDispute</code>. Chỉ gửi bằng chứng dẫn xuất, giữ mã gốc trên thiết bị của bạn.</p>
          </details>}
        </div>}
    </div>
  </section>;
}
