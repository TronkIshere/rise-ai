import { milestoneArtwork } from '@/lib/milestone-artwork';
import { useMilestonePhoto } from './useMilestonePhoto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { listCampaignMilestones } from '@/api/campaigns';
import type { CampaignResponse, MilestoneResponse as Stage } from '@/api/contracts';
import { RiseIcon, type RiseIconName } from '@/components/ui/RiseIcon';
import { amountLabel, dateLabel, milestoneLabel } from '@/lib/campaign-display';
import { budget, total } from '@/lib/milestone-budget';
import './MilestoneJourney.css';

type Status = { tone: string; icon: RiseIconName; explanation: string; caution: boolean };
const states: Record<string, Status> = {
  PLANNED: {
    tone: 'blue',
    icon: 'clock',
    explanation: 'Cột mốc nằm trong kế hoạch. Chưa có xác nhận bắt đầu.',
    caution: false,
  },
  READY: {
    tone: 'mint',
    icon: 'signed',
    explanation: 'Cột mốc đã sẵn sàng để triển khai.',
    caution: false,
  },
  IN_PROGRESS: {
    tone: 'gold',
    icon: 'queue',
    explanation:
      'Công việc đang được triển khai. Tỷ lệ giải ngân không thể hiện khối lượng công việc đã hoàn thành.',
    caution: false,
  },
  EVIDENCE_SUBMITTED: {
    tone: 'blue',
    icon: 'request',
    explanation: 'Minh chứng đã được gửi. Trạng thái này chưa xác nhận minh chứng được chấp thuận.',
    caution: true,
  },
  UNDER_REVIEW: {
    tone: 'gold',
    icon: 'waiting',
    explanation: 'Hồ sơ đang được xem xét. Chưa có kết luận về minh chứng.',
    caution: true,
  },
  PARTIALLY_DISBURSED: {
    tone: 'gold',
    icon: 'release',
    explanation:
      'Một phần kinh phí đã được giải ngân mô phỏng. Chưa thể kết luận công việc đã hoàn thành.',
    caution: false,
  },
  DISBURSED: {
    tone: 'mint',
    icon: 'release',
    explanation:
      'Hệ thống ghi nhận giải ngân mô phỏng. Cần xem riêng kết quả thực hiện của cột mốc.',
    caution: false,
  },
  DISPUTED: {
    tone: 'red',
    icon: 'dispute',
    explanation: 'Cột mốc đang có tranh chấp. Chờ kết quả xử lý trước khi kết luận.',
    caution: true,
  },
  COMPLETED: {
    tone: 'mint',
    icon: 'signed',
    explanation:
      'Hệ thống ghi nhận cột mốc hoàn thành. Đây không phải xác minh độc lập về kết quả.',
    caution: false,
  },
  CANCELLED: {
    tone: 'sage',
    icon: 'cancel',
    explanation: 'Cột mốc đã hủy. Trạng thái này không xác nhận việc hoàn tiền.',
    caution: true,
  },
  UNKNOWN: {
    tone: 'sage',
    icon: 'unknown',
    explanation: 'Chưa có trạng thái hợp lệ. Không suy ra tiến độ từ số tiền.',
    caution: true,
  },
};
function status(row: Stage) {
  const code = row.milestoneStatus;
  return code && Object.hasOwn(states, code) ? states[code]! : states.UNKNOWN!;
}
const num = (n: number) => String(n).padStart(2, '0');
const keyOf = (row: Stage, i: number) => row.id ?? 'stage-' + (row.sequenceNumber ?? i);
const title = (row: Stage) => row.title?.trim() || 'Cột mốc đang cập nhật';
const money = (amount?: number, currency?: string) =>
  Number.isFinite(amount) ? amountLabel(amount, currency) : 'Chưa rõ';

function Tile({ name }: { name: RiseIconName }) {
  return (
    <span className="tile">
      <RiseIcon name={name} />
    </span>
  );
}

