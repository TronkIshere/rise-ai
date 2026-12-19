import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RiseIcon } from '@/components/ui/RiseIcon';
import {
  getChainActivity,
  safeSnowtrace,
  type ChainActivity,
  type ChainActivityItem,
} from '@/api/transparency';
import {
  categories,
  category,
  summarize,
  signerLabel,
  activityTime,
  transferLabel,
  type ActivityCategory,
} from '@/lib/activity';

const labels = {
  UNRECORDED: [
    'gold',
    'unknown',
    'Cần xem xét',
    'Ngoài sổ — cần xem xét',
    'Giao dịch đã thực thi trên chain nhưng chưa có trong hồ sơ Rise AI. Cần đối chiếu thêm trước khi kết luận.',
  ],
  RECORDED: [
    'mint',
    'signed',
    'Khớp hồ sơ',
    'Đã tìm thấy hồ sơ tương ứng',
    'Giao dịch khớp với hồ sơ của Rise AI. Trạng thái này không thay thế xác nhận của người nhận.',
  ],
  INDEPENDENT: [
    'blue',
    'role',
    'Độc lập',
    'Do bên độc lập thực hiện',
    'Ví độc lập thực hiện giao dịch trực tiếp trên hợp đồng. Giao dịch này được theo dõi riêng với lệnh của nền tảng.',
  ],
  REVERTED: [
    'red',
    'failed',
    'Bị từ chối',
    'Hợp đồng đã từ chối',
    'Giao dịch không thực thi thành công. Không ghi nhận khoản chi trả từ giao dịch này.',
  ],
  UNKNOWN: [
    'sage',
    'conflict',
    'Chưa rõ',
    'Chưa thể phân loại',
    'Dữ liệu thiếu hoặc không nhất quán. Chưa thể kết luận về kết quả đối chiếu.',
  ],
} as const;
const states = {
  loading: [
    'blue',
    'loading',
    'Đang đọc lịch sử giao dịch',
    'Đang lấy dữ liệu từ Avalanche Data API qua hệ thống Rise AI.',
  ],
  empty: ['sage', 'empty', 'Chưa có giao dịch', 'Không có giao dịch để đối chiếu trên trang này.'],
  error: ['red', 'failed', 'Không tải được lịch sử', 'Kết nối bị gián đoạn. Vui lòng thử lại.'],
  unavailable: [
    'blue',
    'unknown',
    'Dữ liệu chưa khả dụng',
    'Chưa thể xác minh dữ liệu giao dịch trên Avalanche Fuji.',
  ],
  offchain: ['sage', 'offchain', 'Ký quỹ mô phỏng', 'Chế độ mô phỏng không có giao dịch Fuji để đối chiếu.'],
} as const;
type Mode = keyof typeof states;
function Notice({ mode, retry }: { mode: Mode; retry?: () => void }) {
  const [tone, icon, title, detail] = states[mode];
  return (
    <div className={'empty ' + tone} role="status">
      <div className="tile">
        <RiseIcon name={icon} size={28} />
      </div>
      <h3>{title}</h3>
      <p>{detail}</p>
      {(mode === 'error' || mode === 'unavailable') && (
        <button type="button" onClick={retry}>
          Thử lại
        </button>
      )}
    </div>
  );
}
function Field({ name, value }: { name: string; value: string }) {
  return (
    <div className="keyline">
      <span>{name}</span>
      <b>{value}</b>
    </div>
  );
}
function Detail({ item }: { item: ChainActivityItem }) {
  const key = category(item);
  const [tone, icon, label, heading, body] = labels[key];
  const { hour, day } = activityTime(item.timestamp);
  const link = safeSnowtrace(item.explorerUrl);
  return (
    <article className={'inspector ' + tone} aria-label="Chi tiết giao dịch">
      <header>
        <div>
          <div className="label">Chi tiết giao dịch</div>
          <h3>{item.method || 'Chưa rõ'}</h3>
        </div>
        <span className="tag">{label}</span>
      </header>
      <div className="inside">
        <div className="signal">
          <RiseIcon name={icon} />
          <div>
            <strong>{heading}</strong>
            <p>{body}</p>
          </div>
        </div>
        <Field name="Thời điểm" value={hour + ' · ' + day} />
        <Field
          name="Khối"
          value={
            Number.isSafeInteger(item.blockNumber) && item.blockNumber >= 0 ? '#' + item.blockNumber : '—'
          }
        />
        <Field
          name="Thực thi trên chain"
          value={item.success === true ? 'Thành công' : item.success === false ? 'Thất bại' : 'Chưa xác định'}
        />
        <Field name="Bên ký" value={signerLabel(item.signer)} />
        <Field
          name="rVND tới người nhận"
          value={key === 'REVERTED' ? 'Không phát sinh' : transferLabel(item.rvndToBeneficiary)}
        />
        <details>
          <summary>Xem dữ liệu đối chiếu</summary>
          <small>Mã giao dịch</small>
          <code>{item.txHash || '—'}</code>
          <small>Địa chỉ gửi</small>
          <code>{item.from || '—'}</code>
          <small>Kết quả từ hệ thống</small>
          <code>{item.check || '—'}</code>
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer">
              Xem Snowtrace <RiseIcon name="external" size={17} />
            </a>
          )}
        </details>
      </div>
    </article>
  );
}
function Records({ data, pager }: { data: ChainActivity; pager: React.ReactNode }) {
  const [filter, setFilter] = useState<ActivityCategory | null>(null);
  const [hash, setHash] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);
  const { counts, total, mismatch } = summarize(data.items, data.unrecordedCount);
  const active = filter && counts[filter] ? filter : null;
  const rows = active ? data.items.filter((x) => category(x) === active) : data.items;
  const current = rows.find((x) => x.txHash === hash) ?? rows[0];
  function choose(item: ChainActivityItem) {
    setHash(item.txHash);
    if (window.matchMedia('(max-width:850px)').matches) {
      detail.current?.focus({ preventScroll: true });
      detail.current?.scrollIntoView({ block: 'start' });
    }
  }
  return (
    <>
      {mismatch && (
        <div className="signal gold" role="alert">
          <RiseIcon name="conflict" />
          <div>
            <strong>Số liệu chưa khớp</strong>
            <p>
              Hệ thống báo {total} giao dịch cần xem xét, nhưng danh sách trang này có {counts.UNRECORDED}. Bộ
              lọc tính theo danh sách.
            </p>
          </div>
        </div>
      )}
      {total === null && (
        <p role="status">Chưa xác minh được tổng số cần xem xét. Bộ lọc tính theo các dòng trên trang này.</p>
      )}
      {counts.UNKNOWN > 0 && (
        <div className="signal sage" role="status">
          <RiseIcon name="unknown" />
          <p>{counts.UNKNOWN} giao dịch chưa được phân loại. Chọn “Xem tất cả” để xem cả các dòng này.</p>
        </div>
      )}
      {!data.items.length ? (
        <>
          <Notice mode="empty" />
          {pager}
        </>
      ) : (
        <>
          <div className="filters" role="group" aria-label="Lọc giao dịch trên trang hiện tại">
            {categories.map((k) => {
              const [tone, icon, title] = labels[k];
              return (
                <button
                  type="button"
                  key={k}
                  className={'filter ' + tone}
                  aria-pressed={active === k}
                  disabled={!counts[k]}
                  onClick={() => setFilter(active === k ? null : k)}
                >
                  <span className="tile">
                    <RiseIcon name={icon} size={28} />
                  </span>
                  {title}
                  <strong>{counts[k]}</strong>
                </button>
              );
            })}
          </div>
          <div className="split">
            <section className="sheet">
              <div className="bar">
                <h3>
                  Trang này{' '}
                  <small>
                    · {rows.length}/{data.items.length}
                  </small>
                </h3>
                <button type="button" disabled={!active} onClick={() => setFilter(null)}>
                  Xem tất cả
                </button>
              </div>
              <div className="th">
                <span>Phương thức</span>
                <span>Thời gian</span>
                <span>Đối chiếu</span>
              </div>
              {rows.map((x, i) => {
                const [tone, icon, title] = labels[category(x)];
                const { hour, day } = activityTime(x.timestamp);
                return (
                  <button
                    type="button"
                    key={x.txHash || i}
                    className={'tx ' + tone}
                    aria-pressed={current === x}
                    onClick={() => choose(x)}
                  >
                    <span className="row">
                      <RiseIcon name={icon} />
                      <span>
                        <b>{x.method || 'Chưa rõ'}</b>
                        <small>{x.txHash ? x.txHash.slice(0, 7) + '…' + x.txHash.slice(-5) : '—'}</small>
                      </span>
                    </span>
                    <span className="date">
                      {hour}
                      <small>{day}</small>
                    </span>
                    <span className="flag">{title}</span>
                    <i aria-hidden="true">›</i>
                  </button>
                );
              })}
              {pager}
            </section>
            <div className="detail" ref={detail} tabIndex={-1} aria-live="polite">
              {current && <Detail item={current} key={current.txHash} />}
            </div>
          </div>
        </>
      )}
    </>
  );
}
function ActivityPages() {
  const [tokens, setTokens] = useState<(string | null)[]>([null]);
  const token = tokens[tokens.length - 1] ?? null;
  const activity = useQuery({
    queryKey: ['transparency', 'activity', token],
    queryFn: () => getChainActivity(token),
    refetchInterval: 30_000,
  });
  const data = activity.data;
  const mode = activity.isError
    ? 'error'
    : activity.isPending
      ? 'loading'
      : !data?.onChain
        ? data?.onChain === false
          ? 'offchain'
          : 'unavailable'
        : !data.available || !Array.isArray(data.items)
          ? 'unavailable'
          : null;
  const next = data?.nextPageToken;
  const pager = (
    <nav className="pager" aria-label="Phân trang hoạt động">
      <button type="button" disabled={tokens.length === 1} onClick={() => setTokens((t) => t.slice(0, -1))}>
        Trang trước
      </button>
      <span>Trang {tokens.length}</span>
      <button
        type="button"
        disabled={!!mode || !next || tokens.includes(next)}
        onClick={() => {
          if (next) setTokens((t) => [...t, next]);
        }}
      >
        Trang sau
      </button>
    </nav>
  );
  return (
    <>
      <div className="tools">
        <h3>Lịch sử giao dịch</h3>
        <button type="button" disabled={activity.isFetching} onClick={() => void activity.refetch()}>
          <RiseIcon name="refresh" size={18} />
          Làm mới
        </button>
      </div>
      {mode || !data ? (
        <>
          <Notice mode={mode ?? 'unavailable'} retry={() => void activity.refetch()} />
          {tokens.length > 1 && pager}
        </>
      ) : (
        <Records key={tokens.length} data={data} pager={pager} />
      )}
    </>
  );
}
export function ActivityJournal({ mode, retry }: { mode: Exclude<Mode, 'empty'> | null; retry: () => void }) {
  return (
    <section className="chain-public-full u12" aria-label="Nhật ký đối chiếu">
      <div className="hero">
        <div>
          <div className="label">05 / DATA API · NHẬT KÝ ĐỐI CHIẾU</div>
          <h2>Nhật ký đối chiếu</h2>
          <p>So sánh giao dịch trên chain với hồ sơ của Rise AI.</p>
        </div>
        <svg
          className="art"
          viewBox="0 0 245 170"
          fill="none"
          stroke="var(--u11-102d25)"
          strokeWidth="3.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle
            cx="123"
            cy="86"
            r="78"
            stroke="var(--u12-7dc6a2)"
            strokeWidth="1.4"
            strokeDasharray="4 7"
          />
          <g transform="rotate(-9 108 80)">
            <rect x="59" y="25" width="104" height="128" rx="10" fill="var(--u10-178359)" />
            <rect x="53" y="18" width="104" height="128" rx="10" fill="var(--u11-ffb449)" />
            <rect x="63" y="30" width="84" height="106" rx="5" fill="var(--u11-fff8df)" />
            <rect x="83" y="13" width="45" height="21" rx="6" fill="var(--u11-48deaa)" />
            <path d="m74 56 5 5 8-10m-13 27 5 5 8-10m-13 27 5 5 8-10M96 56h33M96 78h18M96 100h23" />
          </g>
          <path strokeWidth="21" d="m177 112 30 31" />
          <path strokeWidth="14" stroke="var(--u11-ffb449)" d="m177 112 30 31" />
          <circle cx="151" cy="88" r="44" fill="var(--u11-48deaa)" />
          <circle cx="151" cy="88" r="34" fill="var(--u10-8ddaf6)" />
          <path d="M127 85q2-15 19-21" stroke="var(--u10-fffdf5)" strokeWidth="6" />
          <path d="m136 89 10 10 20-22" strokeWidth="6" />
          <path fill="var(--u11-ffca68)" d="m206 17 5 15 14 5-14 5-5 15-5-15-14-5 14-5Z" />
          <path fill="var(--u10-8ddaf6)" d="m25 85 4 12 11 4-11 4-4 12-4-12-11-4 11-4Z" />
        </svg>
      </div>
      {mode ? (
        <>
          <h3>Lịch sử giao dịch</h3>
          <Notice mode={mode} retry={retry} />
        </>
      ) : (
        <ActivityPages />
      )}
      <div className="bottom">
        <b>Giờ Việt Nam (UTC+7) · rVND mô phỏng</b>
        <span>Avalanche Data API qua Backend · Tự làm mới mỗi 30 giây</span>
      </div>
    </section>
  );
}
