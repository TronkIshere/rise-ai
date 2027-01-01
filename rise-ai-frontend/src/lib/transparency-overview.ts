import { summarize } from './activity.ts';
import { escrowMode, isAddress } from './escrow-status.ts';
import { anchorView, histories } from './history-anchor.ts';
import { reserveAttestationView } from './reserve-attestation.ts';
import { topics } from './status-guide.ts';

type Read<T> = { status: 'pending' | 'error' | 'success'; data?: T };
type Config = NonNullable<Parameters<typeof escrowMode>[1]> &
  Partial<
    Record<
      'programAddress' | 'mintAddress' | 'beneficiaryAddress' | 'guardianAddress' | 'coSignerAddress',
      string | null
    >
  >;
type Reserve = NonNullable<Parameters<typeof reserveAttestationView>[1]> & {
  bankBalance?: number | null;
  heldAtAttestation?: number | null;
};
type Anchors = {
  onChain: boolean;
  anchors: (NonNullable<Parameters<typeof anchorView>[0]> & { kind: string })[];
};
type Activity = {
  onChain: boolean;
  available: boolean;
  items: Parameters<typeof summarize>[0];
  unrecordedCount: number;
};
type Metric = [string, string];
type Tone = 'mint' | 'gold' | 'red' | 'blue' | 'sage';
export type Summary = {
  tone: Tone;
  badge: string;
  title: string;
  desc: string;
  metrics: Metric[];
  note: string;
  more: string;
};
function row(
  tone: Tone,
  badge: string,
  title: string,
  desc: string,
  a: Metric,
  b: Metric,
  note: string,
  more: string,
): Summary {
  return { tone, badge, title, desc, metrics: [a, b], note, more };
}
export function groupOf({ tone }: Summary) {
  if (tone === 'gold' || tone === 'red') return 'attention';
  if (tone === 'sage') return 'unknown';
  return 'normal';
}
function unknown(
  source: string,
  badge = 'Chưa rõ',
  title = 'Chưa đủ dữ liệu',
  desc = 'Chưa có đủ thông tin để đối chiếu nguồn này.',
) {
  return row(
    'sage',
    badge,
    title,
    desc,
    ['Nguồn', source],
    ['Kết quả', 'Chưa rõ'],
    'Thiếu dữ liệu không phải bằng chứng sai lệch.',
    'Chờ nguồn dữ liệu khả dụng trước khi kết luận. Không diễn giải giá trị còn thiếu thành số 0.',
  );
}
function unavailable(source: string, status: Read<unknown>['status']) {
  return status === 'pending'
    ? unknown(source, 'Đang tải', 'Đang lấy dữ liệu', 'Đang chờ phản hồi từ hệ thống.')
    : status === 'error'
      ? unknown(
          source,
          'Lỗi kết nối',
          'Không tải được dữ liệu',
          'Hãy thử lại ở mục chi tiết bên dưới.',
        )
      : unknown(source);
}
const guide = row(
  'blue',
  'Hướng dẫn',
  'Đọc kết quả đối chiếu',
  'Tìm hiểu ý nghĩa của từng trạng thái qua các ví dụ về dự trữ, dấu ghi và giao dịch.',
  ['Chủ đề', topics.length + ' nhóm'],
  ['Tình huống', topics.reduce((n, t) => n + t.examples.length, 0) + ' ví dụ'],
  'Đây là tài liệu hướng dẫn, không tính vào số cảnh báo.',
  'Ví dụ trong hướng dẫn dùng dữ liệu mô phỏng. Hãy thử câu hỏi bên dưới để kiểm tra cách hiểu của bạn.',
);
function escrow(c: Config) {
  const count = [
    c.programAddress,
    c.mintAddress,
    c.beneficiaryAddress,
    c.guardianAddress,
    c.coSignerAddress,
  ].filter(isAddress).length;
  const paused = c.paused === true;
  const active = c.paused === false;
  return row(
    paused ? 'gold' : active && count === 5 ? 'mint' : 'sage',
    paused ? 'Tạm dừng' : !active ? 'Chưa rõ' : count === 5 ? 'Hoạt động' : 'Thiếu địa chỉ',
    paused
      ? 'Chương trình đang tạm dừng'
      : active
        ? 'Chương trình đang hoạt động'
        : 'Chưa rõ trạng thái chương trình',
    !active && !paused
      ? 'Chưa có thông tin chương trình có đang tạm dừng hay không.'
      : paused
        ? 'Chưa có thông tin về thời điểm hoạt động trở lại.'
        : 'Chương trình ký quỹ đang hoạt động trên Solana Devnet.',
    ['Mạng', 'Solana Devnet'],
    ['Địa chỉ hợp lệ', count + ' / 5'],
    count < 5
      ? 'Một số địa chỉ chưa được công bố hoặc không hợp lệ.'
      : 'Trạng thái này không xác nhận tiền đã đến người nhận.',
    'Kết quả đối chiếu địa chỉ không xác minh chủ sở hữu ví hay trạng thái của một giao dịch cụ thể.',
  );
}
const validAmount = (n: unknown): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0;
function amount(n?: number | null) {
  if (!validAmount(n)) return 'Chưa rõ';
  if (n >= 1_000_000 && n % 1_000_000 === 0)
    return (n / 1_000_000).toLocaleString('vi-VN') + ' triệu ₫';
  return n.toLocaleString('vi-VN', { maximumFractionDigits: 18 }) + ' ₫';
}
function reserve(q: Read<Reserve>) {
  const v = reserveAttestationView(q.status, q.data);
  if (v.kind === 'absent')
    return unknown(
      'Guardian',
      'Chưa có',
      'Chưa có chứng thực',
      'Chưa có số dư ngân hàng được xác nhận để đối chiếu.',
    );
  if (!q.data || v.kind !== 'attested') return unavailable('Dự trữ', q.status);
  const { bankBalance: bank, heldAtAttestation: held, gap } = q.data;
  const stale = v.freshness === 'stale';
  const fresh = v.freshness === 'fresh';
  const complete =
    validAmount(bank) && validAmount(held) && typeof gap === 'number' && Number.isFinite(gap);
  const date = v.attestedAt
    ? new Date(v.attestedAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
    : null;
  const when = stale
    ? 'Chứng thực đã quá 7 ngày.'
    : fresh
      ? 'Chứng thực còn hạn.'
      : 'Chưa xác định được độ mới của chứng thực.';
  const label = v.positiveGap
    ? 'Chênh lệch'
    : stale
      ? 'Quá hạn'
      : !fresh || !complete
        ? 'Chưa rõ'
        : 'Còn hạn';
  const title = v.positiveGap
    ? 'Số dư thấp hơn ' + amount(gap)
    : stale
      ? 'Chứng thực đã quá 7 ngày'
      : !complete
        ? 'Thiếu số liệu đối chiếu'
        : bank === held && gap === 0
          ? 'Số dư tại mốc khớp nhau'
          : 'Số dư tại kỳ chứng thực';
  return row(
    v.positiveGap ? 'red' : stale ? 'gold' : label === 'Chưa rõ' ? 'sage' : 'mint',
    label,
    title,
    (date ? 'Ngày xác nhận ' + date + '. ' : '') +
      (stale && !v.positiveGap ? 'Cần bản chứng thực mới hơn.' : when),
    ['Ngân hàng', amount(bank)],
    ['Ký quỹ', amount(held)],
    'Số liệu VND mô phỏng tại thời điểm chứng thực, không phải số dư hiện tại.',
    when + ' Độ mới và chênh lệch là hai thông tin riêng. Quá hạn không đồng nghĩa với thiếu tiền.',
  );
}
function history(q: Read<Anchors>) {
  const d = q.data;
  if (q.status !== 'success' || d?.onChain !== true || !Array.isArray(d.anchors))
    return unavailable('Dấu ghi', q.status);
  const views = histories.map((kind) => anchorView(d.anchors.find((r) => r.kind === kind)));
  const matches = views.filter((v) => v.kind === 'match').length;
  const issues = views.filter((v) => ['different', 'short', 'conflict'].includes(v.kind)).length;
  const all = matches === histories.length;
  const none = views.every((v) => v.kind === 'waiting');
  const ledger = views[0];
  const detail = all && ledger?.delta != null && ledger.anchored != null;
  return row(
    issues ? 'red' : all ? 'mint' : 'sage',
    issues ? 'Cần xem xét' : all ? 'Khớp' : none ? 'Chưa ghi dấu' : 'Chưa rõ',
    issues
      ? issues + ' sổ cần đối chiếu lại'
      : all
        ? 'Ba sổ khớp tại mốc ghi dấu'
        : none
          ? 'Chưa có mốc đối chiếu'
          : 'Chưa xác minh đủ ba sổ',
    'Kiểm tra sổ ký quỹ, nhật ký kiểm toán và cảnh báo giám sát theo từng mốc.',
    detail
      ? ['Sổ ký quỹ tại mốc', ledger.anchored.toLocaleString('vi-VN') + ' bản ghi']
      : ['Sổ khớp', matches + ' / 3'],
    detail
      ? ['Thêm sau mốc', ledger.delta.toLocaleString('vi-VN') + ' bản ghi']
      : ['Chưa xác minh', 3 - matches - issues + ' sổ'],
    issues
      ? 'Kiểm tra sai lệch hoặc mâu thuẫn trước khi kết luận.'
      : 'Bản ghi thêm sau mốc nằm ngoài lần đối chiếu này.',
    'Chỉ so sánh các bản ghi thuộc phạm vi của dấu đã lưu. Thiếu bản ghi hoặc sai lệch chưa xác định được nguyên nhân.',
  );
}
function journal(q: Read<Activity>, page: number) {
  const d = q.data;
  if (
    q.status !== 'success' ||
    d?.onChain !== true ||
    d.available !== true ||
    !Array.isArray(d.items)
  )
    return unavailable('Nhật ký', q.status);
  const { counts: c, total, mismatch } = summarize(d.items, d.unrecordedCount);
  const n = c.UNRECORDED;
  const unclear = total === null || c.UNKNOWN > 0 || !d.items.length;
  const title = mismatch
    ? 'Số liệu chưa thống nhất'
    : n
      ? n + ' giao dịch chưa ghi nhận'
      : !d.items.length
        ? 'Chưa có giao dịch'
        : unclear
          ? 'Chưa đủ thông tin đối chiếu'
          : 'Không có giao dịch cần xem xét';
  return row(
    n || mismatch ? 'red' : unclear ? 'sage' : 'mint',
    n || mismatch ? 'Cần xem xét' : unclear ? 'Chưa rõ' : 'Đã đối chiếu',
    title,
    'Trang ' +
      page +
      ' có ' +
      d.items.length +
      ' giao dịch, gồm ' +
      c.INDEPENDENT +
      ' giao dịch ví độc lập và ' +
      c.REVERTED +
      ' giao dịch đã hoàn tác.',
    ['Đã ghi nhận', String(c.RECORDED)],
    ['Chưa ghi nhận', String(n)],
    mismatch
      ? 'Hệ thống báo ' + total + ' giao dịch chưa ghi nhận, khác với danh sách trên trang này.'
      : c.UNKNOWN
        ? 'Có ' + c.UNKNOWN + ' giao dịch chưa phân loại được.'
        : 'Kết quả chỉ áp dụng cho trang nhật ký đang xem.',
    'Một giao dịch được ghi nhận chưa xác nhận người thụ hưởng đã nhận tiền. Kiểm tra mã giao dịch và thời điểm đồng bộ.',
  );
}
export function overview(
  chain: Read<Config>,
  reserves: Read<Reserve>,
  anchors: Read<Anchors>,
  activity: Read<Activity>,
  page: number,
) {
  const mode = escrowMode(chain.status, chain.data);
  if (chain.data && (mode === 'active' || mode === 'paused' || mode === 'unknown'))
    return [
      escrow(chain.data),
      reserve(reserves),
      history(anchors),
      guide,
      journal(activity, page),
    ];
  const blocked =
    mode === 'offchain'
      ? unknown(
          'Cấu hình',
          'Ngoài chuỗi',
          'Ký quỹ ngoài chuỗi',
          'Hệ thống đang dùng ký quỹ mô phỏng ngoài blockchain.',
        )
      : mode === 'wrongNetwork'
        ? unknown(
            'Cấu hình',
            'Sai mạng',
            'Không phải Solana Devnet',
            'Không thể đối chiếu dữ liệu Devnet trên mạng khác.',
          )
        : unavailable('Cấu hình', chain.status);
  return [blocked, blocked, blocked, guide, blocked];
}
