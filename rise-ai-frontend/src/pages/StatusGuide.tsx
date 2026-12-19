import { useEffect, useRef, useState } from 'react';
import { RiseIcon, type RiseIconName } from '@/components/ui/RiseIcon';
import { topics } from '@/lib/status-guide';
import './StatusGuide.css';

function Tile({ name }: { name: RiseIconName }) {
  return (
    <span className="tile">
      <RiseIcon name={name} size={28} />
    </span>
  );
}
function GuideBook() {
  return (
    <svg
      className="art"
      aria-hidden="true"
      viewBox="0 0 230 172"
      stroke="var(--u14-082e25)"
      strokeWidth="3.5"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g transform="rotate(-8 115 86)">
        <rect x="29" y="51" width="170" height="102" rx="10" fill="var(--u14-008763)" />
        <rect x="29" y="44" width="170" height="102" rx="10" fill="var(--u14-56e5af)" />
        <path
          d="M40 35Q80 23 114 46Q151 25 188 35V129Q143 119 114 139Q73 118 40 129Z"
          fill="var(--u14-fff9de)"
        />
        <path
          d="M114 46V139M56 56Q78 51 97 63M56 72Q78 67 97 79M56 88Q75 84 89 91M132 105L171 99"
          fill="none"
        />
        <path d="M60 110L79 112V148L69 140L60 148Z" fill="var(--u14-ff8966)" />
        <circle cx="153" cy="69" r="22" fill="var(--u11-ffb449)" />
        <path d="M142 69L150 77L165 60" fill="none" strokeWidth="6" />
      </g>
      <path d="M32 10Q34 27 51 29Q35 31 32 48Q29 32 13 29Q30 26 32 10Z" fill="var(--u14-ffbe48)" />
      <path
        d="M207 85L210 96L220 100L210 103L207 115L203 103L193 100L203 96Z"
        fill="var(--u10-8ddaf6)"
      />
    </svg>
  );
}
export function StatusGuide() {
  const [topic, setTopic] = useState<(typeof topics)[number]>(topics[1]);
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [answer, setAnswer] = useState<boolean | null>(null);
  const index = choices[topic.section] ?? 0;
  const item = topic.examples[index] ?? topic.examples[0];
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (answer !== null) feedback.current?.scrollIntoView({ block: 'nearest' });
  }, [answer]);
  const correct = answer === item.answer;
  return (
    <section className="u14" aria-labelledby="guide-title">
      <div className="hero">
        <div>
          <div className="label">Minh bạch &nbsp; / &nbsp; 04 · Hướng dẫn</div>
          <h2 id="guide-title">Hiểu đúng các trạng thái</h2>
          <p>
            Chọn một trạng thái để xem ví dụ, biết dữ liệu xác nhận được điều gì và cần kiểm tra gì
            thêm.
          </p>
        </div>
        <GuideBook />
      </div>
      <div className="topics" role="group" aria-label="Chủ đề">
        {topics.map((t) => (
          <button
            key={t.section}
            type="button"
            className={'row ' + t.tone}
            aria-pressed={topic === t}
            onClick={() => {
              setTopic(t);
              setAnswer(null);
            }}
          >
            <Tile name={t.icon} />
            <span>
              <span className="label">Mục {t.section}</span>
              {t.title}
            </span>
          </button>
        ))}
      </div>
      <div className="grid">
        <aside aria-label="Chọn trạng thái">
          <h3>Chọn trạng thái</h3>
          {topic.examples.map((e, i) => (
            <button
              type="button"
              key={e.label}
              className={'row ' + e.tone}
              aria-pressed={index === i}
              onClick={() => {
                setChoices({ ...choices, [topic.section]: i });
                setAnswer(null);
              }}
            >
              <RiseIcon name={e.icon} size={28} />
              {e.label}
              {index === i && (
                <span className="arr" aria-hidden="true">
                  ›
                </span>
              )}
            </button>
          ))}
        </aside>
        <article className={item.tone}>
          <header>
            <div className="row">
              <Tile name={item.icon} />
              <div aria-live="polite" aria-atomic="true">
                <span className="label">{topic.title}</span>
                <h3>{item.label}</h3>
              </div>
            </div>
          </header>
          <div className="inside">
            <div className="example">
              <span className="label">Ví dụ minh họa · Dữ liệu mô phỏng</span>
              <b>{item.headline}</b>
              <p>{item.sample}</p>
            </div>
            <div className="note row">
              <RiseIcon name="shield" size={25} />
              <div>
                <h4>Điều này có nghĩa gì?</h4>
                <p>{item.meaning}</p>
              </div>
            </div>
            <div className="note row">
              <RiseIcon name="request" size={25} />
              <div>
                <h4>Kiểm tra tiếp</h4>
                <p>{item.next}</p>
              </div>
            </div>
            <div className="quiz">
              <div className="row">
                <div>
                  <span className="label">Thử trả lời</span>
                  <b id="guide-question">{item.question}</b>
                </div>
                <div className="row" role="group" aria-labelledby="guide-question">
                  {[true, false].map((value) => (
                    <button
                      type="button"
                      key={String(value)}
                      aria-pressed={answer === value}
                      onClick={() => setAnswer(value)}
                    >
                      {value ? 'Đúng' : 'Sai'}
                    </button>
                  ))}
                </div>
              </div>
              <div role="status" ref={feedback}>
                {answer !== null && (
                  <div className={correct ? 'feedback' : 'feedback incorrect'}>
                    <b>{correct ? 'Chính xác!' : 'Chưa đúng.'}</b> {item.explanation}
                  </div>
                )}
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
