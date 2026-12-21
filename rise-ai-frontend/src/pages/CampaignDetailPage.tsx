import {CategoryIllustration} from './CategoryIllustration';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ArrowLeft, CalendarDays, Heart, HeartHandshake, MapPin, ShieldCheck, Sprout, TriangleAlert, UsersRound, type LucideIcon } from 'lucide-react';
import { ApiError } from '@/api/client';
import { getCampaignBySlug } from '@/api/campaigns';
import type { CampaignResponse } from '@/api/contracts';
import { MilestoneJourney } from './MilestoneJourney';
import { Container } from '@/components/layout/Container';
import { CampaignChainPanel, ChainBadge, CampaignReconciliation } from '@/pages/OnchainViews';
import {AlbumView} from './AlbumView';
import { useCallback, useState } from 'react';
import { useMediaQuery } from '@/lib/useDesktopViewport';
import { albumOf } from '@/lib/campaign-media';
import { legacyCampaignImage } from '@/lib/useCampaignImage';
import { CampaignMedia } from '@/components/ui/CampaignMedia';
import { CampaignFunding } from './CampaignFunding';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { categoryLabel, dateLabel, statusLabel } from '@/lib/campaign-display';
import './CampaignArtwork.css';

function datePeriod(start?: string, end?: string) {
  if (start && end) return dateLabel(start) + ' – ' + dateLabel(end);
  return start ? dateLabel(start) : end ? 'Đến ' + dateLabel(end) : undefined;
}

function DetailSection({ heading, children, icon: Icon }: { heading: string; children?: string; icon?: LucideIcon }) {
  if (!children?.trim()) return null;
  return <section className="campaign-flow-story-section">
    <h2>{Icon ? <Icon className="detail-story-icon hidden xl:inline-block" size={25} aria-hidden="true" /> : null}{heading}</h2>
    <p>{children}</p>
  </section>;
}

function DetailGallery({ campaign }: { campaign: CampaignResponse }) {
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set<string>());
  const skip = useCallback((key: string) => {
    setFailed(previous => new Set(previous).add(key));
  }, []);
  const album = albumOf(campaign);
  album.gallery = album.gallery.filter(photo =>
    photo.source === 'UPLOAD'
      ? campaign.id && photo.id && !failed.has(photo.id)
      : photo.url && legacyCampaignImage(photo.url) && !failed.has(photo.url)
  );
  if (!album.gallery.length) return null;
  return <section className="campaign-flow-gallery" aria-labelledby="detail-gallery-heading">
    <h2 id="detail-gallery-heading">Hình ảnh chiến dịch</h2>
    <p>Ảnh được cung cấp trong hồ sơ chiến dịch, không thay thế việc thẩm định minh chứng.</p>
    <AlbumView id={campaign.id} album={album} onUnavailable={skip}/>
  </section>;
}

