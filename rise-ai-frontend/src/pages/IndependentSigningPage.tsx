import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { Address, Instruction } from '@solana/kit';
import { Link, useSearchParams } from 'react-router';
import { listActiveCampaigns, listCampaignMilestones } from '@/api/campaigns';
import { clusterOf, readCampaign, readEscrowConfig, refusal, signAndSend, UnconfirmedTransaction, type Cluster } from '@/api/solana';
import { getChainConfig } from '@/api/transparency';
import { Container } from '@/components/layout/Container';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { publicSigner } from '@/lib/co-signer';
import {
  attestReserves, baseUnitsToVnd, closeDonorDispute, confirmReceipt, coSignRelease, liftGuardianHold, placeGuardianHold, ReservationStatus, uuidText,
} from '@/lib/escrow-program';
import { formatVnd } from '@/lib/format';
import { connectPhantom, type WalletAccount } from '@/lib/phantom';
import { explorerLink } from '@/lib/solana-explorer';

const refusals: Partial<Record<string, string>> = {
  NotAuthorized: 'Ví này không giữ vai trò cần thiết.',
  NotBeneficiary: 'Chỉ ví thụ hưởng của chiến dịch mới xác nhận được.',
  AlreadyRecorded: 'Việc này đã được ghi nhận trước đó.',
  InvalidRecordStatus: 'Trạng thái hiện tại không cho phép thao tác này.',
  NotExpired: 'Chưa hết hạn, chỉ Guardian mới thực hiện được.',
  BadTerms: 'Kỳ chứng thực phải lớn hơn kỳ gần nhất.',
};

function failure(error: unknown) {
  const name = refusal(error);
  if (name) return 'Chương trình từ chối: ' + (refusals[name] ?? name);
  if (error instanceof UnconfirmedTransaction) return 'Đã gửi nhưng chưa thấy xác nhận. Kiểm tra giao dịch trước khi ký lại.';
  return 'Chưa hoàn tất. Bạn đã từ chối ký, ví thiếu SOL trả phí, hoặc mất kết nối với mạng Solana.';
}

const moment = (seconds: bigint) => new Date(Number(seconds) * 1000).toLocaleString('vi-VN');
const sha256 = async (bytes: BufferSource) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const field = (form: HTMLFormElement, name: string) => String(new FormData(form).get(name) ?? '').trim();

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return <Card className="mt-6">
    <h2 className="text-lg font-bold text-brand-ink">{title}</h2>
    <p className="mt-1 text-sm leading-6 text-muted">{hint}</p>
    <div className="mt-4 grid gap-4">{children}</div>
  </Card>;
}

