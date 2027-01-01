import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { ChainConfig } from '@/api/transparency';
import { RiseIcon, type RiseIconName } from '@/components/ui/RiseIcon';
import { CoSignerRole } from '@/components/ui/CoSignerRole';
import { publicSigner } from '@/lib/co-signer';
import { compareAddress, escrowMode, isAddress } from '@/lib/escrow-status';
import './EscrowStatus.css';

const states = {
  active: [
    'mint',
    'signed',
    'Đang hoạt động',
    'Chương trình ký quỹ trên mạng thử nghiệm đang hoạt động.',
  ],
  paused: [
    'gold',
    'hold',
    'Đang tạm dừng',
    'Chương trình đang tạm dừng. Chưa có thông tin về thời điểm hoạt động trở lại.',
  ],
  unknown: [
    'blue',
    'unknown',
    'Chưa rõ trạng thái',
    'Đã xác định được Solana Devnet nhưng chưa có trạng thái hoạt động của chương trình.',
  ],
  offchain: [
    'blue',
    'offchain',
    'Ký quỹ ngoài chuỗi',
    'Hệ thống đang dùng ký quỹ mô phỏng ngoài blockchain. Không có địa chỉ Devnet để đối chiếu.',
  ],
  wrongNetwork: [
    'red',
    'conflict',
    'Không đúng mạng',
    'Hệ thống không chạy trên Solana Devnet. Địa chỉ và trạng thái chương trình được ẩn để tránh nhầm mạng.',
  ],
  unavailable: [
    'gold',
    'unknown',
    'Chưa xác minh được Devnet',
    'Chưa đủ thông tin để xác nhận mạng thử nghiệm. Hãy kiểm tra lại sau.',
  ],
  loading: ['blue', 'loading', 'Đang tải cấu hình', 'Đang kiểm tra mạng và thông tin chương trình.'],
  error: [
    'red',
    'failed',
    'Không tải được cấu hình',
    'Kết nối bị gián đoạn. Chưa thể kết luận chương trình đang hoạt động hay tạm dừng.',
  ],
} as const;
const entries = [
  [
    'programAddress',
    'Chương trình ký quỹ',
    'lock',
    'mint',
    'Quản lý khoản tiền ký quỹ theo quy tắc của chương trình. Trạng thái hoạt động không xác nhận một khoản giải ngân cụ thể.',
  ],
  [
    'mintAddress',
    'Token rVND mô phỏng',
    'release',
    'gold',
    'Đại diện cho giá trị mô phỏng trên Solana Devnet. Đây không phải tiền thật hay chứng từ chuyển khoản.',
  ],
  [
    'beneficiaryAddress',
    'Ví thụ hưởng',
    'request',
    'blue',
    'Nhận rVND khi giải ngân và là ví duy nhất xác nhận được việc đã nhận tiền. Địa chỉ được ghi trong từng chiến dịch.',
  ],
  [
    'guardianAddress',
    'Guardian',
    'shield',
    'red',
    'Có thể tạm dừng giải ngân để xem xét. Guardian thao tác bằng ví riêng bên ngoài Rise AI.',
  ],
  ['coSignerAddress', 'Co-signer độc lập', 'role', 'mint', null],
] as const;

