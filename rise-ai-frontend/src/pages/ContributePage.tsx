import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, Clock3, HeartHandshake, LockKeyhole, ReceiptText, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link, useBeforeUnload, useBlocker, useParams } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { ApiError } from '@/api/client';
import { createDonation } from '@/api/donor';
import { getCampaignBySlug, listCampaignMilestones } from '@/api/campaigns';
import { getChainConfig } from '@/api/transparency';
import { ContributionDisputeCode } from '@/pages/ContributionDisputeCode';
import { disputeMilestoneIds, newDisputeCode, supportsDonorDisputes } from '@/lib/donor-chain-dispute';
import type { CreateDonationRequest, DonationResponse, PaymentMethod } from '@/api/contracts';
import { Container } from '@/components/layout/Container';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FundingProgress } from '@/components/ui/FundingProgress';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { amountLabel, categoryLabel } from '@/lib/campaign-display';
import { donationLabel, paymentMethods } from '@/lib/donor-display';

type DisputeCode = Awaited<ReturnType<typeof newDisputeCode>>;
type RecoveryCode = { key: string; code: string; amount: string; verified: boolean };
const leaveMessage = 'Bạn còn mã tranh chấp chưa lưu. Rise AI không thể cấp lại mã sau khi rời trang. Bạn vẫn muốn rời đi?';

