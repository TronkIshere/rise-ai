import { useEffect, useRef, useState } from 'react';
import { RiseIcon, type RiseIconName } from '@/components/ui/RiseIcon';
import { groupOf, type Summary } from '@/lib/transparency-overview';
import './TransparencyOverview.css';

const topics = [
  ['Trạng thái ký quỹ', 'Hợp đồng và địa chỉ', 'lock'],
  ['Chứng thực số dư', 'Dự trữ tại thời điểm xác nhận', 'shield'],
  ['Dấu ghi lịch sử', 'Ba sổ dữ liệu', 'clock'],
  ['Hiểu đúng các trạng thái', 'Ví dụ và câu hỏi tự kiểm tra', 'request'],
  ['Nhật ký đối chiếu', 'Giao dịch trên Fuji', 'queue'],
] as const;
const steps = [
  'Chọn loại địa chỉ ở mục 01. So sánh đủ 40 ký tự sau 0x, kể cả phần giữa thường bị rút gọn. Không nhập khóa riêng.',
  'Ở mục 02, xem ngày xác nhận trước. So sánh số dư ngân hàng với số ký quỹ cùng thời điểm, rồi xem khoản chênh lệch.',
  'Mở đúng sổ ở mục 03. Kiểm tra số bản ghi tại mốc trước khi so sánh dấu đã lưu với dấu tính lại.',
  '',
  'Tìm mã giao dịch ở mục 05, xem ví nào đã ký và lệnh có thành công không. Sau đó đối chiếu với nhật ký hệ thống.',
];

