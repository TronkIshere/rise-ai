import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import type { DonationResponse } from '@/api/contracts';
import { amountLabel, dateLabel } from '@/lib/campaign-display';
import { donationLabel } from '@/lib/donor-display';

/** Existing Backend donation record, never a payment or on-chain receipt. */
export function DonorReceiptCard({donation,campaignTitle,children}:{donation:DonationResponse;campaignTitle:string;children?:ReactNode}){
  const status=donation.donationStatus??'UNKNOWN';
  return <div className="donor-receipt donor-art-receipt grid min-w-0 grid-cols-[108px_minmax(0,1fr)] text-(--donor-art-color-673410) [@media(max-width:620px)]:grid-cols-[74px_minmax(0,1fr)]" data-donation-status={status} data-donation-id={donation.id} aria-label="Thông tin biên nhận đóng góp mô phỏng">
    <div className="donor-art-receipt-head"><span>02 / RECORD · BIÊN NHẬN</span><span aria-hidden="true">♡</span></div>
    <div className="donor-art-receipt-body"><span className="donor-art-status" data-status={status}>{donationLabel(donation.donationStatus)}</span>
      <h3 className="donor-art-receipt-title">{campaignTitle}</h3><p className="donor-art-bigamount">{amountLabel(donation.amount,donation.currency)}</p>
      <dl className="donor-art-fields">
        <div className="donor-art-field"><dt>Mã khoản đóng góp</dt><dd>{donation.donationCode||'Chưa có mã từ Backend'}</dd></div>
        <div className="donor-art-field"><dt>Ngày tạo yêu cầu</dt><dd>{dateLabel(donation.createdAt)}</dd></div>
        {donation.confirmedAt?<div className="donor-art-field"><dt>Thời điểm xác nhận</dt><dd>{dateLabel(donation.confirmedAt)}</dd></div>:null}
        {donation.simulatedReference?<div className="donor-art-field"><dt>Tham chiếu giả lập</dt><dd>{donation.simulatedReference}</dd></div>:null}
        {donation.anonymous?<div className="donor-art-field"><dt>Quyền riêng tư</dt><dd>Ẩn tên trên danh sách công khai</dd></div>:null}
      </dl>
      <p className="donor-art-note">Đây là bản ghi mô phỏng từ Backend, không phải chứng từ thanh toán thật. Chưa có biên nhận on-chain riêng cho khoản đóng góp này; trạng thái giải ngân không thay thế xác nhận đóng góp.</p>
      {children}
      <Link className="donor-art-smallbtn" to="/transparency">Xem nguyên tắc đối chiếu chung <ArrowUpRight size={16} aria-hidden="true"/></Link>
    </div>
  </div>;
}
