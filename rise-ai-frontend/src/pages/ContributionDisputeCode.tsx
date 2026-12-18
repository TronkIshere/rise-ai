import { useEffect, useRef, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useBeforeUnload, useBlocker } from 'react-router';
import { Button } from '@/components/ui/Button';

const leaveMessage = 'Bạn chưa lưu mã tranh chấp. Nếu rời bước này, mã không thể được cấp lại. Bạn vẫn muốn rời trang?';

export function ContributionDisputeCode({ code }: { code: string }) {
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState('');
  const codeText = useRef<HTMLElement>(null);
  const { state, proceed, reset } = useBlocker(!saved);
  useEffect(() => {
    if (state !== 'blocked') return;
    if (window.confirm(leaveMessage)) proceed();
    else reset();
  }, [state, proceed, reset]);
  useBeforeUnload(event => {
    if (!saved) {
      event.preventDefault();
      event.returnValue = true;
    }
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setSaved(true);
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
    setSaved(true);
    setNotice('Đã yêu cầu tải tệp mã tranh chấp.');
  }

  return <section className="donor-dispute-card" data-tone="amber" aria-labelledby="save-dispute-code">
    <header className="donor-dispute-head"><span className="donor-dispute-icon"><KeyRound size={19} aria-hidden="true"/></span>
      <h3 id="save-dispute-code">Lưu mã tranh chấp</h3></header>
    <div className="donor-dispute-body">
      <p>Mã chỉ hiện ở bước này. Nếu mất mã, bạn mất quyền dùng mã cho khoản đóng góp này. Rise AI không thể cấp lại.</p>
      <code className="donor-dispute-code" ref={codeText}>{code}</code>
      <div className="donor-dispute-actions">
        <Button type="button" variant="outline" className="donor-dispute-button" onClick={() => void copy()}>Sao chép mã</Button>
        <Button type="button" className="donor-dispute-button" onClick={download}>Tải mã (.txt)</Button>
      </div>
      <span role="status">{notice}</span>
    </div>
  </section>;
}