function Row({ title, lines, action }: { title: string; lines: string[]; action?: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border p-4">
    <div className="min-w-0 text-sm leading-6">
      <p className="font-semibold text-copy">{title}</p>
      {lines.map(line => <p key={line} className="break-all text-muted">{line}</p>)}
    </div>
    {action}
  </div>;
}

type Sign = (build: (wallet: Address) => Promise<Instruction>) => void;

function useSigning(cluster: Cluster, wallet: WalletAccount | undefined, refresh: () => void) {
  const signing = useMutation({
    mutationFn: async (build: (wallet: Address) => Promise<Instruction>) =>
      signAndSend(cluster, wallet!, await build(wallet!.address as Address)),
    onSettled: refresh,
  });
  return { ...signing, sign: ((build) => signing.mutate(build)) satisfies Sign };
}

function Campaign({ cluster, campaignId, wallet, guardian, coSigner, busy, sign, reading }: {
  cluster: Cluster; campaignId: string; wallet?: string; guardian: string; coSigner: string; busy: boolean; sign: Sign;
  reading: ReturnType<typeof useCampaign>;
}) {
  const milestones = useQuery({ queryKey: ['signing', 'milestones', campaignId], queryFn: () => listCampaignMilestones(campaignId) });
  if (reading.isPending) return <div className="mt-6"><StatusMessage title="Đang đọc dữ liệu từ Solana…" /></div>;
  if (reading.isError) return <div className="mt-6"><StatusMessage error title="Chưa đọc được dữ liệu từ Solana" detail="Mạng có thể đang bận. Hãy bấm Đọc lại từ Solana." /></div>;
  const chain = reading.data;
  if (!chain) return <div className="mt-6"><StatusMessage title="Chiến dịch này chưa có trên blockchain" /></div>;

  const milestoneName = (id: string) => milestones.data?.find(item => item.id === id)?.title ?? 'Cột mốc ' + id;
  const isGuardian = wallet === guardian;
  const { program } = cluster;
  const now = BigInt(Math.floor(Date.now() / 1000));
  const awaiting = chain.reservations.filter(item => item.status === ReservationStatus.Reserved && item.coSignedAt === 0n);
  const paid = chain.reservations.filter(item => item.payoutRecordedAt > 0n && item.receiptConfirmedAt === 0n);
  const holds = chain.holds.filter(item => item.open);
  const disputes = chain.disputes.filter(item => item.open);

  function hold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const [milestoneId, reason] = [field(form, 'milestone'), field(form, 'reason')];
    sign(async signer => placeGuardianHold(program, signer, chain!.address, milestoneId, crypto.randomUUID(), await sha256(new TextEncoder().encode(reason))));
  }

  return <>
    <Section title="Đồng thuận giải ngân" hint="Co-signer độc lập xem số tiền và cột mốc đọc trực tiếp từ blockchain rồi mới ký.">
      {awaiting.length ? awaiting.map(item => <Row key={item.address} title={milestoneName(uuidText(item.milestoneId))}
        lines={[formatVnd(baseUnitsToVnd(item.amount)) + ' (mô phỏng)', 'Yêu cầu ' + uuidText(item.requestId)]}
        action={wallet === coSigner && <Button disabled={busy} onClick={() => sign(signer => coSignRelease(program, signer, chain.address, item.address))}>Ký đồng thuận</Button>} />)
        : <p className="text-sm text-muted">Không có đề nghị nào đang chờ đồng thuận.</p>}
    </Section>
    <Section title="Xác nhận đã nhận tiền" hint={'Chỉ ví thụ hưởng ' + publicSigner(chain.beneficiary) + ' ký được, sau khi khoản chuyển khoản mô phỏng đã được ghi nhận.'}>
      {paid.length ? paid.map(item => <Row key={item.address} title={milestoneName(uuidText(item.milestoneId))}
        lines={[formatVnd(baseUnitsToVnd(item.amount)) + ' (mô phỏng)', 'Ghi nhận chuyển khoản lúc ' + moment(item.payoutRecordedAt)]}
        action={wallet === chain.beneficiary && <Button disabled={busy} onClick={() => sign(signer => confirmReceipt(program, signer, chain.address, item.address))}>Xác nhận đã nhận</Button>} />)
        : <p className="text-sm text-muted">Không có khoản nào đang chờ xác nhận.</p>}
    </Section>
    <Section title="Lệnh giữ của Guardian" hint="Lệnh giữ chặn giải ngân của một cột mốc tối đa 14 ngày. Hết hạn thì bất kỳ ví nào cũng gỡ được.">
      {holds.map(item => <Row key={item.address} title={milestoneName(uuidText(item.milestoneId))}
        lines={['Đặt lúc ' + moment(item.placedAt), 'Hết hạn ' + moment(item.expiresAt)]}
        action={wallet && (isGuardian || now >= item.expiresAt) && <Button variant="outline" disabled={busy} onClick={() => sign(signer => liftGuardianHold(program, signer, chain.address, item.address))}>Gỡ lệnh giữ</Button>} />)}
      {!holds.length && <p className="text-sm text-muted">Không có lệnh giữ nào đang mở.</p>}
      {isGuardian && milestones.isSuccess && <form onSubmit={hold} className="grid gap-4 border-t border-border pt-4">
        <label htmlFor="hold-milestone" className="text-sm font-semibold text-copy">Cột mốc cần giữ
          <select id="hold-milestone" name="milestone" required className="mt-2 block min-h-11 w-full rounded-xl border border-border bg-surface px-3 py-2">
            {milestones.data.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
        <Input id="hold-reason" name="reason" label="Lý do" required maxLength={500} placeholder="Blockchain chỉ lưu mã băm, hãy tự công bố nội dung này" />
        <Button type="submit" disabled={busy}>Đặt lệnh giữ</Button>
      </form>}
    </Section>
    <Section title="Tranh chấp của nhà hảo tâm" hint="Mỗi tranh chấp chặn một cột mốc tối đa 7 ngày. Trước hạn chỉ Guardian đóng được.">
      {disputes.length ? disputes.map(item => <Row key={item.address} title={milestoneName(uuidText(item.milestoneId))}
        lines={['Khoản đóng góp ' + uuidText(item.donationId), 'Hết hạn ' + moment(item.expiresAt)]}
        action={wallet && (isGuardian || now >= item.expiresAt) && <Button variant="outline" disabled={busy} onClick={() => sign(signer => closeDonorDispute(program, signer, chain.address, item.address))}>Đóng tranh chấp</Button>} />)
        : <p className="text-sm text-muted">Không có tranh chấp nào đang mở.</p>}
    </Section>
  </>;
}

function useCampaign(cluster: Cluster, campaignId: string) {
  return useQuery({
    queryKey: ['signing', 'campaign', campaignId], queryFn: () => readCampaign(cluster, campaignId),
    enabled: Boolean(campaignId), refetchInterval: 30_000,
  });
}

function Attestation({ cluster, latest, held, busy, sign }: { cluster: Cluster; latest: bigint; held: bigint; busy: boolean; sign: Sign }) {
  function attest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const statement = new FormData(form).get('statement') as File;
    sign(async signer => attestReserves(cluster.program, signer, latest + 1n, BigInt(field(form, 'balance')), await sha256(await statement.arrayBuffer())));
  }
  return <Section title="Chứng thực số dư" hint={'Blockchain đang ghi nhận ký quỹ ' + formatVnd(baseUnitsToVnd(held)) + ' (mô phỏng). Đây sẽ là kỳ ' + (latest + 1n) + '.'}>
    <form onSubmit={attest} className="grid gap-4">
      <Input id="attest-balance" name="balance" label="Số dư ngân hàng theo sao kê (VND)" required inputMode="numeric" pattern="\d{1,15}" title="Chỉ nhập chữ số" />
      <Input id="attest-statement" name="statement" label="Tệp sao kê (chỉ tính mã băm trên máy bạn, không tải lên)" type="file" required />
      <Button type="submit" disabled={busy}>Ký chứng thực</Button>
    </form>
  </Section>;
}