function Tile({ name }: { name: RiseIconName }) {
  return (
    <span className="tile">
      <RiseIcon name={name} size={28} />
    </span>
  );
}
function SafeArt() {
  return (
    <svg
      className="art"
      viewBox="0 0 230 172"
      aria-hidden="true"
      stroke="var(--u15-072f26)"
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g transform="rotate(-6 112 85)">
        <path
          fill="var(--u15-048964)"
          d="M48 38L86 23H183Q196 23 196 36V125Q196 136 185 139L153 151H51Z"
        />
        <path fill="var(--u15-a6f1ce)" d="M47 38L81 23H182Q188 23 192 27L158 43Z" />
        <rect x="40" y="37" width="124" height="115" rx="14" fill="var(--u15-54e0ad)" />
        <rect x="53" y="50" width="98" height="89" rx="9" fill="var(--u15-12614d)" />
        <rect x="62" y="58" width="86" height="78" rx="7" fill="var(--u15-dffce8)" />
        <path d="M50 67H63V84H50ZM50 106H63V123H50Z" fill="var(--u15-80d9fa)" />
        <circle cx="103" cy="99" r="27" fill="var(--u15-ba6717)" />
        <circle cx="103" cy="94" r="27" fill="var(--u15-ffbd48)" />
        <path d="M103 73V115M85 84L121 104M85 104L121 84" strokeWidth="6" />
        <circle cx="103" cy="94" r="10" fill="var(--u15-fff5d3)" />
        <path d="M175 71L185 67M175 80L185 76M175 89L185 85" />
      </g>
      <g transform="rotate(10 169 127)">
        <path d="M157 122V111A16 16 0 0 1 189 111V122" fill="none" strokeWidth="13" />
        <path
          d="M157 122V111A16 16 0 0 1 189 111V122"
          fill="none"
          stroke="var(--u15-fff6d8)"
          strokeWidth="6"
        />
        <rect x="146" y="116" width="54" height="39" rx="8" fill="var(--u11-ffb449)" />
        <circle cx="173" cy="132" r="4" fill="var(--u10-103c30)" />
        <path d="M173 134V142" strokeWidth="5" />
      </g>
      <path fill="var(--u15-ffcb67)" d="M31 17Q33 35 49 37Q33 39 31 56Q27 39 12 37Q28 35 31 17Z" />
      <path
        fill="var(--u10-8ddaf6)"
        d="M210 47L214 57L224 61L214 64L210 76L206 65L196 61L206 57Z"
      />
    </svg>
  );
}
const feedback = {
  empty: ['gold', 'unknown', 'Chưa nhập địa chỉ', 'Nhập địa chỉ công khai cần kiểm tra.'],
  invalid: [
    'gold',
    'unknown',
    'Địa chỉ không hợp lệ',
    'Địa chỉ Solana có 32–44 ký tự, không chứa 0, O, I và l.',
  ],
  match: [
    'mint',
    'signed',
    'Địa chỉ trùng khớp',
    'Hai địa chỉ giống nhau từng ký tự, kể cả chữ hoa và chữ thường. Kết quả không xác minh chủ sở hữu hay giao dịch.',
  ],
  different: [
    'red',
    'conflict',
    'Địa chỉ không khớp',
    'Kiểm tra lại toàn bộ địa chỉ và mạng đã chọn.',
  ],
  unavailable: ['gold', 'unknown', 'Chưa thể đối chiếu', 'Chưa có địa chỉ hợp lệ.'],
} as const;
function AddressCheck({ address }: { address: string }) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState<ReturnType<typeof compareAddress> | null>(null);
  const message = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result) message.current?.scrollIntoView({ block: 'nearest' });
  }, [result]);
  const [tone, icon, title, body] = feedback[result?.kind ?? 'empty'];
  return (
    <>
      <div className="address">
        <span className="label">Địa chỉ công bố trên Devnet</span>
        <code>{address}</code>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setResult(compareAddress(value, address));
        }}
      >
        <label htmlFor="escrow-address">Đối chiếu địa chỉ</label>
        <div className="row">
          <input
            id="escrow-address"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Dán địa chỉ công khai…"
            maxLength={100}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setResult(null);
            }}
            aria-invalid={result?.kind === 'empty' || result?.kind === 'invalid'}
            aria-describedby="escrow-message"
          />
          <button type="submit" className="primary">
            Đối chiếu
          </button>
        </div>
      </form>
      <div id="escrow-message" role="status" ref={message}>
        {result ? (
          <div className={'result ' + tone}>
            <RiseIcon name={icon} />
            <span>
              <b>{title}</b>
              {result.kind === 'different' && `Khác từ ký tự thứ ${result.position}. `}
              {body}
            </span>
          </div>
        ) : (
          <div className="notice">
            <RiseIcon name="shield" />
            <span>Chỉ nhập địa chỉ công khai. Phép so sánh diễn ra trên thiết bị của bạn.</span>
          </div>
        )}
      </div>
    </>
  );
}

