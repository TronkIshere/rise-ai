import test, { before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let server, media, MediaSave, AlbumView;
const original = globalThis.fetch;
before(async () => {
  server = await createServer({
    configFile: false,
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true },
    resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
  });
  media = await server.ssrLoadModule('/src/lib/campaign-media.ts');
  ({ MediaSave } = await server.ssrLoadModule('/src/api/media-save.ts'));
  ({ AlbumView } = await server.ssrLoadModule('/src/pages/AlbumView.tsx'));
});
afterEach(() => {
  globalThis.fetch = original;
});
after(() => server.close());
const photo = (i) => ({ file: new File(['test'], i + '.jpg', { type: 'image/jpeg' }) });
const ok = (data) => Response.json({ data });
const initial = {
  id: 'c',
  version: 2,
  media: { cover: { id: 'a' }, gallery: [{ id: 'b' }, { id: 'c' }] },
};
test('swap and reorder keep the original available for undo', () => {
  const a = media.albumOf(initial);
  const moved = media.reorder(media.promote(a, 1), 0, 1);
  assert.deepEqual(
    media.slots(moved).map((p) => p.id),
    ['c', 'a', 'b'],
  );
  assert.deepEqual(
    media.slots(a).map((p) => p.id),
    ['a', 'b', 'c'],
  );
  assert.equal(media.changed(a, media.promote(media.promote(a, 1), 1)), false);
  assert.deepEqual(media.promote({ gallery: a.gallery }, 0).gallery, [{ id: 'c' }]);
});
test('detail shows six items and offers all ten', () => {
  const album = { gallery: Array.from({ length: 10 }, (_, i) => ({ id: String(i) })) };
  const html = renderToStaticMarkup(createElement(AlbumView, { album }));
  assert.equal(html.match(/class="cm-thumb"/g).length, 6);
  assert.match(html, /Xem tất cả 10 ảnh/);
});
test('unchanged media omitted, explicitly cleared album carries version', async () => {
  const writes = [];
  globalThis.fetch = async (_, init) => {
    writes.push(JSON.parse(init.body));
    return ok(initial);
  };
  const edit = new MediaSave(initial);
  await edit.save({}, edit.original, () => {});
  await edit.save({}, { cover: null, gallery: [] }, () => {});
  assert.deepEqual(writes, [{}, { mediaChange: { expectedVersion: 2, cover: null, gallery: [] } }]);
});
test('partial failure reuses uploads and lost create response replays same key', async () => {
  const keys = [],
    creates = [];
  globalThis.fetch = async (path, init) => {
    if (path.includes('uploads')) {
      assert.deepEqual([...init.body.keys()], ['file']);
      keys.push(init.headers.get('Idempotency-Key'));
      if (keys.length === 2) return Response.json({ message: 'busy' }, { status: 503 });
      return ok({ uploadId: keys.length.toString() });
    }
    creates.push([init.headers.get('Idempotency-Key'), init.body]);
    if (creates.length === 1) throw Error('offline');
    return ok({ id: 'c' });
  };
  const session = new MediaSave(),
    album = { cover: photo(0), gallery: [photo(1)] };
  const save = () => session.save({}, album, () => {});
  await assert.rejects(save(), /busy/);
  await assert.rejects(save());
  await save();
  assert.equal(keys.length, 3);
  assert.equal(keys[1], keys[2]);
  assert.notEqual(keys[0], keys[1]);
  assert.deepEqual(creates[0], creates[1]);
  assert.deepEqual(JSON.parse(creates[0][1]), {
    mediaChange: { cover: { uploadId: '1' }, gallery: [{ uploadId: '3' }] },
  });
});
test('cancel during rate limit releases staged files, never posts campaign', async () => {
  const session = new MediaSave(initial),
    calls = [];
  globalThis.fetch = async (path, init) => {
    calls.push([path, init.method]);
    if (init.method === 'DELETE') return new Response(null, { status: 204 });
    if (calls.length === 1) return ok({ uploadId: 'temp' });
    return Response.json(
      { code: 'RATE_LIMITED' },
      { status: 429, headers: { 'Retry-After': '10' } },
    );
  };
  await assert.rejects(
    session.save({}, { gallery: [photo(1), photo(2)] }, (msg) => {
      if (msg.includes('Đợi')) queueMicrotask(() => session.cancel());
    }),
    /hủy/,
  );
  assert.deepEqual(
    calls.map((c) => c[1]),
    ['POST', 'POST', 'DELETE'],
  );
  assert.match(calls[0][0], /uploads\?campaignId=c$/);
  assert.match(calls[2][0], /uploads\/temp$/);
});
test('expired upload forces a fresh ticket on retry', async () => {
  const keys = [];
  globalThis.fetch = async (path, init) => {
    if (path.includes('uploads')) {
      if (init.method === 'DELETE') return new Response(null, { status: 204 });
      keys.push(init.headers.get('Idempotency-Key'));
      return ok({ uploadId: 't' + keys.length });
    }
    return keys.length === 1 ? Response.json({}, { status: 410 }) : ok({ id: 'c' });
  };
  const session = new MediaSave(),
    album = { gallery: [photo(1)] };
  await assert.rejects(
    session.save({}, album, () => {}),
    /hết hạn/,
  );
  await session.save({}, album, () => {});
  assert.notEqual(keys[0], keys[1]);
});
