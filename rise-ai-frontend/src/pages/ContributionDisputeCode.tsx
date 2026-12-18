import { useId, useRef, useState } from 'react';
import { Copy, Download, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function ContributionDisputeCode({ code, pendingLabel, onSaved }:
  { code: string; pendingLabel?: string; onSaved: () => void }) {
  const titleId = useId();
  const [notice, setNotice] = useState('');
  const codeText = useRef<HTMLElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      onSaved();
      setNotice('Đã sao chép mã tranh chấp.');
    } catch {
      const text = codeText.current;
      if (text) window.getSelection()?.selectAllChildren(text);
      setNotice('Hãy sao chép mã đã chọn bằng bàn phím hoặc tải tệp.');
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([code + '\n'], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rise-ai-ma-tranh-chap.txt';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    onSaved();
    setNotice('Đã yêu cầu tải tệp mã tranh chấp.');
  }

  return <section className="donor-dispute-card" data-tone="amber" aria-labelledby={titleId}>
    <header className="donor-dispute-head"><span className="donor-dispute-icon"><KeyRound size={19} aria-hidden="true"/></span>
      <h3 id={titleId}>{pendingLabel ? 'Lưu mã của yêu cầu chưa đối chiếu' : 'Lưu mã tranh chấp'}</h3></header>
    <div className="donor-dispute-body">
      {pendingLabel && <p><strong>{pendingLabel}</strong> · Chưa xác định được Backend đã ghi nhận hay chưa. Hãy lưu mã này để dùng nếu yêu cầu được ghi nhận.</p>}
      <p>Mã chỉ hiện ở đây. Nếu mất mã, bạn mất quyền dùng mã cho khoản đóng góp này. Rise AI không thể cấp lại.</p>
      <code className="donor-dispute-code" ref={codeText}>{code}</code>
      <div className="donor-dispute-actions">
        <Button type="button" variant="outline" className="donor-dispute-button" onClick={() => void copy()}><Copy size={16} aria-hidden="true"/> Sao chép mã</Button>
        <Button type="button" className="donor-dispute-button" onClick={download}><Download size={16} aria-hidden="true"/> Tải mã (.txt)</Button>
      </div>
      <span role="status">{notice}</span>
    </div>
  </section>;
}
