import { test } from 'node:test';
import assert from 'node:assert/strict';
import { milestoneArtwork } from '../src/lib/milestone-artwork.ts';

const files = {
  '../assets/milestones/c1/a.webp': '/survey.webp',
  '../assets/milestones/c1/b.png': '/books.png',
  '../assets/milestones/c2/a.jpeg': '/meal.jpeg',
};

test('Artwork follows stable IDs when the journey is reordered', () => {
  assert.deepEqual(
    ['b', 'a'].map((id) => milestoneArtwork(files, 'c1', id)),
    ['/books.png', '/survey.webp'],
  );
});
test('A repeated milestone ID stays scoped to its campaign', () => {
  assert.equal(milestoneArtwork(files, 'c2', 'a'), '/meal.jpeg');
  assert.equal(milestoneArtwork(files, 'c2', 'b'), undefined);
});
test('Missing artwork stays empty, including partial journeys', () => {
  assert.equal(milestoneArtwork({}, 'c1', 'a'), undefined);
  assert.equal(milestoneArtwork(files, 'c1', 'c'), undefined);
});
test('An incomplete or malformed identity cannot select an illustration', () => {
  for (const id of [undefined, '', '../a', 'c1/a', 'c1\\a']) {
    assert.equal(milestoneArtwork(files, 'c1', id), undefined);
    assert.equal(milestoneArtwork(files, id, 'a'), undefined);
  }
});
