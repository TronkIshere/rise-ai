import { useRef } from 'react';
import { Link } from 'react-router';
import type { CampaignResponse } from '@/api/contracts';
import { RiseIcon } from '@/components/ui/RiseIcon';
import { amountLabel, dateLabel } from '@/lib/campaign-display';
import { fundingProgress, intake } from '@/lib/campaign-funding';
import './CampaignFunding.css';

const states = {
  open: ['mint', 'signed', 'Đang kêu gọi'],
  completed: ['blue', 'signed', 'Đã hoàn thành'],
  paused: ['gold', 'hold', 'Tạm dừng'],
  closed: ['sage', 'lock', 'Đã ngừng tiếp nhận'],
  unknown: ['sage', 'unknown', 'Chưa rõ trạng thái tiếp nhận'],
} as const;

function Ring({ percent }: { percent: number }) {
  const label = percent.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + '%';
  return (
    <div className="funding-ring" aria-label={'Tỷ lệ gây quỹ ' + label} role="img">
      <svg aria-hidden="true" viewBox="0 0 100 100">
        <circle
          cx="50"
          cy="50"
          r="48"
          fill="var(--u18-ring-track)"
          stroke="var(--ink)"
          strokeWidth="2"
        />
        <circle
          cx="50"
          cy="50"
          r="40"
          pathLength="100"
          fill="none"
          stroke="var(--u18-ring-fill)"
          strokeWidth="14"
          strokeDasharray={Math.min(100, percent) + ' 100'}
          transform="rotate(-90 50 50)"
        />
        <circle cx="50" cy="50" r="33" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
        <text
          x="50"
          y="56"
          textAnchor="middle"
          fill="var(--ink)"
          textLength={label.length > 4 ? 62 : undefined}
          lengthAdjust="spacingAndGlyphs"
        >
          {label}
        </text>
      </svg>
    </div>
  );
}

type Props = { campaign: CampaignResponse; slug: string; title: string; schedule?: string };
export function CampaignFunding({ campaign, slug, title, schedule }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const mode = intake(campaign.campaignStatus, campaign.acceptingDonations);
  const [tone, icon, label] = states[mode];
  const { funding, targetAmount, beneficiaryCount, location, publishedAt, currency } = campaign;
  const amount = (value?: number) => amountLabel(value, currency);
  const raised = amount(funding?.netRaised);
  const paid = amount(funding?.totalDisbursed);
  const progress = fundingProgress(funding?.netRaised, targetAmount);
  const hint = !progress
    ? 'Chưa đủ dữ liệu để tính tỷ lệ.'
    : progress.remaining === 0
      ? 'Đã đạt mục tiêu gây quỹ.'
      : progress.remaining < 0
        ? 'Vượt mục tiêu ' + amount(-progress.remaining)
        : 'Còn ' + amount(progress.remaining) + ' để đạt mục tiêu';
  return (
    <section className="u18" aria-labelledby="funding-heading">
      <div className="fund">
        <div className="cap bar">
          <div>
            <div className="label">{title}</div>
            <h2 id="funding-heading">Tiến độ chiến dịch</h2>
          </div>
          <span className="tile">
            <RiseIcon name="release" />
          </span>
        </div>
        <div className="fbody">
          <div className={'state ' + tone} role="status">
            <RiseIcon name={icon} />
            {label}
          </div>
          <div className="bar totals">
            <div>
              <small>Đã ghi nhận (mô phỏng)</small>
              <div className="mainval">{raised}</div>
              <div className="goal">Mục tiêu · {amount(targetAmount)}</div>
            </div>
            {progress && <Ring percent={progress.percent} />}
          </div>
          <div className="remaining">{hint}</div>
          <div className="stat row blue">
            <span className="tile">
              <RiseIcon name="release" />
            </span>
            <div>
              <small>Đã giải ngân (mô phỏng)</small>
              <strong>{paid}</strong>
            </div>
            <button
              type="button"
              className="info"
              aria-haspopup="dialog"
              onClick={() => dialog.current?.showModal()}
            >
              Chi tiết
            </button>
          </div>
          <div className="stat row gold">
            <span className="tile">
              <RiseIcon name="role" />
            </span>
            <div>
              <small>Người thụ hưởng dự kiến</small>
              <strong>
                {beneficiaryCount == null
                  ? 'Chưa cập nhật'
                  : beneficiaryCount.toLocaleString('vi-VN') + ' người'}
              </strong>
            </div>
          </div>
          {mode === 'open' ? (
            <Link className="action" to={'/campaigns/' + encodeURIComponent(slug) + '/contribute'}>
              Ghi nhận đóng góp mô phỏng <RiseIcon name="external" />
            </Link>
          ) : (
            <p className="closed">
              {mode === 'unknown'
                ? 'Chưa xác định được khả năng tiếp nhận đóng góp.'
                : 'Chiến dịch hiện chưa tiếp nhận đóng góp.'}
            </p>
          )}
          <div className="notice">
            <RiseIcon name="shield" />
            <div>
              <strong>Đóng góp mô phỏng</strong>Không nhận hoặc chuyển tiền thật. Yêu cầu mới cần
              quản trị viên xác nhận.
            </div>
          </div>
          <details>
            <summary>
              <RiseIcon name="clock" />
              Thông tin chiến dịch
            </summary>
            {schedule ? (
              <p>Thời gian dự kiến · {schedule}</p>
            ) : publishedAt ? (
              <p>Công bố · {dateLabel(publishedAt)}</p>
            ) : null}
            {location && <p>Địa điểm · {location}</p>}
            <Link to="/campaigns">Khám phá chiến dịch khác</Link>
          </details>
        </div>
      </div>
      <dialog ref={dialog} aria-labelledby="funding-help">
        <header className="bar">
          <h2 id="funding-help">Cách đọc số liệu</h2>
          <button type="button" aria-label="Đóng" onClick={() => dialog.current?.close()}>
            ×
          </button>
        </header>
        <div className="inside">
          <p>
            <strong>Ghi nhận · {raised}</strong>
            <br />
            Tỷ lệ gây quỹ so sánh số đã ghi nhận với mục tiêu. Tỷ lệ này không đo mức hoàn thành
            công việc.
          </p>
          <p>
            <strong>Giải ngân · {paid}</strong>
            <br />
            Đây là số tiền mô phỏng đã giải ngân cho chiến dịch. Xem từng mốc trong bảng “So sánh
            kinh phí” khi có dữ liệu cột mốc.
          </p>
          <p>
            Việc tiếp nhận đóng góp phụ thuộc vào trạng thái và quyền tiếp nhận của chiến dịch, kể
            cả khi đã đạt mục tiêu.
          </p>
          <button className="action" type="button" onClick={() => dialog.current?.close()}>
            Quay lại chiến dịch
          </button>
        </div>
      </dialog>
    </section>
  );
}