function Finance({ row, currency }: { row: Stage; currency?: string }) {
  const result = budget(row);
  return (
    <section className={'sheet fin ' + (result?.over ? 'red' : 'mint')}>
      <header>
        <div className="row">
          <Tile name="release" />
          <h3>Kinh phí cột mốc</h3>
        </div>
        <span className="pill">Mô phỏng</span>
      </header>
      <div className="inside">
        <div className="values">
          <div>
            <small>Dự kiến</small>
            <b>{money(row.plannedAmount, currency)}</b>
          </div>
          <div>
            <small>Đã giải ngân</small>
            <b>{money(row.releasedAmount, currency)}</b>
          </div>
        </div>
        {result ? (
          <>
            <progress
              className="meter"
              aria-hidden="true"
              max={100}
              value={Math.min(result.percent, 100)}
            />
            <div className="bar amount">
              <strong>{result.percent.toLocaleString('vi-VN')}% đã giải ngân</strong>
              <span>
                {result.over ? 'Vượt ' : 'Còn lại '}
                {money(result.difference, currency)}
              </span>
            </div>
          </>
        ) : (
          <div className="caution">
            <RiseIcon name="unknown" />
            Chưa đủ số liệu để tính tỷ lệ giải ngân.
          </div>
        )}
        {result?.over && (
          <div className="caution">
            <RiseIcon name="conflict" />
            Số giải ngân cao hơn dự kiến. Cần đối chiếu lại số liệu.
          </div>
        )}
        <div className="hint">
          <RiseIcon name="shield" />
          <p>
            Tỷ lệ giải ngân chỉ phản ánh số tiền, không thể hiện phần trăm công việc đã hoàn thành.
          </p>
        </div>
      </div>
    </section>
  );
}

function Description({ row, index, count }: { row: Stage; index: number; count: number }) {
  const { tone, icon, explanation, caution } = status(row);
  const { startAt, dueAt, evidenceCount: n } = row;
  return (
    <section className={'sheet ' + tone}>
      <header>
        <div>
          <span className="label">
            Cột mốc {num(index + 1)} / {num(count)}
          </span>
          <h3>{title(row)}</h3>
        </div>
        <span className="pill">{milestoneLabel(row.milestoneStatus)}</span>
      </header>
      <div className="inside">
        <div className="row when">
          <RiseIcon name="clock" />
          {startAt || dueAt
            ? 'Dự kiến' +
              (startAt ? ' từ ' + dateLabel(startAt) : '') +
              (dueAt ? ' đến ' + dateLabel(dueAt) : '')
            : 'Chưa có thời gian dự kiến'}
        </div>
        {row.description && <p className="description">{row.description}</p>}
        {caution && (
          <div className="caution">
            <RiseIcon name={icon} />
            <span>{explanation}</span>
          </div>
        )}
        <details>
          <summary>
            <RiseIcon name="request" />
            Kết quả và điều kiện giải ngân
          </summary>
          <h4>Kết quả dự kiến</h4>
          <p>{row.expectedDeliverables || 'Chưa cập nhật'}</p>
          <h4>Điều kiện giải ngân</h4>
          <p>{row.releaseConditions || 'Chưa cập nhật'}</p>
        </details>
        <details>
          <summary>
            <RiseIcon name="shield" />
            Minh chứng · {n == null ? 'Chưa rõ' : n + ' mục'}
          </summary>
          <p>
            {n == null
              ? 'Chưa có số liệu về minh chứng.'
              : n
                ? 'Số lượng minh chứng được ghi nhận không đồng nghĩa với việc đã được thẩm định.'
                : 'Chưa ghi nhận minh chứng cho cột mốc này.'}
          </p>
          {!caution && <p>{explanation}</p>}
        </details>
      </div>
    </section>
  );
}

function StagePhoto({ id, imageId, report }: {
  id: string;
  imageId: string;
  report: (key: string, ready: boolean) => void;
}) {
  const photo = useMilestonePhoto(id, imageId);
  const key = milestoneArtwork(id, imageId)!;
  useEffect(() => () => report(key, false), [key, report]);
  return photo?.url ? (
    <img alt="" src={photo.url} onLoad={() => report(key, true)} onError={() => report(key, false)} />
  ) : null;
}

