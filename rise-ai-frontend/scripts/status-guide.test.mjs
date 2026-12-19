import test from 'node:test';
import assert from 'node:assert/strict';
import { topics } from '../src/lib/status-guide.ts';

test('U14 covers the three read-only sections, starting with the history match example', () => {
  assert.deepEqual(
    topics.map((t) => t.section),
    ['02', '03', '05'],
  );
  assert.equal(topics[1].examples[0].label, 'Khớp');
  for (const topic of topics) {
    assert.equal(topic.examples.length, 5);
    assert.equal(new Set(topic.examples.map((e) => e.label)).size, 5);
    for (const e of topic.examples) {
      for (const key of ['headline', 'sample', 'meaning', 'next', 'question', 'explanation']) {
        assert.ok(e[key].trim(), topic.title + ' / ' + e.label + ' / ' + key);
      }
      assert.equal(typeof e.answer, 'boolean');
    }
  }
});

test('U14 only affirms a possible gap, a need for review and a possible sync delay', () => {
  assert.deepEqual(
    topics.map((t) => t.examples.filter((e) => e.answer).map((e) => e.label)),
    [['Có chênh lệch'], ['Không khớp'], ['Chưa ghi nhận']],
  );
});

test('U14 matched prefix excludes newer rows and a recorded transaction does not prove receipt', () => {
  const match = topics[1].examples[0];
  assert.match(match.meaning, /46 bản ghi.*ngoài/);
  assert.match(match.explanation, /1.240 bản ghi đầu tiên/);
  assert.match(topics[2].examples[0].explanation, /hai bước riêng/);
  assert.match(topics[2].examples[3].meaning, /không chuyển tiền/);
});
