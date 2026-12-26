import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  Building2,
  Check,
  Coins,
  Compass,
  Droplets,
  GraduationCap,
  HeartHandshake,
  MapPin,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Utensils,
} from 'lucide-react';
import { Link } from 'react-router';
import { listActiveCampaigns, listCampaignMilestones } from '@/api/campaigns';
import type { CampaignCategory, CampaignResponse } from '@/api/contracts';
import { CampaignMedia } from '@/components/ui/CampaignMedia';
import { HeroArtwork } from '@/components/ui/HeroArtwork';
import { StatusMessage } from '@/components/ui/StatusMessage';
import {
  amountLabel,
  categoryLabel,
  dateLabel,
  milestoneLabel,
  progressLabel,
  progressValue,
} from '@/lib/campaign-display';

const categories: { value: CampaignCategory; label: string; icon: typeof GraduationCap }[] = [
  { value: 'EDUCATION', label: 'Giáo dục', icon: GraduationCap },
  { value: 'COMMUNITY', label: 'Cộng đồng', icon: HeartHandshake },
  { value: 'FOOD_SECURITY', label: 'Lương thực', icon: Utensils },
  { value: 'WATER_SANITATION', label: 'Nước sạch', icon: Droplets },
  { value: 'SCHOLARSHIP', label: 'Học bổng', icon: Award },
  { value: 'INFRASTRUCTURE', label: 'Cơ sở vật chất', icon: Building2 },
  { value: 'HEALTH', label: 'Y tế', icon: Stethoscope },
  { value: 'OTHER', label: 'Khác', icon: Compass },
];

