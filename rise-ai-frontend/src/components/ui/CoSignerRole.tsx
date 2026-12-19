import { publicSigner } from '@/lib/co-signer';
import { RiseIcon } from './RiseIcon';

export function CoSignerRole({ address }: { address?: string | null }) {
  const signer = publicSigner(address);
  return (
    <section className="u10-card u10-role" data-tone={signer ? 'mint' : 'unknown'}>
      <header className="u10-head">
        <span className="u10-tile">
          <RiseIcon name={signer ? 'role' : 'unknown'} />
        </span>
        <h3>Co-signer độc lập</h3>
      </header>
      <div className="u10-body">
        {signer ? (
          <>
            <code>{signer}</code>
            <p>
              Đồng thuận theo từng đề nghị giải ngân sau khi xem xét minh chứng. Guardian có quyền tạm dừng,
              còn Co-signer có quyền đồng thuận và không nắm quyền tự chuyển tiền.
            </p>
            <p>Thao tác bằng ví riêng bên ngoài Rise AI. Ứng dụng không có nút ký.</p>
          </>
        ) : (
          <p role="status">
            Backend chưa công bố địa chỉ Co-signer hợp lệ. Không kết luận về quyền ký trên contract hiện tại.
          </p>
        )}
      </div>
    </section>
  );
}