function Journey({ rows, campaign }: { rows: Stage[]; campaign: CampaignResponse }) {
  const [selected, select] = useState<string>();
  const modal = useRef<HTMLDialogElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const current = rows.findIndex((row, i) => keyOf(row, i) === selected);
  const active =
    current >= 0
      ? current
      : Math.max(
          0,
          rows.findIndex((row) =>
            ['IN_PROGRESS', 'PARTIALLY_DISBURSED', 'UNDER_REVIEW', 'DISPUTED'].includes(
              row.milestoneStatus ?? '',
            ),
          ),
        );
  const row = rows[active]!;
  const { currency } = campaign;
  const [loaded, setLoaded] = useState<Set<string>>(() => new Set());
  const keys = rows.map(({ id, image }) => milestoneArtwork(id, image?.id));
  const photos = keys.map((key) => key && loaded.has(key));
  const report = useCallback((key: string, ready: boolean) => {
    setLoaded((prev) => {
      if (prev.has(key) === ready) return prev;
      const next = new Set(prev);
      if (ready) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);
  const plan = total(rows, 'plannedAmount'),
    paid = total(rows, 'releasedAmount');
  function choose(i: number) {
    modal.current?.close();
    select(keyOf(rows[i]!, i));
    if ((track.current?.clientWidth ?? 0) <= 740 || rows.length > 3) {
      detail.current?.focus({ preventScroll: true });
      detail.current?.scrollIntoView({ block: 'start' });
    } else track.current?.querySelectorAll('button')[i]?.focus();
  }
  return (
    <>
      <div className="tools bar">
        <div>
          <span className="label">Chiến dịch · {num(rows.length)} cột mốc</span>
          <h3>{campaign.title}</h3>
        </div>
        <button className="row" onClick={() => modal.current?.showModal()}>
          <RiseIcon name="request" /> So sánh kinh phí
        </button>
      </div>
      <div
        ref={track}
        className={photos.some(Boolean) ? 'track' : 'track compact'}
        role="group"
        aria-label="Chọn cột mốc"
      >
        {rows.map((item, i) => {
          const { tone, icon } = status(item);
          const src = photos[i];
          return (
            <button
              key={keyOf(item, i)}
              className={'stage ' + tone + (src ? '' : ' missing')}
              onClick={() => choose(i)}
              aria-pressed={i === active}
              aria-controls="stage-detail"
            >
              <span className="photo">
                {keys[i] && (
                  <StagePhoto key={keys[i]} id={item.id!} imageId={item.image!.id}
                    report={report} />
                )}
                <span className="num">{num(item.sequenceNumber ?? i + 1)}</span>
                {src && <span className="caption">Ảnh minh họa</span>}
              </span>
              <span className="stagebody">
                <Tile name={icon} />
                <span>
                  <b>{title(item)}</b>
                  <small>{milestoneLabel(item.milestoneStatus)}</small>
                </span>
                <span className="arrow" aria-hidden="true">
                  ›
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="layout" ref={detail} id="stage-detail" tabIndex={-1} aria-live="polite">
        <Description key={keyOf(row, active)} row={row} index={active} count={rows.length} />
        <Finance row={row} currency={currency} />
      </div>
      <dialog className="blue" ref={modal} aria-labelledby="compareTitle">
        <header>
          <div>
            <span className="label">{currency || 'VND'} mô phỏng</span>
            <h3 id="compareTitle">So sánh kinh phí</h3>
          </div>
          <button aria-label="Đóng" onClick={() => modal.current?.close()}>
            ×
          </button>
        </header>
        <div className="inside">
          <div className="compare head">
            <span>Cột mốc</span>
            <span>Dự kiến</span>
            <span>Đã giải ngân</span>
          </div>
          {rows.map((item, i) => (
            <button
              key={keyOf(item, i)}
              className="compare"
              aria-pressed={active === i}
              onClick={() => choose(i)}
            >
              <span>
                {num(item.sequenceNumber ?? i + 1)} · {title(item)}
                <small> {milestoneLabel(item.milestoneStatus)}</small>
              </span>
              <span>{money(item.plannedAmount, currency)}</span>
              <span>{money(item.releasedAmount, currency)}</span>
            </button>
          ))}
          <div className="compare total">
            <span>Tổng {rows.length} cột mốc</span>
            <span>{money(plan, currency)}</span>
            <span>{money(paid, currency)}</span>
          </div>
          <div className="hint">
            <RiseIcon name="shield" />
            <p>
              {(plan == null || paid == null) && 'Không cộng tổng cho cột bị thiếu dữ liệu. '}Tổng
              hợp các mốc đang hiển thị, kể cả mốc đã hủy. Đây không phải số tiền quyên góp. Chọn
              một hàng để xem chi tiết.
            </p>
          </div>
        </div>
      </dialog>
    </>
  );
}

export function MilestoneJourney({ campaign }: { campaign: CampaignResponse }) {
  const id = campaign.id;
  const query = useQuery({
    queryKey: ['campaign-milestones', id],
    queryFn: () => listCampaignMilestones(id!),
    enabled: Boolean(id),
  });
  const rows = [...(query.data ?? [])].sort(
    (a, b) => (a.sequenceNumber ?? 0) - (b.sequenceNumber ?? 0),
  );
  return (
    <section className="u17" aria-labelledby="detail-milestones-heading">
      <div className="hero">
        <div>
          <div className="label">Chi tiết chiến dịch &nbsp; / &nbsp; Tiến độ</div>
          <h2 id="detail-milestones-heading">Hành trình theo cột mốc</h2>
          <p>
            Theo dõi từng bước triển khai, kết quả dự kiến và khoản giải ngân mô phỏng của từng cột
            mốc.
          </p>
        </div>
        <svg
          className="art"
          viewBox="0 0 230 170"
          stroke="var(--u15-072f26)"
          strokeWidth="3.6"
          strokeLinejoin="round"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <g transform="rotate(-7 113 90)">
            <path
              d="M24 56L80 41L137 61L193 44L207 140L151 155L93 135L37 149Z"
              fill="var(--u17-188461)"
            />
            <path
              d="M24 49L80 34L137 54L193 37L207 133L151 148L93 128L37 142Z"
              fill="var(--u17-fff5d6)"
            />
            <path d="M80 34L137 54L151 148L93 128Z" fill="var(--u17-63e2ad)" />
            <path d="M32 103L84 70L88 98L35 125Z" fill="var(--u17-84dbfa)" strokeWidth="2" />
            <path d="M147 118L196 83L201 107L150 134Z" fill="var(--u17-84dbfa)" strokeWidth="2" />
            <path
              d="M58 119Q63 74 103 100T167 80"
              strokeDasharray="5 8"
              fill="none"
              strokeWidth="4"
            />
            <circle cx="58" cy="119" r="8" fill="var(--u17-ffbc45)" />
            <circle cx="106" cy="101" r="7" fill="var(--u11-fff8df)" />
            <path
              d="M167 86C158 76 139 57 139 40A28 28 0 1 1 195 40C195 57 175 77 167 86Z"
              fill="var(--u17-ff916b)"
            />
            <circle cx="167" cy="40" r="11" fill="var(--u17-fff7df)" />
          </g>
          <path
            d="M35 12Q37 28 52 30Q37 32 35 48Q32 32 17 30Q32 28 35 12Z"
            fill="var(--u17-ffca5e)"
          />
          <path
            d="M209 62L213 73L224 76L213 80L209 91L205 80L194 76L205 73Z"
            fill="var(--u10-8ddaf6)"
          />
        </svg>
      </div>
      {id && query.isError ? (
        <div className="sheet empty red" role="alert">
          <Tile name="conflict" />
          <h3>Không thể tải cột mốc</h3>
          <p>{query.error.message}</p>
          <button onClick={() => void query.refetch()}>Thử tải lại cột mốc</button>
        </div>
      ) : id && query.isPending ? (
        <div className="sheet empty blue" role="status">
          <Tile name="waiting" />
          Đang tải cột mốc…
        </div>
      ) : rows.length ? (
        <Journey campaign={campaign} rows={rows} />
      ) : (
        <div className="sheet empty sage" role="status">
          <Tile name="unknown" />
          <h3>Chưa có cột mốc</h3>Chưa có lộ trình công khai trong hệ thống.
        </div>
      )}
    </section>
  );
}
