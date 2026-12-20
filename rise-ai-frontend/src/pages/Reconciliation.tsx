import { useState } from 'react';
import { RiseIcon, type RiseIconName } from '@/components/ui/RiseIcon';
import { viChain, type ChainDisbursement } from '@/api/transparency';
import { reconcile } from '@/lib/reconciliation';

const labels = {
  waiting: [
    'gold',
    'waiting',
    'Chưa có xác nhận',
    'Đã có giao dịch chi trả. Chưa có xác nhận từ người nhận nên chưa thể kết luận họ đã nhận tiền hay chưa.',
  ],
  confirmed: [
    'mint',
    'signed',
    'Đã xác nhận',
    'Người nhận đã xác nhận cho yêu cầu này. Các yêu cầu khác được theo dõi riêng.',
  ],
  missingPayout: [
    'blue',
    'unknown',
    'Chưa có mã chi trả',
    'Đã giải ngân trên chain. Chưa có mã giao dịch chi trả để đối chiếu.',
  ],
  invalidPayout: [
    'blue',
    'unknown',
    'Mã chi trả không hợp lệ',
    'Chưa thể đối chiếu giao dịch chi trả.',
  ],
  missingRelease: [
    'blue',
    'unknown',
    'Thiếu mã giải ngân',
    'Trạng thái cho biết đã giải ngân nhưng thiếu mã giao dịch hợp lệ. Cần kiểm tra lại dữ liệu.',
  ],
  invalid: [
    'blue',
    'conflict',
    'Thời điểm không hợp lệ',
    'Có dữ liệu xác nhận nhưng không đọc được thời điểm. Chưa thể xác minh mốc nhận tiền.',
  ],
  conflict: [
    'red',
    'conflict',
    'Dữ liệu mâu thuẫn',
    'Trạng thái yêu cầu và dữ liệu giao dịch không nhất quán. Cần đối chiếu lại trước khi kết luận.',
  ],
} as const;
type Label = readonly [string, RiseIconName, string, string];
function describe(item: ChainDisbursement): Label {
  const { state } = reconcile(item);
  if (state !== 'before') return labels[state];
  const title = viChain(item.chainStatus);
  switch (item.chainStatus) {
    case 'HELD_BY_GUARDIAN':
      return [
        'red',
        'hold',
        'Guardian tạm dừng',
        'Yêu cầu vẫn đang tạm dừng. Chưa có dữ liệu giải ngân để đối chiếu.',
      ];
    case 'AWAITING_CO_SIGN':
      return [
        'gold',
        'request',
        'Đang chờ đồng thuận',
        'Cần đồng thuận từ Co-signer độc lập trước khi tiếp tục.',
      ];
    case 'BLOCKED_BY_DISPUTE':
      return ['red', 'dispute', title, 'Yêu cầu đang tạm dừng do tranh chấp.'];
    case 'FAILED':
      return ['red', 'failed', title, 'Chưa thể xác minh việc giải ngân.'];
    case 'CANCELLED_ON_CHAIN':
      return ['sage', 'cancel', title, 'Yêu cầu đã bị hủy.'];
    default:
      return ['blue', 'clock', title, 'Chưa ghi nhận giải ngân cho yêu cầu này.'];
  }
}
const code = (item: ChainDisbursement) => item.requestCode || item.disbursementId;
function Step({
  tone,
  icon,
  title,
  body,
  time,
}: {
  tone: string;
  icon: RiseIconName;
  title: string;
  body: string;
  time?: string | null;
}) {
  return (
    <div className={'step ' + tone}>
      <span className="tile">
        <RiseIcon name={icon} size={28} />
      </span>
      <div>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
      {time && <time>{time}</time>}
    </div>
  );
}
function Detail({ item }: { item: ChainDisbursement }) {
  const [tone, icon, title, note] = describe(item);
  const { release, released, payout, time, conflict, state } = reconcile(item);
  const uncertain = conflict || state === 'invalid';
  return (
    <article className={tone} aria-live="polite">
      <header>
        <div>
          <div className="label">Chi tiết yêu cầu</div>
          <h2>{code(item)}</h2>
        </div>
        <span className="badge">{title}</span>
      </header>
      <div className="steps">
        {released && !conflict ? (
          <Step
            tone={release ? 'mint' : 'blue'}
            icon={release ? 'release' : 'unknown'}
            title="Đã giải ngân trên chain"
            body={
              release
                ? 'Đã ghi nhận giao dịch trên Avalanche Fuji.'
                : 'Thiếu mã giao dịch giải ngân hợp lệ.'
            }
          />
        ) : (
          <Step
            tone={tone}
            icon={icon}
            title={viChain(item.chainStatus)}
            body={conflict ? 'Cần kiểm tra lại trạng thái.' : 'Chưa ghi nhận giải ngân.'}
          />
        )}
        {payout && !conflict ? (
          <Step
            tone="mint"
            icon="queue"
            title="Đã có giao dịch chi trả"
            body="Đã ghi nhận mã giao dịch chi trả cho yêu cầu này."
          />
        ) : (
          <Step
            tone={released || conflict ? 'blue' : 'sage'}
            icon={released || conflict ? 'unknown' : 'lock'}
            title="Giao dịch chi trả"
            body={
              conflict
                ? 'Chưa thể xác minh.'
                : released
                  ? 'Chưa có mã giao dịch hợp lệ.'
                  : 'Chưa đến bước chi trả.'
            }
          />
        )}
        <Step
          tone={uncertain ? tone : time ? 'mint' : released ? 'gold' : 'sage'}
          icon={uncertain ? 'conflict' : time ? 'signed' : released ? 'waiting' : 'lock'}
          title={
            uncertain
              ? 'Chưa thể xác minh'
              : time
                ? 'Người nhận đã xác nhận'
                : 'Xác nhận của người nhận'
          }
          body={
            uncertain
              ? title
              : time
                ? 'Đã ghi nhận thời điểm xác nhận.'
                : released
                  ? 'Chưa ghi nhận thời điểm xác nhận.'
                  : 'Chưa đến bước xác nhận.'
          }
          time={time}
        />
      </div>
      <div className="detail">
        <p>{note}</p>
        <details>
          <summary>Xem dữ liệu đối chiếu</summary>
          <div className="data">
            <b>Trạng thái trên chain</b>
            <code>{item.chainStatus || '—'}</code>
            <b>Mã giải ngân</b>
            <code>{item.releaseTxHash || '—'}</code>
            <b>Mã chi trả</b>
            <code>{item.payoutTxHash || '—'}</code>
            <b>Thời điểm xác nhận (UTC+7)</b>
            <code>{time ?? (item.receiptConfirmedAt == null ? '—' : 'Chưa xác minh')}</code>
          </div>
        </details>
      </div>
    </article>
  );
}
const notices = {
  loading: ['loading', 'Đang tải', 'Đang lấy dữ liệu đối chiếu…'],
  error: ['failed', 'Lỗi kết nối', 'Chưa tải được dữ liệu. Vui lòng thử lại.'],
  empty: ['empty', 'Chưa có yêu cầu', 'Chiến dịch chưa có yêu cầu giải ngân nào.'],
  offchain: [
    'offchain',
    'Ký quỹ mô phỏng',
    'Chiến dịch này không sử dụng ký quỹ on-chain. Không có giao dịch để đối chiếu.',
  ],
  unavailable: [
    'unknown',
    'Mạng không khả dụng',
    'Chưa thể xác minh dữ liệu Avalanche Fuji. Hãy thử lại sau.',
  ],
} as const;
export function Reconciliation({
  items,
  mode,
  retry,
}: {
  items: ChainDisbursement[];
  mode: keyof typeof notices | null;
  retry: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [id, setId] = useState<string>();
  const current = items.find((x) => x.disbursementId === id) ?? items[0];
  const notice = mode ? notices[mode] : null;
  return (
    <section className="u11" aria-label="Đối chiếu giải ngân">
      <div className="hero">
        <div>
          <div className="label">Chi tiết chiến dịch / Minh bạch</div>
          <h2>Đối chiếu giải ngân</h2>
          <p>Theo dõi từng yêu cầu từ lúc giải ngân đến khi người nhận xác nhận.</p>
        </div>
        <svg
          className="art"
          viewBox="0 0 260 178"
          aria-hidden="true"
          stroke="var(--u11-102d25)"
          strokeWidth="3.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <circle
            cx="133"
            cy="90"
            r="81"
            fill="none"
            stroke="var(--u11-60b596)"
            strokeWidth="1.4"
            strokeDasharray="5 7"
          />
          <g transform="rotate(-12 120 90)">
            <path
              fill="var(--u11-187e69)"
              d="M77 22h101v141l-13-8-13 8-13-8-13 8-13-8-13 8-13-8-10 8Z"
            />
            <path
              fill="var(--u11-fff7dc)"
              d="M69 14h101v141l-13-8-13 8-13-8-13 8-13-8-13 8-13-8-10 8Z"
            />
            <path fill="var(--u11-ffb449)" d="M69 14h101v28H69z" />
            <path d="M83 28h41M83 60h70m-70 15h50m-50 15h35M83 125h26" />
            <path strokeDasharray="3 6" d="M82 106h73" />
          </g>
          <circle cx="171" cy="115" r="40" fill="var(--u11-168b6d)" />
          <circle cx="166" cy="109" r="40" fill="var(--u11-48deaa)" />
          <path d="m145 108 14 14 26-28" strokeWidth="10" fill="none" />
          <path d="m145 107 14 14 26-28" stroke="var(--u11-fff8df)" strokeWidth="4" fill="none" />
          <path fill="var(--u11-ffca68)" d="m211 26 5 16 15 5-15 5-5 16-5-16-15-5 15-5Z" />
          <path fill="var(--u10-8ddaf6)" d="m32 83 4 12 12 4-12 4-4 12-4-12-12-4 12-4Z" />
        </svg>
      </div>
      <div className="layout">
        <aside>
          <div>
            <div className="bar">
              <h3>Yêu cầu giải ngân</h3>
              {!notice && <span>{items.length}</span>}
              <button
                type="button"
                className="request-toggle"
                aria-label="Yêu cầu giải ngân"
                aria-controls="reconciliation-requests"
                aria-expanded={expanded}
                onClick={() => setExpanded((value) => !value)}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="24"
                  height="24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  {!expanded && <path d="M12 5v14" />}
                </svg>
              </button>
            </div>
            <div className="list" id="reconciliation-requests" hidden={!expanded}>
              {notice &&
                (mode === 'offchain' ? 'Không có giao dịch on-chain để đối chiếu.' : notice[1])}
              {!notice &&
                items.map((item) => {
                  const [tone, icon, title] = describe(item);
                  return (
                    <button
                      type="button"
                      key={item.disbursementId}
                      className={'item ' + tone}
                      aria-pressed={current === item}
                      onClick={() => setId(item.disbursementId)}
                    >
                      <span className="tile">
                        <RiseIcon name={icon} size={28} />
                      </span>
                      <span>
                        <strong>{code(item)}</strong>
                        <small>{title}</small>
                      </span>
                      <i aria-hidden="true">›</i>
                    </button>
                  );
                })}
            </div>
          </div>
          <div className="note">
            <strong className="row">
              <RiseIcon name="unknown" />
              Cách đọc trạng thái
            </strong>
            <p>
              Giao dịch trên mạng Avalanche và xác nhận của người nhận là hai bằng chứng riêng. Chỉ
              người nhận mới có thể xác nhận qua ví của họ.
            </p>
          </div>
        </aside>
        {notice ? (
          <article className={mode === 'error' ? 'red' : 'blue'}>
            <div className="empty" role="status">
              <RiseIcon name={notice[0]} />
              <h3>{notice[1]}</h3>
              <p>{notice[2]}</p>
              {(mode === 'error' || mode === 'unavailable') && (
                <button type="button" onClick={retry}>
                  Thử lại
                </button>
              )}
            </div>
          </article>
        ) : (
          current && <Detail key={current.disbursementId} item={current} />
        )}
      </div>
      <div className="caption">
        <RiseIcon name="clock" size={22} />
        Giờ Việt Nam (UTC+7) · Giải ngân mô phỏng · Chỉ hiển thị dữ liệu đối chiếu.
      </div>
    </section>
  );
}