function Workbench({ cluster, explorerTxUrl }: { cluster: Cluster; explorerTxUrl?: string | null }) {
  const [params, setParams] = useSearchParams();
  const campaignId = params.get('campaign') ?? '';
  const [wallet, setWallet] = useState<WalletAccount>();
  const disconnect = useRef<() => void>(undefined);
  useEffect(() => () => disconnect.current?.(), []);
  const campaigns = useQuery({ queryKey: ['signing', 'campaigns'], queryFn: () => listActiveCampaigns({ size: 24 }) });
  const escrow = useQuery({ queryKey: ['signing', 'config'], queryFn: () => readEscrowConfig(cluster) });
  const reading = useCampaign(cluster, campaignId);
  const signing = useSigning(cluster, wallet, () => { void escrow.refetch(); if (campaignId) void reading.refetch(); });
  const connecting = useMutation({
    mutationFn: async () => {
      disconnect.current?.();
      const connection = await connectPhantom(setWallet);
      disconnect.current = connection?.disconnect;
      return connection;
    },
    onSuccess: connection => setWallet(connection?.account),
  });
  if (escrow.isPending) return <StatusMessage title="Đang đọc cấu hình từ Solana…" />;
  if (escrow.isError) return <StatusMessage error title="Chưa đọc được chương trình ký quỹ trên Solana" detail="Kiểm tra kết nối mạng rồi tải lại trang." />;

  const { guardian, coSigner, reservesPeriod, totalHeld } = escrow.data;
  const role = wallet?.address === guardian ? 'Guardian' : wallet?.address === coSigner ? 'Co-signer độc lập'
    : wallet && wallet.address === reading.data?.beneficiary ? 'Ví thụ hưởng của chiến dịch này' : 'Không giữ vai trò độc lập';
  const options = campaigns.data?.data ?? [];
  const signature = signing.data ?? (signing.error instanceof UnconfirmedTransaction ? signing.error.signature : undefined);
  const receipt = explorerLink(explorerTxUrl, signature);

  return <>
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-semibold text-copy">{wallet ? 'Ví ' + publicSigner(wallet.address) : 'Chưa kết nối ví'}</p>
          <p className="text-sm text-muted">{wallet ? role : 'Bạn vẫn xem được dữ liệu. Cần ví để ký.'}</p>
        </div>
        <Button loading={connecting.isPending} variant={wallet ? 'outline' : 'primary'} onClick={() => connecting.mutate()}>{wallet ? 'Kết nối lại' : 'Kết nối Phantom'}</Button>
      </div>
      {connecting.isSuccess && !connecting.data && <p role="alert" className="mt-3 text-sm text-danger">Chưa tìm thấy Phantom. Cài tiện ích từ <a className="underline" href="https://phantom.com/download" target="_blank" rel="noopener noreferrer">phantom.com</a> rồi tải lại trang.</p>}
      {connecting.isError && <p role="alert" className="mt-3 text-sm text-danger">Ví chưa cho phép kết nối.</p>}
      <label htmlFor="signing-campaign" className="mt-5 block text-sm font-semibold text-copy">Chiến dịch
        <select id="signing-campaign" value={campaignId} onChange={event => { signing.reset(); setParams(event.target.value ? { campaign: event.target.value } : {}); }}
          className="mt-2 block min-h-11 w-full rounded-xl border border-border bg-surface px-3 py-2">
          <option value="">Chọn chiến dịch</option>
          {campaignId && !options.some(item => item.id === campaignId) && <option value={campaignId}>{campaignId}</option>}
          {options.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{campaigns.isError ? 'Chưa tải được danh sách chiến dịch. ' : ''}Không thấy chiến dịch? Mở trang này từ trang chi tiết của chiến dịch.</p>
        {campaignId && <Button variant="outline" loading={reading.isFetching} onClick={() => void reading.refetch()}>Đọc lại từ Solana</Button>}
      </div>
    </Card>
    <div aria-live="polite">
      {signing.isPending && <div className="mt-6"><StatusMessage title="Đang chờ ký và xác nhận" detail="Kiểm tra nội dung trong Phantom trước khi đồng ý." /></div>}
      {signing.isSuccess && <div className="mt-6"><StatusMessage title="Solana đã xác nhận giao dịch" /></div>}
      {signing.isError && <div className="mt-6"><StatusMessage error title="Giao dịch chưa thành công" detail={failure(signing.error)} /></div>}
      {receipt && <a className="mt-2 inline-block text-sm font-semibold text-brand underline" href={receipt} target="_blank" rel="noopener noreferrer">Xem trên Solana Explorer</a>}
    </div>
    {wallet?.address === guardian && <Attestation cluster={cluster} latest={reservesPeriod} held={totalHeld} busy={signing.isPending} sign={signing.sign} />}
    {campaignId && <Campaign key={campaignId} cluster={cluster} campaignId={campaignId} wallet={wallet?.address} guardian={guardian} coSigner={coSigner}
      busy={signing.isPending} sign={signing.sign} reading={reading} />}
  </>;
}

export default function IndependentSigningPage() {
  const chain = useQuery({ queryKey: ['transparency', 'chain'], queryFn: getChainConfig });
  const cluster = useMemo(() => clusterOf(chain.data), [chain.data]);
  return <Container className="py-10">
    <p className="text-xs font-bold uppercase tracking-widest text-brand">Minh bạch / Ký độc lập</p>
    <h1 className="mt-2 text-3xl font-extrabold text-brand-ink">Ký độc lập bằng Phantom</h1>
    <p className="mb-6 mt-3 max-w-3xl leading-7 text-muted">Guardian, Co-signer và người thụ hưởng ký bằng ví của chính mình. Trang này đọc và gửi thẳng tới Solana, không qua máy chủ Rise AI. Mọi khoản tiền đều là mô phỏng. <Link to="/transparency" className="font-semibold text-brand underline">Xem trang minh bạch</Link></p>
    {cluster ? <Workbench cluster={cluster} explorerTxUrl={chain.data?.explorerTxUrl} />
      : chain.isPending ? <StatusMessage title="Đang kiểm tra mạng…" />
      : chain.isError ? <StatusMessage error title="Chưa tải được cấu hình mạng" detail="Hãy tải lại trang sau ít phút." />
      : <StatusMessage title="Chưa thể ký lúc này" detail="Hệ thống đang dùng ký quỹ mô phỏng hoặc chưa kết nối được Solana." />}
  </Container>;
}
