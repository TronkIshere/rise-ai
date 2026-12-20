import test from 'node:test';
import assert from 'node:assert/strict';
import { milestoneArtwork, fileError, imageChange } from '../src/lib/milestone-artwork.ts';
test('no image ID means no artwork, even for an existing milestone', () => {
  for (const value of [undefined, null, '', '../a', 'a/b', 'a\\b'])
    assert.equal(milestoneArtwork('a', value), undefined);
  assert.equal(milestoneArtwork(undefined, 'b'), undefined);
});
test('image identity follows both IDs across reordering and replacement', () => {
  assert.notEqual(milestoneArtwork('a', 'x'), milestoneArtwork('b', 'x'));
  assert.notEqual(milestoneArtwork('a', 'x'), milestoneArtwork('a', 'y'));
});
test('omission retains photo and removal requires an existing image', () => {
  assert.equal(imageChange('x', 'keep'), undefined);
  assert.equal(imageChange(null, 'remove'), undefined);
  assert.deepEqual(imageChange('x', 'remove'), { action: 'REMOVE', expectedImageId: 'x' });
});
test('new image and replacement use the original version', () => {
  for (const expectedImageId of [null, 'x'])
    assert.deepEqual(imageChange(expectedImageId, 'new'), {
      action: 'SET',
      uploadId: 'new',
      expectedImageId,
    });
});
test('image picker accepts at most 5 MiB of supported images', () => {
  for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
    assert.equal(fileError({ type, size: 5242880 }), undefined);
    for (const size of [0, 5242881]) assert.ok(fileError({ type, size }));
  }
  assert.ok(fileError({ type: 'image/svg+xml', size: 1234 }));
});