function Directory({ config }: { config: ChainConfig }) {
  const [selected, select] = useState<(typeof entries)[number]>(entries[0]);
  const [key, title, icon, tone, description] = selected;
  const address = config[key];
  const valid = isAddress(address);
  const count = entries.filter(([field]) => isAddress(config[field])).length;
  return (
    <div className="layout">
      <section className="sheet blue">
        <header>
          <h3>Danh sách địa chỉ</h3>
          <small>
            {count}/5<span className="counttext"> có dữ liệu</span>
          </small>
        </header>
        <div className="list" role="group" aria-label="Chọn địa chỉ">
          {entries.map((entry) => {
            const [field, name, symbol, color] = entry;
            const short = publicSigner(config[field]);
            return (
              <button
                key={field}
                type="button"
                className={'item ' + (short ? color : 'gold')}
                aria-pressed={field === key}
                onClick={() => select(entry)}
              >
                <Tile name={short ? symbol : 'unknown'} />
                <span>
                  <b className={field === 'coSignerAddress' ? 'u10-role' : undefined}>{name}</b>
                  {short ? <code>{short}</code> : <small>Chưa có dữ liệu</small>}
                </span>
                <span className="arr" aria-hidden="true">
                  ›
                </span>
              </button>
            );
          })}
        </div>
      </section>
      <section className={'sheet ' + (valid ? tone : 'gold')} aria-labelledby="escrow-detail">
        <header>
          <div className="row">
            <Tile name={valid ? icon : 'unknown'} />
            <div>
              <span className="label">
                {key === 'programAddress' || key === 'mintAddress' ? 'Trên blockchain' : 'Vai trò độc lập'}
              </span>
              <h3 id="escrow-detail" aria-live="polite">
                {title}
              </h3>
            </div>
          </div>
        </header>
        <div className="inside">
          {description ? <p>{description}</p> : <CoSignerRole />}
          {valid ? (
            <AddressCheck key={key + address} address={address} />
          ) : (
            <div role="status" className="notice">
              <RiseIcon name="unknown" />
              <div>
                <b>Chưa có địa chỉ hợp lệ</b>Chưa thể đối chiếu {title} hoặc xác minh quyền thao tác
                khi thiếu địa chỉ được công bố.
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
export function EscrowStatus({
  config,
  status,
  retry,
  fetching,
}: {
  config?: ChainConfig;
  status: 'pending' | 'error' | 'success';
  retry: () => void;
  fetching: boolean;
}) {
  const mode = escrowMode(status, config);
  const missing = entries.filter(([key]) => !isAddress(config?.[key])).map(([, name]) => name);
  const [color, icon, title, desc] = states[mode];
  return (
    <section className="u15" aria-labelledby="escrow-title">
      <div className="hero">
        <div>
          <div className="label">Minh bạch &nbsp; / &nbsp; 01 · Chương trình</div>
          <h2 id="escrow-title">Trạng thái ký quỹ</h2>
          <p>
            Kiểm tra trạng thái chương trình, đối chiếu địa chỉ và xem ai có quyền can thiệp vào quá
            trình giải ngân.
          </p>
        </div>
        <SafeArt />
      </div>
      {config && (mode === 'active' || mode === 'paused' || mode === 'unknown') ? (
        <>
          <div className={'banner ' + color} role="status">
            <Tile name={icon} />
            <div className="summary">
              <h3>{title}</h3>
              <p>{desc}</p>
              {missing.length > 0 && (
                <p>
                  <strong>Thiếu địa chỉ hợp lệ</strong> · {missing.join(', ')}
                </p>
              )}
            </div>
            <div className="network">
              <span className="label">Mạng thử nghiệm</span>
              <b>Solana Devnet</b>
              <small>Explorer: cluster=devnet</small>
            </div>
          </div>
          <Directory config={config} />
        </>
      ) : (
        <div className={'sheet unavailable ' + color} role="status">
          <Tile name={icon} />
          <h3>{title}</h3>
          <p>{desc}</p>
          {mode !== 'loading' && mode !== 'offchain' && (
            <button type="button" disabled={fetching} className="primary row" onClick={retry}>
              <RiseIcon name="refresh" />
              {fetching ? 'Đang kiểm tra…' : 'Thử lại'}
            </button>
          )}
        </div>
      )}
      <div className="foot">
        <RiseIcon name="shield" size={19} />
        Mục này chỉ đọc. Guardian, Co-signer và người thụ hưởng ký tại <Link to="/independent-signing">trang ký độc lập</Link>.
      </div>
    </section>
  );
}