export function HomePage() {
  const campaignsQuery = useQuery({
    queryKey: ['public-campaigns', 'home-mosaic'],
    queryFn: () => listActiveCampaigns({ size: 6 }),
  });

  const campaigns = campaignsQuery.data?.data ?? [];

  // DB-02: Select active clean-water candidate if present, else first active candidate.
  // The SAME featured campaign is used for both the spotlight and the milestone journey.
  const featuredCampaign: CampaignResponse | undefined =
    campaigns.find(
      (c) =>
        c.category === 'WATER_SANITATION' ||
        c.slug?.includes('nuoc-sach') ||
        c.slug?.includes('water')
    ) ?? campaigns[0];

  const milestonesQuery = useQuery({
    queryKey: ['campaign-milestones', featuredCampaign?.id],
    queryFn: () => listCampaignMilestones(featuredCampaign!.id!),
    enabled: Boolean(featuredCampaign?.id),
  });

  const bentoItems = campaigns.slice(0, 5);

  return (
    <>
      {/* 1. Concept B Deep Forest-Green Hero with 3-line cadence */}
      <section className="cb-hero" aria-labelledby="hero-title">
        <div className="cb-wrap">
          <div className="cb-hero__panel">
            <div>
              <span className="cb-pill-tag">
                Không gian khám phá sáng kiến cộng đồng · Bản mô phỏng
              </span>
              <h1 id="hero-title" className="cb-hero__title">
                <span className="block">Có nhau, mọi điều</span>
                <span className="block">tốt đẹp đều</span>
                <span className="cb-hero__highlight">gần hơn.</span>
              </h1>
              <p className="cb-hero__lead">
                Khám phá những chiến dịch cộng đồng, tìm hiểu mục tiêu và cùng theo dõi
                các thay đổi đang được thực hiện.
              </p>
              <div className="cb-hero__cta">
                <Link to="/campaigns" className="cb-btn-lime">
                  <span>Tìm hành trình phù hợp</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                <a href="#how" className="cb-btn-outline-light">
                  <span>Khám phá cách Rise AI hoạt động</span>
                </a>
              </div>
            </div>

            <div className="cb-hero-shapes" aria-label="Hình học minh họa sáng kiến">
              <div className="cb-shape-arch">
                <HeroArtwork scene="library" label="Tranh hình học minh họa góc thư viện nhỏ" />
              </div>
              <div className="cb-shape-col">
                <div className="cb-shape-circle">
                  <HeroArtwork scene="water" label="Tranh hình học minh họa nguồn nước" />
                </div>
                <div className="cb-shape-card">
                  Tranh minh họa hình học cho các sáng kiến mẫu — không tạo tài khoản ảo hay hoạt động trực tiếp giả.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Category Discovery Strip */}
      <section id="categories" className="cb-section" aria-labelledby="cat-heading">
        <div className="cb-wrap">
          <div className="cb-sec-head">
            <div>
              <p className="cb-sec-eyebrow">Lối vào theo lĩnh vực</p>
              <h2 id="cat-heading" className="cb-sec-title">
                Chọn lĩnh vực bạn muốn đồng hành
              </h2>
            </div>
            <Link to="/campaigns" className="cb-btn-outline-dark">
              <span>Xem tất cả chiến dịch</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className="cb-cat-strip">
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.value}
                  to={`/campaigns?category=${cat.value}`}
                  className="cb-cat-tile"
                >
                  <span className="cb-cat-glyph" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <div>
                    <div className="cb-cat-tile__name">{cat.label}</div>
                    <div className="text-xs text-cb-muted">Khám phá hành trình →</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Bento Campaign Mosaic with Authentic Artwork Fallback */}
      <section className="cb-section cb-section--soft" aria-labelledby="bento-heading">
        <div className="cb-wrap">
          <div className="cb-sec-head">
            <div>
              <p className="cb-sec-eyebrow">Chiến dịch cộng đồng tiêu biểu</p>
              <h2 id="bento-heading" className="cb-sec-title">
                Chiến dịch bạn có thể quan tâm
              </h2>
              <p className="cb-sec-sub">
                Các ô nội dung được sắp xếp đa dạng kích thước để làm nổi bật mục tiêu, địa điểm và tiến độ mô phỏng của từng sáng kiến.
              </p>
            </div>
            <Link to="/campaigns" className="cb-btn-forest">
              <span>Mở thư viện chiến dịch</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div aria-live="polite">
            {campaignsQuery.isPending ? (
              <StatusMessage title="Đang tải chiến dịch…" detail="Thông tin được cập nhật từ Backend." />
            ) : null}
            {campaignsQuery.isError ? (
              <StatusMessage error title="Chưa tải được chiến dịch" detail={campaignsQuery.error.message} />
            ) : null}
            {campaignsQuery.isSuccess && campaigns.length === 0 ? (
              <StatusMessage title="Chưa có chiến dịch công khai" detail="Các chiến dịch được công bố sẽ xuất hiện tại đây." />
            ) : null}

            {campaignsQuery.isSuccess && campaigns.length > 0 ? (
              <div className={bentoItems.length === 3 ? 'cb-bento cb-bento--trio' : 'cb-bento'}>
                {bentoItems.map((c, idx) => {
                  const isWide = bentoItems.length >= 4 && idx === 0;
                  const href = c.slug ? `/campaigns/${encodeURIComponent(c.slug)}` : '/campaigns';
                  const pctVal = progressValue(c.funding?.netRaised, c.targetAmount);
                  const pctLabel = progressLabel(c.funding?.netRaised, c.targetAmount);

                  return (
                    <article
                      key={c.id ?? c.slug ?? String(idx)}
                      className={isWide ? 'cb-tile cb-tile--wide' : 'cb-tile'}
                    >
                      <Link to={href} className="cb-tile__media" aria-label={`Xem hành trình: ${c.title}`}>
                        <CampaignMedia
                          src={c.coverImageUrl}
                          alt={c.title ?? 'Ảnh chiến dịch'}
                          category={c.category}
                          slug={c.slug}
                          className="h-full w-full"
                        />
                        <span className="cb-tile__badge">{categoryLabel(c.category)}</span>
                      </Link>

                      <div className="cb-tile__body">
                        <span className="cb-tile__loc">
                          <MapPin size={13} aria-hidden="true" />
                          <span>{c.location || 'Địa phương'}</span>
                          <span>·</span>
                          <span>{c.organization?.name || 'Tổ chức cộng đồng'}</span>
                        </span>
                        <h3 className="cb-tile__title">
                          <Link to={href}>{c.title ?? 'Chiến dịch chưa có tiêu đề'}</Link>
                        </h3>
                        <p className={isWide ? 'cb-tile__desc line-clamp-3' : 'cb-tile__desc line-clamp-2'}>
                          {c.shortDescription ?? 'Nội dung đang được cập nhật.'}
                        </p>

                        <div className="cb-tile__foot">
                          <div className="cb-prog">
                            <div className="cb-prog__top">
                              <span>
                                Đã ghi nhận (mô phỏng):{' '}
                                <strong className="tabular-nums">{amountLabel(c.funding?.netRaised, c.currency)}</strong>
                              </span>
                              <strong className="text-cb-forest tabular-nums">{pctLabel}</strong>
                            </div>
                            <progress
                              className="cb-prog__bar"
                              value={pctVal}
                              max={100}
                              aria-label={`Tiến độ huy động mô phỏng của ${c.title}`}
                            />
                            <div className="text-xs text-cb-muted">
                              Mục tiêu dự kiến: <span className="tabular-nums">{amountLabel(c.targetAmount, c.currency)}</span>
                            </div>
                          </div>
                          <div className="mt-3.5">
                            <Link to={href} className="cb-btn-outline-dark">
                              <span>Xem hành trình</span>
                              <ArrowRight size={15} aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* 4. Deep Forest-Green Featured Campaign Spotlight with Category Artwork Fallback */}
      {featuredCampaign ? (
        <section className="cb-section" aria-labelledby="spotlight-heading">
          <div className="cb-wrap">
            <div className="cb-spotlight">
              <div className="cb-spotlight__art">
                <CampaignMedia
                  src={featuredCampaign.coverImageUrl}
                  alt={featuredCampaign.title ?? 'Ảnh chiến dịch tiêu điểm'}
                  category={featuredCampaign.category}
                  slug={featuredCampaign.slug}
                  variant="story"
                  className="h-full w-full"
                />
              </div>
              <div>
                <span className="cb-pill-tag">Tiêu điểm câu chuyện cộng đồng · Mô phỏng</span>
                <h2
                  id="spotlight-heading"
                  className="cb-spotlight__title"
                >
                  {featuredCampaign.title}
                </h2>
                <p className="cb-spotlight__lead">
                  {featuredCampaign.fullDescription || featuredCampaign.shortDescription}
                </p>
                {featuredCampaign.problemStatement ? (
                  <p className="cb-spotlight__solution">
                    <strong>Bối cảnh & vấn đề:</strong> {featuredCampaign.problemStatement}
                  </p>
                ) : null}
                {featuredCampaign.solutionDescription ? (
                  <p className="cb-spotlight__solution">
                    <strong>Giải pháp đề xuất:</strong> {featuredCampaign.solutionDescription}
                  </p>
                ) : null}

                <div className="cb-spotlight__stat">
                  Đã ghi nhận (mô phỏng):{' '}
                  <strong className="tabular-nums">{amountLabel(featuredCampaign.funding?.netRaised, featuredCampaign.currency)}</strong> /{' '}
                  <span className="tabular-nums">{amountLabel(featuredCampaign.targetAmount, featuredCampaign.currency)}</span>{' '}
                  (<strong className="text-cb-lime tabular-nums">{progressLabel(featuredCampaign.funding?.netRaised, featuredCampaign.targetAmount)}</strong>) · Đơn vị:{' '}
                  <strong>{featuredCampaign.organization?.name || 'Tổ chức cộng đồng'}</strong>
                </div>

                <div className="mt-6">
                  <Link
                    to={
                      featuredCampaign.slug
                        ? `/campaigns/${encodeURIComponent(featuredCampaign.slug)}`
                        : '/campaigns'
                    }
                    className="cb-btn-lime"
                  >
                    <span>Đọc và theo dõi các cột mốc</span>
                    <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* 5. Editorial Milestone Timeline (DB-02: Left Context, Right Continuous Timeline) */}
      <section id="how" className="cb-section cb-section--soft" aria-labelledby="milestones-heading">
        <div className="cb-wrap">
          <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.35fr]">
            {/* Left Column: Context, Status Distinction & Action */}
            <div>
              <p className="cb-sec-eyebrow">Theo dõi từng chặng</p>
              <h2 id="milestones-heading" className="cb-sec-title">
                Một hành trình được thực hiện như thế nào?
              </h2>
              <p className="mt-3 text-sm leading-7 text-cb-muted">
                {featuredCampaign
                  ? `Lộ trình minh bạch từ chiến dịch “${featuredCampaign.title}”: kế hoạch giải ngân được chia thành các cột mốc cụ thể, gắn liền với điều kiện nghiệm thu và chứng từ thực địa.`
                  : 'Kế hoạch sử dụng ngân sách được chia theo từng giai đoạn và cập nhật trạng thái minh bạch.'}
              </p>

              {/* Status Distinction Breakdown */}
              <div className="mt-6 rounded-2xl border border-cb-border bg-cb-white p-5 space-y-3.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-cb-forest">
                  Phân biệt trạng thái cột mốc
                </h3>
                <div className="space-y-2.5 text-xs text-cb-muted">
                  <div className="flex items-start gap-2.5">
                    <span className="cb-chip-state cb-chip-state--done mt-0.5 shrink-0">
                      <Check size={12} aria-hidden="true" /> Hoàn thành
                    </span>
                    <span>Đã nghiệm thu kết quả bàn giao và giải ngân kinh phí tương ứng.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="cb-chip-state cb-chip-state--active mt-0.5 shrink-0">
                      Đang thực hiện
                    </span>
                    <span>Đang thi công thực tế hoặc nộp minh chứng để quản trị viên thẩm định.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="cb-chip-state mt-0.5 shrink-0">
                      Dự kiến
                    </span>
                    <span>Cột mốc trong giai đoạn kế tiếp, chưa mở khóa quỹ tạm giữ.</span>
                  </div>
                </div>
                <div className="border-t border-cb-border pt-3 text-[11px] text-cb-muted">
                  * Trạng thái &quot;Đã gửi minh chứng&quot; phản ánh hồ sơ do đơn vị nộp, không đồng nghĩa giải ngân đã được phê duyệt.
                </div>
              </div>

              {featuredCampaign?.slug ? (
                <div className="mt-6">
                  <Link
                    to={`/campaigns/${encodeURIComponent(featuredCampaign.slug)}`}
                    className="cb-btn-outline-dark"
                  >
                    <span>Mở chi tiết chiến dịch</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              ) : null}
            </div>

            {/* Right Column: Continuous Vertical Timeline using Real API Data */}
            <div aria-live="polite">
              {milestonesQuery.isPending ? (
                <StatusMessage title="Đang tải lộ trình cột mốc…" detail="Thông tin được cập nhật từ Backend." />
              ) : null}
              {milestonesQuery.isError ? (
                <StatusMessage error title="Chưa tải được cột mốc" detail={milestonesQuery.error.message} />
              ) : null}
              {milestonesQuery.isSuccess && (!milestonesQuery.data || milestonesQuery.data.length === 0) ? (
                <StatusMessage
                  title="Chưa có dữ liệu cột mốc chi tiết"
                  detail="Chiến dịch này chưa công bố các cột mốc thực hiện hoặc đang trong giai đoạn hoàn thiện kế hoạch."
                />
              ) : null}

              {milestonesQuery.isSuccess && milestonesQuery.data && milestonesQuery.data.length > 0 ? (
                <ol className="cb-vtime">
                  {milestonesQuery.data.map((m, index) => {
                    const isDone = m.milestoneStatus === 'COMPLETED' || m.milestoneStatus === 'DISBURSED';
                    const isActive =
                      m.milestoneStatus === 'IN_PROGRESS' ||
                      m.milestoneStatus === 'EVIDENCE_SUBMITTED' ||
                      m.milestoneStatus === 'UNDER_REVIEW';

                    const nodeClass = isDone
                      ? 'cb-vtime__node cb-vtime__node--done'
                      : isActive
                        ? 'cb-vtime__node cb-vtime__node--active'
                        : 'cb-vtime__node';

                    const chipClass = isDone
                      ? 'cb-chip-state cb-chip-state--done'
                      : isActive
                        ? 'cb-chip-state cb-chip-state--active'
                        : 'cb-chip-state';

                    const seq = m.sequenceNumber ?? index + 1;

                    return (
                      <li key={m.id ?? String(seq)} className="cb-vtime__item">
                        <div className={nodeClass + ' tabular-nums'} aria-hidden="true">
                          {isDone ? <Check size={18} /> : String(seq).padStart(2, '0')}
                        </div>
                        <div className="cb-vtime__card">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-base font-bold text-cb-ink">
                              Cột mốc {seq}: {m.title}
                            </h3>
                            <span className={chipClass}>{milestoneLabel(m.milestoneStatus)}</span>
                          </div>
                          <p className="mt-1.5 text-xs leading-5 text-cb-muted">
                            {m.description || m.expectedDeliverables || 'Nội dung hạng mục đang được cập nhật.'}
                          </p>
                          {m.releaseConditions ? (
                            <p className="mt-1 text-xs text-cb-muted">
                              <strong>Điều kiện giải ngân:</strong> {m.releaseConditions}
                            </p>
                          ) : null}
                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-cb-border pt-2.5 text-xs text-cb-muted">
                            <div>
                              Dự kiến: <strong className="text-cb-ink tabular-nums">{amountLabel(m.plannedAmount)}</strong>
                            </div>
                            <div>
                              Giải ngân (mô phỏng):{' '}
                              <strong className="text-cb-ink tabular-nums">{amountLabel(m.releasedAmount)}</strong>
                            </div>
                            <div>
                              Hạn dự kiến: <span className="tabular-nums">{dateLabel(m.dueAt)}</span>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Editorial Evidence Ledger (DB-02: 3 Information Groups) */}
      <section id="trust" className="cb-section" aria-labelledby="trust-heading">
        <div className="cb-wrap">
          <div className="cb-sec-head">
            <div>
              <p className="cb-sec-eyebrow">Minh bạch & Trách nhiệm giải trình</p>
              <h2 id="trust-heading" className="cb-sec-title">
                Sổ cái minh chứng & Cơ chế giám sát ba chiều
              </h2>
              <p className="cb-sec-sub">
                Mọi sáng kiến cộng đồng tuân thủ nguyên tắc minh bạch ba chiều: định danh đơn vị triển khai, hạch toán ngân sách mô phỏng theo cột mốc và thẩm định độc lập bởi con người.
              </p>
            </div>
          </div>

          <div className="cb-ledger">
            {/* Nhóm 1: Ai thực hiện */}
            <div className="cb-ledger__col">
              <div className="cb-ledger__badge">
                <span className="cb-chip-state cb-chip-state--done">
                  <ShieldCheck size={13} aria-hidden="true" /> Nhóm 01 · Chủ thể
                </span>
                <span className="text-xs font-semibold text-cb-muted">Xác minh danh tính</span>
              </div>
              <h3 className="cb-ledger__heading">Ai thực hiện?</h3>
              <p className="cb-ledger__role">Tổ chức cộng đồng & Đơn vị cơ sở</p>
              <p className="cb-ledger__text">
                Mỗi chiến dịch công khai tên đơn vị, phân loại tổ chức và trạng thái xác minh trong hệ thống (Đã xác minh, Chờ xem xét, Chưa xác minh). Trạng thái phản ánh hồ sơ lưu trữ, không thay thế việc tìm hiểu độc lập của cộng đồng.
              </p>
              <div className="cb-ledger__meta">
                <strong>Hồ sơ đối chiếu:</strong> Quyết định thành lập, thông tin người đại diện và cam kết sử dụng nguồn lực đúng mục tiêu.
              </div>
            </div>

            {/* Nhóm 2: Nguồn lực được ghi nhận */}
            <div className="cb-ledger__col">
              <div className="cb-ledger__badge">
                <span className="cb-chip-state cb-chip-state--active">
                  <Coins size={13} aria-hidden="true" /> Nhóm 02 · Tài chính
                </span>
                <span className="text-xs font-semibold text-cb-muted">Quỹ tạm giữ mô phỏng</span>
              </div>
              <h3 className="cb-ledger__heading">Nguồn lực được ghi nhận</h3>
              <p className="cb-ledger__role">Sổ cái phân bổ & Quỹ tạm giữ</p>
              <p className="cb-ledger__text">
                Rise AI là môi trường mô phỏng. Mọi khoản đóng góp và giải ngân đều được gắn nhãn mô phỏng rõ ràng, không tiếp nhận hoặc chuyển tiền thật. Ngân sách chia theo từng cột mốc, chỉ giải ngân khi đủ chứng từ bàn giao.
              </p>
              <div className="cb-ledger__meta">
                <strong>Chứng từ lưu trữ:</strong> Hóa đơn chi tiêu, biên bản bàn giao và đối soát số dư quỹ tạm giữ mô phỏng.
              </div>
            </div>

            {/* Nhóm 3: Ai kiểm chứng */}
            <div className="cb-ledger__col">
              <div className="cb-ledger__badge">
                <span className="cb-chip-state">
                  <UserCheck size={13} aria-hidden="true" /> Nhóm 03 · Quyết định
                </span>
                <span className="text-xs font-semibold text-cb-muted">Con người thẩm định</span>
              </div>
              <h3 className="cb-ledger__heading">Ai kiểm chứng?</h3>
              <p className="cb-ledger__role">Người quản trị có thẩm quyền & AI hỗ trợ</p>
              <p className="cb-ledger__text">
                Các bước xét duyệt hồ sơ và quyết định giải ngân do người quản trị có thẩm quyền thực hiện thủ công. Các công cụ giám sát AI chỉ đưa ra cảnh báo tham khảo về bất thường, không tự động duyệt hay khóa giao dịch.
              </p>
              <div className="cb-ledger__meta">
                <strong>Nguyên tắc cốt lõi:</strong> Quyết định cuối cùng thuộc về con người; AI không thay thế thẩm quyền quản trị.
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
