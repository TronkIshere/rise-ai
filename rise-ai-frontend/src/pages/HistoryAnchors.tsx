import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getChainAnchors, safeSnowtrace, type ChainAnchor } from '@/api/transparency';
import { RiseIcon } from '@/components/ui/RiseIcon';
import { anchorView, histories, markTime, type HistoryKind } from '@/lib/history-anchor';

const names = {
  LEDGER: ['Sổ ký quỹ', 'release'],
  AUDIT: ['Nhật ký kiểm toán', 'request'],
  FINDINGS: ['Cảnh báo giám sát', 'dispute'],
} as const;
const statuses = {
  match: ['mint', 'signed', 'Khớp', 'Dữ liệu tại mốc ghi dấu khớp'],
  different: ['red', 'conflict', 'Không khớp', 'Không khớp — cần xem xét'],
  waiting: ['gold', 'waiting', 'Chưa ghi dấu', 'Chưa có mốc đối chiếu'],
  unknown: ['blue', 'unknown', 'Chưa rõ', 'Chưa thể đối chiếu'],
  short: ['red', 'conflict', 'Thiếu bản ghi', 'Số bản ghi hiện tại ít hơn tại mốc'],
  partial: ['blue', 'unknown', 'Thiếu dữ liệu', 'Thiếu thông tin đối chiếu'],
  conflict: ['blue', 'conflict', 'Mâu thuẫn', 'Kết quả và dữ liệu không nhất quán'],
} as const;
const notices = {
  empty: ['sage', 'empty', 'Chưa có mốc ghi dấu', 'Chưa có mốc ghi dấu để đối chiếu.'],
  loading: ['blue', 'loading', 'Đang đối chiếu', 'Đang lấy thông tin về ba nhóm lịch sử.'],
  error: ['red', 'failed', 'Không tải được dữ liệu', 'Kết nối bị gián đoạn. Hãy thử lại sau.'],
  offchain: ['sage', 'offchain', 'Ký quỹ mô phỏng', 'Chế độ này không có dấu ghi trên Avalanche Fuji.'],
  unavailable: ['blue', 'unknown', 'Chưa xác minh được dữ liệu', 'Chưa thể đọc dữ liệu từ Avalanche Fuji.'],
} as const;
const fmt = (n: number | null) => (n == null ? 'Chưa rõ' : n.toLocaleString('vi-VN'));
const brief = (s?: string | null) => (s ? s.slice(0, 8) + '…' + s.slice(-6) : 'Chưa có');
type View = ReturnType<typeof anchorView>;
function explain({ kind, anchored, delta }: View) {
  switch (kind) {
    case 'match':
      return (
        'Mã tính lại cho ' +
        fmt(anchored) +
        ' bản ghi đầu tiên trùng với mã đã ghi trên chain. ' +
        (delta
          ? 'Có ' + fmt(delta) + ' bản ghi mới chưa thuộc mốc này.'
          : 'Mốc này bao gồm toàn bộ bản ghi hiện tại.')
      );
    case 'different':
      return (
        'Hệ thống báo dữ liệu tại mốc ghi dấu không khớp. Cần kiểm tra nguồn dữ liệu trước khi kết luận.' +
        (delta && delta > 0 ? ' ' + fmt(delta) + ' bản ghi mới không tham gia lần so sánh này.' : '')
      );
    case 'waiting':
      return 'Chưa có mã trên chain để so sánh nên chưa thể xác nhận tính toàn vẹn.';
    case 'unknown':
      return 'Chưa đọc được mốc trên chain. Số bản ghi hiện tại không đủ để kết luận dữ liệu có khớp hay không.';
    case 'partial':
      return 'Chưa đủ mã hoặc số lượng để xác minh kết quả đối chiếu.';
    case 'short':
      return (
        'Thiếu ' +
        fmt(Math.abs(delta ?? 0)) +
        ' bản ghi so với mốc trên chain. Hệ thống chưa thể tính lại mã cho đủ ' +
        fmt(anchored) +
        ' bản ghi.'
      );
    case 'conflict':
      return 'Trạng thái trả về không nhất quán với bằng chứng tại mốc. Cần xác minh lại kết quả.';
  }
}
function Coverage({ view }: { view: View }) {
  const { anchored, current, delta, kind } = view;
  const comparable = anchored != null && current != null && delta != null;
  return (
    <>
      <div className="amount">
        <div>
          <span>Tại mốc ghi dấu</span>
          <b>{kind === 'waiting' ? '—' : fmt(anchored)}</b>
        </div>
        <div>
          <span>Hiện tại</span>
          <b>{fmt(current)}</b>
        </div>
      </div>
      {comparable ? (
        <>
          <div className={delta < 0 ? 'track loss' : 'track'} aria-hidden="true">
            <svg width="100%" height="100%">
              <rect
                width={
                  delta === 0
                    ? '100%'
                    : (100 * Math.min(anchored, current)) / Math.max(anchored, current) + '%'
                }
                height="100%"
              />
            </svg>
          </div>
          <div className="legend">
            <span>
              {fmt(Math.min(anchored, current))}
              {delta < 0 ? ' bản ghi hiện có' : ' bản ghi tại mốc'}
            </span>
            {delta !== 0 && (
              <span className={delta < 0 ? 'missing' : 'additional'}>
                {fmt(Math.abs(delta))}
                {delta < 0 ? ' bản ghi thiếu' : ' bản ghi mới'}
              </span>
            )}
          </div>
        </>
      ) : (
        <div className="blank">Chưa đủ dữ liệu để so sánh số lượng.</div>
      )}
    </>
  );
}
function Evidence({ history, item, view }: { history: HistoryKind; item?: ChainAnchor; view: View }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tone, icon, tag, heading] = statuses[view.kind];
  const row = view.kind === 'unknown' || view.kind === 'waiting' ? undefined : item;
  const url = safeSnowtrace(row?.explorerUrl);
  const date = view.kind === 'waiting' ? 'Chưa có' : markTime(row?.anchoredAt);
  return (
    <div className={'grid ' + tone}>
      <section className="sheet">
        <header>
          <h3>{names[history][0]}</h3>
          <span className="label">{history}</span>
        </header>
        <div className="inside">
          <Coverage view={view} />
          <div className="message">
            <RiseIcon name={icon} size={26} />
            <div>
              <h4>{heading}</h4>
              <p>{explain(view)}</p>
            </div>
          </div>
        </div>
      </section>
      <section className="sheet evidence">
        <header>
          <h3>Bằng chứng đối chiếu</h3>
          <RiseIcon name="shield" />
        </header>
        <div className="inside">
          <div className="field">
            <span>Thời điểm ghi dấu</span>
            <b>{date}</b>
          </div>
          <div className="field">
            <span>Mã trên chain</span>
            <code>{brief(row?.anchoredRoot)}</code>
          </div>
          <div className="field">
            <span>Mã tính lại</span>
            <code>{brief(row?.recomputedRoot)}</code>
          </div>
          <p className="help">Để đối chiếu, hệ thống tính lại mã cho đúng số bản ghi tại mốc đã lưu.</p>
          <button type="button" className="more" onClick={() => dialog.current?.showModal()}>
            <RiseIcon name="request" size={21} />
            Xem dữ liệu chi tiết
          </button>
        </div>
      </section>
      <dialog ref={dialog} aria-labelledby="history-proof">
        <header>
          <h3 id="history-proof">Dữ liệu đối chiếu</h3>
          <button type="button" onClick={() => dialog.current?.close()}>
            Đóng
          </button>
        </header>
        <div className="inside">
          <h4>{names[history][0]}</h4>
          <p className="help">
            {date} · {tag}
          </p>
          <b>Mã trên chain</b>
          <code>{row?.anchoredRoot || 'Chưa có dữ liệu'}</code>
          <b>Mã tính lại</b>
          <code>{row?.recomputedRoot || 'Chưa có dữ liệu'}</code>
          <b>Mã giao dịch</b>
          <code>{row?.txHash || 'Chưa có dữ liệu'}</code>
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer">
              Xem Snowtrace <RiseIcon name="external" size={18} />
            </a>
          )}
        </div>
      </dialog>
    </div>
  );
}
function Groups({ rows }: { rows: ChainAnchor[] }) {
  const [selected, setSelected] = useState<HistoryKind>('LEDGER');
  const get = (kind: HistoryKind) => rows.find((r) => r.kind === kind);
  const item = get(selected);
  return (
    <>
      <div className="kinds" role="group" aria-label="Chọn nhóm lịch sử">
        {histories.map((history) => {
          const [name, icon] = names[history],
            { kind, current } = anchorView(get(history)),
            [tone, stateIcon, tag] = statuses[kind];
          return (
            <button
              type="button"
              key={history}
              className={'kind ' + tone}
              aria-pressed={selected === history}
              onClick={() => setSelected(history)}
            >
              <span className="row">
                <span className="tile">
                  <RiseIcon name={icon} size={28} />
                </span>
                <span>
                  <small>{history}</small>
                  <b>{name}</b>
                </span>
                <span className="mark" aria-hidden="true">
                  {selected === history ? '↓' : '›'}
                </span>
              </span>
              <span className="row">
                <span className="status">
                  <RiseIcon name={stateIcon} size={19} />
                  {tag}
                </span>
                <span className="num">{current == null ? 'Chưa rõ tổng' : fmt(current) + ' bản ghi'}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        <Evidence history={selected} item={item} view={anchorView(item)} />
      </div>
    </>
  );
}
type Mode = keyof typeof notices;
export function HistoryAnchors({ mode, retry }: { mode: Exclude<Mode, 'empty'> | null; retry: () => void }) {
  const query = useQuery({
    queryKey: ['transparency', 'anchors'],
    queryFn: getChainAnchors,
    enabled: mode === null,
    refetchInterval: 30_000,
  });
  const rows = query.data?.anchors;
  const state =
    mode ??
    (query.isError
      ? 'error'
      : query.isPending
        ? 'loading'
        : query.data?.onChain === false
          ? 'offchain'
          : !query.data?.onChain || !Array.isArray(rows)
            ? 'unavailable'
            : !rows.length
              ? 'empty'
              : null);
  const notice = state ? notices[state] : null;
  return (
    <section className="u13" aria-labelledby="history-title">
      <div className="hero">
        <div>
          <div className="label">Minh bạch / 03 · Avalanche Fuji</div>
          <h2 id="history-title">Dấu ghi lịch sử</h2>
          <p>Kiểm tra dữ liệu đã ghi dấu trên chain và xem số bản ghi nằm ngoài mốc đối chiếu.</p>
        </div>
        <svg
          aria-hidden="true"
          className="art"
          viewBox="0 0 235 170"
          stroke="var(--u11-102d25)"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          <circle
            cx="117"
            cy="85"
            r="77"
            stroke="var(--u13-7bcbac)"
            strokeDasharray="4 7"
            strokeWidth="1.5"
          />
          <g transform="rotate(-9 110 90)">
            <path fill="var(--u10-178359)" d="M59 88h119v55H59q-21 0-21-26t21-29Z" />
            <path fill="var(--u11-fff8df)" d="M60 103h111q-6 11 0 26H60q-15 0-15-13t15-13Z" />
            <path d="M66 116h94" stroke="var(--u13-ae9b6f)" strokeWidth="2" />
            <path fill="var(--u11-ffb449)" d="M70 43h102v58H70q-23 0-23-29t23-29Z" />
            <path fill="var(--u11-fff8df)" d="M68 56h97q-6 14 0 30H68q-14 0-14-15t14-15Z" />
            <path d="M69 71h90" stroke="var(--u13-ae9b6f)" strokeWidth="2" />
            <path fill="var(--u11-ff9978)" d="M78 71h17v44l-9-8-8 8Z" />
            <path fill="var(--u11-48deaa)" d="M68 20h103q9 0 9 10v16H68q-13 0-13-13t13-13Z" />
            <path d="M75 33h68" />
          </g>
          <g transform="rotate(9 162 106)">
            <path fill="var(--u10-167a9e)" d="m140 117-6 44 27-15 25 15-4-44Z" />
            <circle cx="161" cy="102" r="39" fill="var(--u11-ffb449)" />
            <circle cx="161" cy="102" r="30" fill="var(--u11-fff8df)" />
            <path strokeWidth="9" d="m145 103 11 11 21-24" />
            <path stroke="var(--u11-48deaa)" strokeWidth="4.5" d="m145 103 11 11 21-24" />
          </g>
          <path fill="var(--u11-ffca68)" d="m201 15 5 14 13 5-13 5-5 14-5-14-13-5 13-5Z" />
          <path fill="var(--u10-8ddaf6)" d="m24 52 4 11 10 4-10 4-4 11-4-11-10-4 10-4Z" />
        </svg>
      </div>
      {notice ? (
        <div className={'empty sheet ' + notice[0]} role="status">
          <span className="tile">
            <RiseIcon name={notice[1]} />
          </span>
          <h3>{notice[2]}</h3>
          <p>{notice[3]}</p>
          {(state === 'error' || state === 'unavailable') && (
            <button type="button" onClick={mode ? retry : () => void query.refetch()}>
              Thử lại
            </button>
          )}
        </div>
      ) : (
        <Groups rows={rows ?? []} />
      )}
      <div className="bottom">
        <b>Giờ Việt Nam (UTC+7)</b>
        <span>Chỉ xem · Không kết nối ví hoặc ghi dữ liệu lên chain</span>
      </div>
    </section>
  );
}