function DetailContent({ campaign, slug }: { campaign: CampaignResponse; slug: string }) {
  const title = campaign.title?.trim() || 'Hồ sơ chiến dịch chưa có tiêu đề';
  const isFood = campaign.category === 'FOOD_SECURITY';
  const schedule = datePeriod(campaign.startAt, campaign.endAt);
  // Match the single-column layout so keyboard focus follows the visible order.
  const singleColumn = useMediaQuery('(max-width: 1000px)');
  const funding = (
    <div className="campaign-flow-summary-track">
      <CampaignFunding campaign={campaign} slug={slug} title={title} schedule={schedule} />
    </div>
  );
  return <>
    <div className="detail-hero-copy">
    <div className="campaign-flow-status-tags">
      <span>{categoryLabel(campaign.category)}</span>
      <span>{statusLabel(campaign.campaignStatus)}</span>
      <span className="campaign-flow-tag-warm">MÔ PHỎNG</span>
      <ChainBadge />
    </div>
    <h1 className="campaign-flow-title">{title}</h1>
    {campaign.shortDescription ? <p className="campaign-flow-intro">{campaign.shortDescription}</p> : null}
    <div className="campaign-flow-facts">
      {campaign.location ? <span><MapPin size={17} aria-hidden="true"/>{campaign.location}</span> : null}
      {schedule || campaign.publishedAt ? <span><CalendarDays size={17} aria-hidden="true"/>{schedule ? 'Dự kiến: ' + schedule : 'Công bố: ' + dateLabel(campaign.publishedAt)}</span> : null}
      {campaign.beneficiaryCount != null ? <span><UsersRound size={17} aria-hidden="true"/>{new Intl.NumberFormat('vi-VN').format(campaign.beneficiaryCount)} người thụ hưởng dự kiến</span>
        : campaign.organization?.name ? <span><HeartHandshake size={17} aria-hidden="true"/>{campaign.organization.name}</span> : null}
    </div>
    </div>
    <div className="campaign-flow-columns">
      <div className="min-w-0">
        <div className="campaign-flow-cover" data-illustration={isFood ? 'kitchen' : 'community'}>
          <CampaignMedia
            campaignId={campaign.id} photo={albumOf(campaign).cover}
            alt={'Ảnh đại diện: ' + title}
            className="campaign-flow-cover-image"
            fallback={<CategoryIllustration category={campaign.category} className="campaign-flow-cover-image"/>}
            renderCaption={(hasImage) => <span className="campaign-flow-cover-caption">
              {hasImage ? 'ẢNH TỪ HỒ SƠ / KHÔNG THAY THẾ MINH CHỨNG' : 'ẢNH MINH HỌA · KHÔNG PHẢI ẢNH THẬT CỦA CHIẾN DỊCH'}
            </span>}
          />
        </div>
        <div className="campaign-flow-story">
          <div className="campaign-flow-eyebrow">Câu chuyện chiến dịch</div>
          <div className="detail-story-intro">
            <div>
              <h2>Cùng cộng đồng tạo tác động</h2>
              {campaign.fullDescription ? <p className="detail-story-copy">{campaign.fullDescription}</p> : null}
            </div>
            <figure className="detail-story-art hidden xl:block">
              <img src={isFood ? '/campaign-detail/story.webp' : '/home-art/story-scene-community.jpg'} alt="" loading="lazy"/>
              <figcaption>Ảnh minh họa</figcaption>
            </figure>
          </div>
          <div className="detail-story-cards">
            <DetailSection heading="Vấn đề" icon={TriangleAlert}>{campaign.problemStatement}</DetailSection>
            <DetailSection heading="Cách tiếp cận" icon={Sprout}>{campaign.solutionDescription}</DetailSection>
            <DetailSection heading="Tác động kỳ vọng" icon={Heart}>{campaign.impactGoals}</DetailSection>
          </div>
          <DetailSection heading="Những người được hỗ trợ">{campaign.beneficiaryDescription}</DetailSection>
          {!campaign.fullDescription && !campaign.problemStatement && !campaign.solutionDescription && !campaign.impactGoals && !campaign.beneficiaryDescription
            ? <p className="campaign-flow-muted">Chưa có nội dung chi tiết.</p> : null}
        </div>
        <DetailGallery key={campaign.id} campaign={campaign} />
        {singleColumn && funding}
        <MilestoneJourney key={campaign.id} campaign={campaign} />
        {campaign.id ? <CampaignChainPanel campaignId={campaign.id} /> : null}
      </div>
      <aside className="campaign-flow-aside" aria-label="Tiến độ và hành động">
        {!singleColumn && funding}
        {campaign.organization?.name ? <section className="campaign-flow-organization">
          <p className="campaign-flow-eyebrow">ĐƠN VỊ TRIỂN KHAI</p>
          <h2>{campaign.organization.name}</h2>
          {campaign.organization.verificationStatus === 'VERIFIED' ? <p className="campaign-flow-verified"><ShieldCheck size={17} aria-hidden="true"/>Đã xác minh trong hệ thống</p> : <p>Trạng thái xác minh chưa được công bố.</p>}
          <p>Trạng thái nội bộ không thay thế việc xác minh pháp lý.</p>
        </section> : null}
        <div className="campaign-flow-ai-note"><UsersRound size={22} aria-hidden="true"/>
          <p>AI chỉ cung cấp cảnh báo hỗ trợ. Các quyết định phê duyệt, giải ngân và xử lý khiếu nại thuộc về con người.</p>
        </div>
      </aside>
    </div>
    {campaign.id ? <CampaignReconciliation key={campaign.id} campaignId={campaign.id} /> : null}
  </>;
}

export function CampaignDetailPage() {
  const { slug } = useParams();
  const campaign = useQuery({
    queryKey: ['campaign', slug],
    queryFn: () => getCampaignBySlug(slug!),
    enabled: Boolean(slug),
  });
  const missing = campaign.error instanceof ApiError && campaign.error.status === 404;
  return <div className="campaign-flow campaign-detail-flow" data-content-ready={Boolean(slug && campaign.isSuccess)}>
    {slug && campaign.isSuccess ? (
      <div className="campaign-art" aria-hidden="true" data-category={campaign.data.category}>
        <div className="campaign-art-fixed" />
      </div>
    ) : null}
    <div className="campaign-flow-topband"><Container>
      <Link className="campaign-flow-back" to="/campaigns"><ArrowLeft size={17} aria-hidden="true"/> Trở về danh sách chiến dịch</Link>
    </Container></div>
    <Container className="campaign-flow-container">
      {!slug ? <StatusMessage error title="Đường dẫn chiến dịch không hợp lệ" /> : null}
      {slug && campaign.isPending ? <StatusMessage title="Đang tải hồ sơ chiến dịch…" /> : null}
      {slug && campaign.isError ? <div className="campaign-flow-retry" role="alert">
        <StatusMessage error title={missing ? 'Không tìm thấy chiến dịch' : 'Không thể tải chiến dịch'}
          detail={missing ? 'Hồ sơ không tồn tại hoặc chưa được công bố.' : campaign.error.message}/>
        <div className="campaign-flow-actions"><Link to="/campaigns">Quay về danh sách</Link>
          {!missing ? <button type="button" onClick={() => void campaign.refetch()}>Thử tải lại</button> : null}</div>
      </div> : null}
      {slug && campaign.isSuccess ? <DetailContent campaign={campaign.data} slug={slug} /> : null}
    </Container>
    {slug && campaign.isSuccess ? <div className="detail-footer-landscape hidden xl:block" aria-hidden="true"/> : null}
  </div>;
}