const filters = [
  ['all', 'Tất cả'],
  ['attention', 'Cần chú ý'],
  ['unknown', 'Chưa xác minh'],
] as const;
const destinations = [
  '#escrow-title',
  '#reserve-attestation-title',
  '#history-title',
  '#guide-title',
  '.u12 h2',
];
function Tile({ name }: { name: RiseIconName }) {
  return (
    <span className="tile">
      <RiseIcon name={name} size={28} />
    </span>
  );
}
function OverviewArt() {
  return (
    <svg
      className="art"
      viewBox="0 0 244 180"
      aria-hidden="true"
      stroke="var(--u16-092f26)"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g transform="rotate(-10 108 81)">
        <rect x="48" y="23" width="113" height="134" rx="11" fill="var(--u16-0a8961)" />
        <rect x="48" y="16" width="113" height="134" rx="11" fill="var(--u16-52e2ac)" />
        <rect x="60" y="29" width="88" height="109" rx="5" fill="var(--u16-fff8de)" />
        <rect x="81" y="11" width="48" height="22" rx="6" fill="var(--u11-ffb449)" />
        <path
          d="M76 54L81 59L91 48M76 78L81 83L91 72M76 102L81 107L91 96"
          fill="none"
          stroke="var(--u16-087451)"
          strokeWidth="5"
        />
        <path d="M101 54H134M101 78H128M101 102H134M76 122H123" />
      </g>
      <g transform="rotate(-9 166 101)">
        <path d="M178 113L217 152" strokeWidth="24" />
        <path d="M178 113L217 152" stroke="var(--u16-ff996f)" strokeWidth="16" />
        <circle cx="153" cy="93" r="45" fill="var(--u16-c47b17)" />
        <circle cx="153" cy="88" r="45" fill="var(--u16-ffbf4d)" />
        <circle cx="153" cy="88" r="34" fill="var(--u16-90def9)" />
        <path d="M130 84Q132 71 146 66" stroke="var(--u16-fffefa)" strokeWidth="6" fill="none" />
        <path d="M140 91L151 102L170 80" fill="none" strokeWidth="7" />
      </g>
      <path
        d="M207 14Q208 31 225 33Q208 35 207 51Q204 35 189 33Q204 30 207 14Z"
        fill="var(--u16-ffd05a)"
      />
      <path
        d="M26 101L30 113L41 117L30 121L26 133L22 121L11 117L22 113Z"
        fill="var(--u10-8ddaf6)"
      />
    </svg>
  );
}
function Quiz() {
  const [answer, setAnswer] = useState<boolean | null>(null);
  return (
    <>
      <h3>Nhật ký chưa tải được có nghĩa là không có giao dịch?</h3>
      <div className="row">
        {[true, false].map((x) => (
          <button
            key={String(x)}
            type="button"
            aria-pressed={answer === x}
            onClick={() => setAnswer(x)}
          >
            {x ? 'Đúng' : 'Sai'}
          </button>
        ))}
      </div>
      <p role="status">
        {answer !== null && (
          <>
            {answer ? 'Chưa đúng. ' : 'Chính xác! '}Thiếu dữ liệu không xác nhận số giao dịch bằng
            0.
          </>
        )}
      </p>
    </>
  );
}
function Detail({ item, index, blocked }: { item: Summary; index: number; blocked: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  const [name, , icon] = topics[index]!;
  const label = 'Mục 0' + (index + 1) + ' · ' + item.badge;
  function jump() {
    dialog.current?.close();
    const h = document.querySelector<HTMLElement>(destinations[index]!);
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
      h.scrollIntoView({ block: 'center' });
    }
  }
  return (
    <div className={'sheet detail ' + item.tone}>
      <header>
        <div className="row">
          <Tile name={icon} />
          <div aria-live="polite" aria-atomic="true">
            <span className="label">{label}</span>
            <strong>{name}</strong>
          </div>
        </div>
      </header>
      <div className="inside">
        <div className="headline">{item.title}</div>
        <p>{item.desc}</p>
        <div className={index === 1 ? 'metrics amounts' : 'metrics'}>
          {item.metrics.map(([key, value]) => (
            <div key={key}>
              <small>{key}</small>
              <b>{value}</b>
            </div>
          ))}
        </div>
        <div className="note row">
          <RiseIcon
            name={
              groupOf(item) === 'attention'
                ? 'dispute'
                : groupOf(item) === 'unknown'
                  ? 'unknown'
                  : 'shield'
            }
          />
          <span>{item.note}</span>
        </div>
        <button type="button" className="primary row" onClick={() => setOpen(true)}>
          {index === 3 ? 'Thử trả lời' : 'Xem cách đối chiếu'} <span aria-hidden="true">›</span>
        </button>
      </div>
      {open && (
        <dialog onClose={() => setOpen(false)} ref={dialog} aria-labelledby="overview-dialog-title">
          <header>
            <div>
              <span className="label">{label}</span>
              <h2 id="overview-dialog-title">{name}</h2>
            </div>
            <button type="button" aria-label="Đóng" onClick={() => dialog.current?.close()}>
              ×
            </button>
          </header>
          <div className="inside">
            <h3>{item.title}</h3>
            <p>{item.more}</p>
            {index === 3 ? (
              <Quiz />
            ) : (
              <>
                <h3>Kiểm tra tiếp</h3>
                <p>
                  {blocked
                    ? 'Xác nhận mạng thử nghiệm là Avalanche Fuji, mã 43113. Chờ cấu hình khả dụng trước khi đối chiếu từng mục.'
                    : steps[index]}
                </p>
              </>
            )}
            <button className="primary" type="button" onClick={jump}>
              Đến mục 0{index + 1}
            </button>
            <button className="back" type="button" onClick={() => dialog.current?.close()}>
              Trở về tổng quan
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
export function TransparencyOverview({ items, blocked }: { items: Summary[]; blocked: boolean }) {
  const [filter, setFilter] = useState<(typeof filters)[number][0]>('all');
  const [selected, select] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const visible = items
    .map((item, i) => ({ item, i }))
    .filter(({ item }) => filter === 'all' || groupOf(item) === filter);
  const active =
    visible.find((x) => x.i === selected) ??
    visible.find((x) => groupOf(x.item) === 'attention') ??
    visible.find((x) => groupOf(x.item) === 'unknown') ??
    visible[0];
  return (
    <section className="u16" aria-labelledby="overview-title">
      <div className="hero">
        <div>
          <div className="label">Minh bạch &nbsp; / &nbsp; Tổng quan</div>
          <h1 id="overview-title">Mỗi dữ liệu, một cơ sở xác minh.</h1>
          <p>
            Xem tình trạng ký quỹ, đối chiếu số dư và kiểm tra các giao dịch cần xem xét trên mạng
            thử nghiệm Avalanche Fuji.
          </p>
        </div>
        <OverviewArt />
      </div>
      <div className="tools">
        <h2>Nguồn dữ liệu và hướng dẫn</h2>
        <div className="filters" role="group" aria-label="Lọc mục">
          {filters.map(([id, label], n) => (
            <button
              type="button"
              key={id}
              className={['mint', 'gold', 'blue'][n]}
              aria-pressed={filter === id}
              onClick={() => {
                setFilter(id);
                select(null);
              }}
            >
              {label}
              <span>{items.filter((item) => id === 'all' || groupOf(item) === id).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid">
        <div className="sheet list" role="group" aria-label="Danh sách mục">
          {visible.map(({ item, i }) => {
            const [title, sub, icon] = topics[i]!;
            return (
              <button
                key={title}
                type="button"
                className={'item ' + item.tone}
                aria-pressed={active?.i === i}
                onClick={() => {
                  select(i);
                  if (window.matchMedia('(max-width:740px)').matches)
                    requestAnimationFrame(() =>
                      panel.current?.scrollIntoView({ block: 'nearest' }),
                    );
                }}
              >
                <Tile name={icon} />
                <span>
                  <b>
                    0{i + 1} · {title}
                  </b>
                  <small>{sub}</small>
                </span>
                <span className="badge">{item.badge}</span>
                <span className="arr" aria-hidden="true">
                  ›
                </span>
              </button>
            );
          })}
          {!active && (
            <div className="empty blue">
              <Tile name="empty" />
              <h3 role="status">Không có mục phù hợp</h3>
              <p>Không có mục nào thuộc bộ lọc này.</p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  select(null);
                }}
              >
                Xem tất cả
              </button>
            </div>
          )}
        </div>
        {active && (
          <div ref={panel} className="panel">
            <Detail key={active.i} index={active.i} item={active.item} blocked={blocked} />
          </div>
        )}
      </div>
      <div className="foot">
        <RiseIcon name="shield" />
        <span>Chỉ đọc · Số tiền mô phỏng · Không kết nối ví hay gửi giao dịch.</span>
      </div>
    </section>
  );
}