function revealConfirmation(heading: HTMLHeadingElement | null) {
  if (!heading || !window.matchMedia('(max-width: 760px)').matches) return;

  const { top, bottom } = heading.getBoundingClientRect();
  const headerBottom = document.querySelector('header.sticky')?.getBoundingClientRect().bottom ?? 0;
  if (top < headerBottom || bottom > window.innerHeight) {
    heading.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
}

function ContributionFlow({ slug }: { slug: string }) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const campaign = useQuery({
    queryKey: ['campaign', slug], queryFn: () => getCampaignBySlug(slug), enabled: Boolean(slug),
  });
  const [amount, setAmount] = useState('100000');
  const [method, setMethod] = useState<PaymentMethod>('SIMULATED_BANK_TRANSFER');
  const [message, setMessage] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [result, setResult] = useState<DonationResponse | null>(null);
  const [wantCode, setWantCode] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<RecoveryCode[]>([]);
  const [savedKeys, setSavedKeys] = useState<Set<string>>(() => new Set());
  const unsaved = recoveryCodes.some(item => !savedKeys.has(item.key));
  const { state, proceed, reset } = useBlocker(unsaved);
  useEffect(() => {
    if (state !== 'blocked') return;
    if (window.confirm(leaveMessage)) proceed();
    else reset();
  }, [state, proceed, reset]);
  useBeforeUnload(event => {
    if (unsaved) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  const [codeUnavailable, setCodeUnavailable] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [validation, setValidation] = useState('');
  // Keep keys for submitted payloads while the outcome is uncertain, even if the donor edits and reverts.
  const pendingKeys = useRef(new Map<string, { key: string; code?: DisputeCode }>());
  const submitting = useRef(false);
  const create = useMutation({
    mutationFn: ({ campaignId, payload, key }: { campaignId: string; payload: CreateDonationRequest; key: string }) =>
      createDonation(campaignId, payload, key),
    retry: false,
    onSuccess(data) {
      setResult(data);
      void cache.invalidateQueries({ queryKey: ['donor', user?.id] });
      void cache.invalidateQueries({ queryKey: ['campaign', slug] });
      void cache.invalidateQueries({ queryKey: ['public-campaigns'] });
    },
  });
  const current = campaign.data;
  const allowed = current?.campaignStatus === 'ACTIVE' && current.acceptingDonations === true;
  const chain = useQuery({ queryKey: ['transparency', 'chain'], queryFn: getChainConfig, enabled: allowed });
  const offerCode = supportsDonorDisputes(chain.data);
  const rawMinimum = current?.minimumDonationAmount ?? 1;
  const minimum = Number.isFinite(rawMinimum) && rawMinimum > 0 ? Math.ceil(rawMinimum) : 1;

  function updateForm(callback: () => void) {
    setValidation('');
    if (create.isError && !submitting.current) create.reset();
    callback();
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current?.id || !allowed || !user?.roles?.includes('DONOR') || submitting.current || result) return;
    const value = Number(amount);
    if (!Number.isSafeInteger(value) || value < minimum || value <= 0) {
      setValidation('Số tiền mô phỏng phải là số nguyên, tối thiểu ' + amountLabel(minimum, current.currency) + '.');
      return;
    }
    if (!acknowledged) {
      setValidation('Vui lòng xác nhận bạn hiểu đây chỉ là đóng góp mô phỏng.');
      return;
    }
    setValidation('');
    const payload: CreateDonationRequest = {
      amount: value, anonymous, currency: current.currency ?? 'VND',
      donorMessage: message.trim(), paymentMethod: method,
    };
    const signature = JSON.stringify([current.id, payload, wantCode]);
    submitting.current = true;
    try {
      let attempt = pendingKeys.current.get(signature);
      if (!attempt) {
        if (wantCode) {
          if (!offerCode) {
            setValidation('Chưa xác minh được điều kiện tạo mã. Hãy thử lại hoặc bỏ chọn tạo mã.');
            return;
          }
          setPreparing(true);
          try {
            const ids = disputeMilestoneIds(await listCampaignMilestones(current.id));
            if (!ids) {
              setValidation('Chưa có danh sách cột mốc hợp lệ để tạo mã tranh chấp.');
              return;
            }
            attempt = { key: crypto.randomUUID(), code: await newDisputeCode(ids) };
          } catch {
            setValidation('Không thể chuẩn bị mã tranh chấp. Hãy thử lại hoặc bỏ chọn tạo mã.');
            return;
          }
        } else {
          attempt = { key: crypto.randomUUID() };
        }
        pendingKeys.current.set(signature, attempt);
      }
      const { key, code } = attempt;
      const root = code?.root;
      if (code) {
        const recoverable = { key, code: code.code, amount: amountLabel(value, payload.currency), verified: false };
        setRecoveryCodes(previous => previous.some(item => item.key === key) ? previous : [...previous, recoverable]);
      }
      const data = await create.mutateAsync({
        campaignId: current.id, payload: root ? { ...payload, disputeRoot: root } : payload, key,
      });
      if (code) {
        if (data.disputeRoot?.toLowerCase() === root && data.campaignId === current.id) {
          setRecoveryCodes(previous => previous.map(item => item.key === key ? { ...item, verified: true } : item));
        } else {
          setCodeUnavailable(true);
        }
      }
      pendingKeys.current.delete(signature);
    } catch { /* Keep the original key and commitment if the response is lost. */ }
    finally {
      setPreparing(false);
      submitting.current = false;
    }
  }

  const codes = recoveryCodes.map((item, index) => [
    item,
    <ContributionDisputeCode key={item.key} code={item.code}
      pendingLabel={item.verified ? undefined : 'Yêu cầu ' + (index + 1) + ' · ' + item.amount}
      onSaved={() => setSavedKeys(previous => new Set(previous).add(item.key))}/>,
  ] as const);

  return <div className="campaign-flow campaign-contribution-flow">
    <div className="campaign-flow-topband"><Container>
      <Link className="campaign-flow-back" to={'/campaigns/' + encodeURIComponent(slug)}>
        <ArrowLeft size={17} aria-hidden="true"/> Về hồ sơ chiến dịch
      </Link>
    </Container></div>
    <Container className="campaign-flow-container">
      <div className="campaign-flow-status-tags"><span>GHI NHẬN MÔ PHỎNG</span><span className="campaign-flow-tag-warm">KHÔNG THANH TOÁN THẬT</span></div>
      <h1 className="campaign-flow-title">Đồng hành cùng một sáng kiến</h1>
      <p className="campaign-flow-intro">Tạo yêu cầu đóng góp mô phỏng để theo dõi tiến độ trên Rise AI. Không nhập thông tin thẻ, không chuyển tiền và không phát sinh giao dịch thực tế.</p>
      <div className="campaign-flow-contribution-grid">
        <section className="campaign-flow-donation-paper" aria-label="Đóng góp mô phỏng">
          <header className="campaign-flow-contribution-band">
            <span><span className="donor-dispute-icon"><ReceiptText size={18} aria-hidden="true"/></span> Kiểm tra chiến dịch</span>
            <small>Bước 01</small>
          </header>
          <div className="campaign-flow-donation-body">
            {!result && campaign.isPending ? <StatusMessage title="Đang tải thông tin chiến dịch…" /> : null}
            {!result && campaign.isError ? <div className="campaign-flow-retry" role="alert">
              <StatusMessage error title="Không thể tải chiến dịch" detail={campaign.error.message}/>
              <button type="button" onClick={() => void campaign.refetch()}>Thử tải lại</button>
            </div> : null}
            {(campaign.isSuccess || result) && current ?
              <div className="campaign-flow-contribution-heading">
                <span className="campaign-flow-category">{categoryLabel(current.category)}</span>
                <h2>{current.title?.trim() || 'Chiến dịch đang cập nhật tên'}</h2>
                <p>Mục tiêu mô phỏng: {amountLabel(current.targetAmount, current.currency)}</p>
              </div> : null}
            {result ? <div className="campaign-flow-success" role="status">
                <div className="campaign-flow-confirmation-title">
                  <span><CheckCircle2 size={24} aria-hidden="true"/></span>
                  <div><h2 ref={revealConfirmation}>Đã gửi yêu cầu đóng góp mô phỏng</h2>
                    <p>Yêu cầu đã được ghi nhận trong bản mô phỏng.</p></div>
                </div>
                <dl className="campaign-flow-request-info" aria-label="Thông tin yêu cầu">
                  <div className="campaign-flow-request-card">
                    <dt><ReceiptText size={15} aria-hidden="true"/> Mã yêu cầu</dt>
                    <dd>{result.donationCode ?? result.id ?? 'Chưa cập nhật'}</dd>
                  </div>
                  <div className="campaign-flow-request-card" data-pending={result.donationStatus === 'PENDING'}>
                    <dt>Trạng thái Backend</dt>
                    <dd>{result.donationStatus === 'PENDING' && <Clock3 size={19} aria-hidden="true"/>}<span>{donationLabel(result.donationStatus)}</span></dd>
                  </div>
                </dl>
                <p>Yêu cầu không đồng nghĩa đã xác nhận. Chỉ quản trị viên được xử lý và xác nhận trên Backend.</p>
                {codeUnavailable && <p role="alert">Không thể đối chiếu cam kết của yêu cầu vừa gửi.</p>}
                {[...codes].sort(([a], [b]) => Number(b.verified) - Number(a.verified)).map(([, card]) => card)}
                <div className="campaign-flow-actions"><Link to="/donor">Xem lịch sử đóng góp <ArrowUpRight size={16} aria-hidden="true"/></Link>
                  <Link to={'/campaigns/' + encodeURIComponent(slug)}>Về hồ sơ chiến dịch</Link></div>
              </div> : null}
            {!result && campaign.isSuccess && current ? (!allowed ? <div className="campaign-flow-retry" role="status"><StatusMessage
                title="Chiến dịch hiện không nhận đóng góp"
                detail="Backend không cho phép tạo yêu cầu tại trạng thái này. Hãy chọn một chiến dịch ACTIVE đang tiếp nhận đóng góp."/>
                <Link to="/campaigns">Xem chiến dịch khác</Link></div>
              : <form className="campaign-flow-donation-form" onSubmit={(event) => void submit(event)}>
                <h3 className="campaign-flow-form-step"><span aria-hidden="true">02</span> Ghi nhận yêu cầu</h3>
                <div>
                  <Input id="donation-amount" label={'Số tiền mô phỏng (' + (current.currency ?? 'VND') + ')'}
                    className="campaign-flow-field" aria-describedby="donation-amount-help"
                    type="number" inputMode="numeric" min={minimum} max={Number.MAX_SAFE_INTEGER} step="1"
                    required value={amount} onChange={(e) => updateForm(() => setAmount(e.target.value))}/>
                  <p id="donation-amount-help" className="campaign-flow-field-help">Tối thiểu: {amountLabel(minimum, current.currency)}. Đây là con số ghi nhận trong mô phỏng.</p>
                </div>
                <div><label className="campaign-flow-label" htmlFor="donation-method">Phương thức giả lập</label>
                  <select id="donation-method" value={method} onChange={(e) => updateForm(() => setMethod(e.target.value as PaymentMethod))} className="campaign-flow-field">
                    {paymentMethods.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select></div>
                <div><label className="campaign-flow-label" htmlFor="donation-message">Lời nhắn (không bắt buộc)</label>
                  <textarea id="donation-message" rows={2} maxLength={1000} value={message} aria-describedby="donation-message-count"
                    onChange={(e) => updateForm(() => setMessage(e.target.value))} className="campaign-flow-field"/>
                  <p id="donation-message-count" className="campaign-flow-field-help campaign-flow-counter">{message.length} / 1000 ký tự</p></div>
                <label className="campaign-flow-checkbox"><input type="checkbox" checked={anonymous} onChange={(e) => updateForm(() => setAnonymous(e.target.checked))}/>
                  <span>Ẩn tên trên danh sách đóng góp công khai.</span></label>
                {(offerCode || wantCode) && <section className="donor-dispute-card" data-tone="mint" aria-label="Tùy chọn tạo mã tranh chấp">
                  <header className="donor-dispute-head">
                    <label className="campaign-flow-checkbox">
                      <input type="checkbox" checked={wantCode} disabled={preparing || create.isPending} aria-describedby="donation-dispute-hint"
                        onChange={event => updateForm(() => setWantCode(event.target.checked))}/>
                      <span>Tạo mã tranh chấp on-chain</span>
                    </label>
                    <span className="donor-dispute-icon"><ShieldCheck size={19} aria-hidden="true"/></span>
                  </header>
                  <div className="donor-dispute-body"><p id="donation-dispute-hint">Không bắt buộc. Mã cho phép yêu cầu tạm chặn giải ngân một cột mốc khi đủ điều kiện. Rise AI không thể cấp lại mã.</p></div>
                </section>}
                <label className="campaign-flow-checkbox campaign-flow-consent"><input type="checkbox" checked={acknowledged}
                  onChange={(e) => updateForm(() => setAcknowledged(e.target.checked))}/>
                  <span>Tôi hiểu đây là yêu cầu mô phỏng, không chuyển tiền thật và cần Admin xác nhận trên Backend.</span></label>
                {validation ? <p role="alert" className="campaign-flow-error">{validation}</p> : null}
                {create.isError ? <div role="alert" className="campaign-flow-error">
                  <p>Không ghi nhận được yêu cầu: {create.error instanceof ApiError && create.error.status === 401
                    ? 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.'
                    : create.error.message}</p>
                  <p>Bạn có thể thử lại với cùng mã yêu cầu để tránh tạo trùng.</p></div> : null}
                {!create.isPending && !preparing && codes.filter(([item]) => !item.verified).map(([, card]) => card)}
                <Button type="submit" className="campaign-flow-submit"
                  loading={preparing || create.isPending} disabled={!user?.roles?.includes('DONOR') || !acknowledged || Boolean(result)}>
                  <LockKeyhole size={17} aria-hidden="true"/> Gửi yêu cầu mô phỏng <ArrowRight size={17} aria-hidden="true"/>
                </Button>
                <p className="campaign-flow-field-help" role="note">Không nhập dữ liệu ngân hàng, thẻ hoặc thông tin thanh toán thực.</p>
              </form>) : null}
          </div>
        </section>
        <aside className="campaign-flow-contribution-aside" aria-label="Tóm tắt và lưu ý an toàn">
          <header className="campaign-flow-contribution-band">
            <h2><span className="donor-dispute-icon"><HeartHandshake size={18} aria-hidden="true"/></span> Hành trình đóng góp minh bạch</h2>
          </header>
          <div className="campaign-flow-sidebar-body">
            {current ? <div className="campaign-flow-aside-progress"><FundingProgress raised={current.funding?.netRaised} target={current.targetAmount} currency={current.currency}/></div> : null}
            <div className="campaign-flow-safety"><ShieldAlert size={18} aria-hidden="true"/><p><strong>Đây không phải cổng thanh toán.</strong><br/>Khoản đóng góp sẽ ở trạng thái chờ Admin xác nhận. Có thể hủy khi còn PENDING; yêu cầu hoàn tiền chỉ áp dụng theo chính sách với khoản đã xác nhận.</p></div>
            <Link className="campaign-flow-cta-secondary" to="/campaigns">Xem thêm sáng kiến cộng đồng <ArrowRight size={16} aria-hidden="true"/></Link>
          </div>
        </aside>
      </div>
    </Container>
  </div>;
}

/** Keyed by slug so result/idempotency state never leaks across campaigns. */
export function ContributePage() {
  const { slug } = useParams();
  const { user } = useAuth();
  if (!slug) return <Container className="py-16"><StatusMessage error title="Đường dẫn chiến dịch không hợp lệ"/>
    <Link to="/campaigns" className="mt-6 inline-block text-brand underline">Xem chiến dịch khác</Link></Container>;
  return <ContributionFlow key={slug + '|' + user?.id} slug={slug}/>;
}
