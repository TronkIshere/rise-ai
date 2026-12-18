import { useId, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, CircleAlert, Clock3, Info, ShieldCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { listCampaignMilestones } from '@/api/campaigns';
import { ApiError } from '@/api/client';
import type { DonationResponse } from '@/api/contracts';
import { openChainDispute } from '@/api/donor';
import { getCampaignChain, safeSnowtrace, type ChainConfig } from '@/api/transparency';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { donorDisputeReference, disputeMilestoneIds, disputeProof, supportsDonorDisputes } from '@/lib/donor-chain-dispute';
import { isCountedDonation, refundableAmount } from '@/lib/donor-display';

export function DonorChainDispute({ donation, config }: { donation: DonationResponse; config: ChainConfig }) {
  const id = useId();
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
  const canDispute = Boolean(chainSupported && donationId && campaignId && disputeRoot &&
    isCountedDonation(donation.donationStatus) && refundableAmount(donation.amount, donation.refundedAmount) > 0);
  const enabled = expanded && canDispute && Boolean(campaignId);
  const allMilestones = useQuery({
    queryKey: ['donor-chain-milestones', campaignId],
    queryFn: () => listCampaignMilestones(campaignId!),
    enabled,
  });
  const chain = useQuery({
    queryKey: ['donor-campaign-chain', campaignId],
    queryFn: () => getCampaignChain(campaignId!),
    enabled,
    refetchInterval: enabled ? 15000 : false,
  });
  const milestoneIds = allMilestones.data && disputeMilestoneIds(allMilestones.data);
  const transactions = chain.data?.onChain === true && chain.data.campaignId === campaignId ? chain.data.transactions ?? [] : [];
  const newestFirst = [...transactions].reverse();
  const contribution = newestFirst.find(transaction => transaction.action === 'contribution' && transaction.referenceId === donationId);
  const reference = donationId && milestoneId ? donorDisputeReference(donationId, milestoneId) : null;
  const relay = reference ? newestFirst.find(transaction => transaction.action === 'donor-dispute' && transaction.referenceId === reference) : undefined;
  const relayStatus = relay?.status ?? (accepted.has(milestoneId) ? 'PENDING' : undefined);
  const explorer = config.chainId === 43113 ? safeSnowtrace(relay?.explorerUrl) : null;
  const address = config.escrowContract?.match(/^0x[\da-f]{40}$/i)?.[0];
  const escrow = config.chainId === 43113 && address ? safeSnowtrace((config.explorerAddressUrl ?? '').replace(/\/?$/, '/') + address) : null;
  const complete = relayStatus === 'CONFIRMED';
  const submitted = relayStatus === 'SUBMITTED';
  const received = relayStatus === 'PENDING';
  const failed = relayStatus === 'FAILED';
  const unknown = uncertain.has(milestoneId) && !received && !submitted && !complete;
  const awaitingContribution = contribution?.status !== 'CONFIRMED';
  const reason = !chainSupported ? 'Chưa thể dùng mã tranh chấp trên mạng hiện tại.'
    : !disputeRoot ? 'Khoản đóng góp này được tạo mà không có mã tranh chấp.'
    : !isCountedDonation(donation.donationStatus) ? 'Khoản đóng góp chưa được xác nhận hoặc không còn đủ điều kiện.'
    : refundableAmount(donation.amount, donation.refundedAmount) <= 0 ? 'Khoản đóng góp đã hoàn toàn bộ.'
    : 'Không đủ thông tin để đối chiếu khoản đóng góp.';

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canDispute || !donationId || !disputeRoot || !milestoneIds || !milestoneId ||
      chain.isError || awaitingContribution || complete || submitted || received || unknown || inFlight.current) return;
    const form = event.currentTarget;
    const input = form.elements.namedItem('disputeCode');
    if (!(input instanceof HTMLInputElement)) return;
    const proof = disputeProof(input.value.trim(), disputeRoot, milestoneIds, milestoneId);
    if (!proof) {
      setFormError('Mã không khớp. Chưa gửi yêu cầu.');
      input.focus();
      return;
    }
    input.value = '';
    setFormError('');
    inFlight.current = true;
    setChecking(true);
    try {
      await openChainDispute(donationId, proof);
      setAccepted(previous => new Set(previous).add(milestoneId));
    } catch (error) {
      if (error instanceof ApiError && error.code === 'DUPLICATE_OPERATION') {
        setUncertain(previous => new Set(previous).add(milestoneId));
        setFormError('Đã có yêu cầu cho cột mốc này. Hãy kiểm tra trạng thái.');
      } else if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
        setUncertain(previous => new Set(previous).add(milestoneId));
        setFormError('Chưa xác định được kết quả gửi. Hãy kiểm tra trước khi gửi lại.');
      } else {
        setFormError(error.status === 401 ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
          : 'Backend không tiếp nhận yêu cầu. Kiểm tra điều kiện và thử lại.');
      }
    } finally {
      await chain.refetch();
      inFlight.current = false;
      setChecking(false);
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
      {!canDispute ? <p>{reason}</p> : !expanded ?
        <button ref={toggle} type="button" className="donor-dispute-button" aria-expanded={false}
          onClick={() => { setExpanded(true); requestAnimationFrame(() => heading.current?.focus()); }}>Mở tranh chấp on-chain</button> :
        <div>
          {(allMilestones.isPending || chain.isPending) && <p role="status">Đang đối chiếu khoản đóng góp và cột mốc…</p>}
          {(allMilestones.isError || chain.isError) && <p role="alert">Không thể đối chiếu dữ liệu. Hãy kiểm tra lại trước khi gửi yêu cầu.</p>}
          {allMilestones.isSuccess && !milestoneIds && <p>Chưa có danh sách cột mốc hợp lệ để đối chiếu mã.</p>}
          {chain.isSuccess && awaitingContribution && <p role="status">Chưa xác minh khoản đóng góp này đã được ghi nhận on-chain.</p>}
          {milestoneIds && <form className="donor-dispute-form" onSubmit={event => void send(event)}>
            <label htmlFor={id + '-milestone'}>Cột mốc cần tranh chấp</label>
            <select id={id + '-milestone'} value={milestoneId} disabled={checking} required
              onChange={event => { setMilestoneId(event.target.value); setFormError(''); }}>
              <option value="">Chọn cột mốc</option>
              {allMilestones.data?.map((item, index) => <option key={milestoneIds[index]} value={milestoneIds[index]}>{item.title || 'Cột mốc ' + (index + 1)}</option>)}
            </select>
            {(received || submitted || complete) && <ol className="donor-dispute-steps" aria-label="Tiến trình tranh chấp">
              <li data-current={received} data-done={submitted || complete}>Backend tiếp nhận</li>
              <li data-current={submitted} data-done={complete}>Phát giao dịch</li>
              <li data-current={complete}>Chain xác nhận</li>
            </ol>}
            {(checking || received || submitted || complete || failed || unknown) && <div role="status" className="donor-dispute-notice"
              data-tone={failed && !unknown ? 'coral' : complete ? 'amber' : 'cyan'}>
              {failed && !unknown ? <CircleAlert size={18} aria-hidden="true"/> : complete ? <Clock3 size={18} aria-hidden="true"/> : <Info size={18} aria-hidden="true"/>}
              <div><strong>{checking ? 'Đang gửi yêu cầu' : received ? 'Backend đã tiếp nhận yêu cầu' : submitted ? 'Đã phát giao dịch, đang chờ xác nhận'
                : complete ? 'Giao dịch mở tranh chấp đã được xác nhận' : failed && !unknown ? 'Lần gửi đến chain không thành công' : 'Chưa xác minh được kết quả gửi'}</strong>
                {received && <p>Yêu cầu đang ở hàng đợi. Chưa có xác nhận on-chain.</p>}
                {complete && <p>Trạng thái mở hoặc đóng hiện tại cần đối chiếu trên contract. Qua 7 ngày không đồng nghĩa đã đóng.</p>}
                {explorer && <a href={explorer} target="_blank" rel="noreferrer">Xem giao dịch <ArrowUpRight size={14} aria-hidden="true"/></a>}
              </div>
            </div>}
            {!awaitingContribution && !complete && !received && !submitted && !unknown && <div className="donor-dispute-proof-input">
              <Input key={milestoneId} id={id + '-code'} name="disputeCode" type="password" autoComplete="off"
                autoCapitalize="off" spellCheck={false} maxLength={70} required disabled={checking}
                aria-invalid={Boolean(formError)} aria-describedby={id + '-code-hint'}
                label="Mã tranh chấp" placeholder="Dán mã bạn đã lưu"/>
              <p id={id + '-code-hint'}>Mã được kiểm tra trên trình duyệt. Backend chỉ nhận bằng chứng cho cột mốc đã chọn.</p>
              <Button type="submit" className="donor-dispute-button" disabled={!milestoneId || chain.isError} loading={checking}>Gửi yêu cầu tranh chấp</Button>
            </div>}
            {formError && <p role="alert" className="donor-dispute-notice" data-tone="coral">{formError}</p>}
          </form>}
          <Button type="button" variant="outline" className="donor-dispute-button" loading={chain.isFetching} disabled={checking}
            onClick={() => void Promise.all([chain.refetch(), allMilestones.refetch()]).then(([fresh]) => {
              if (fresh.isSuccess && fresh.data.onChain && fresh.data.campaignId === campaignId && milestoneId) {
                setUncertain(previous => {
                  const next = new Set(previous);
                  next.delete(milestoneId);
                  return next;
                });
                setFormError('');
              }
            })}>Kiểm tra trạng thái</Button>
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
