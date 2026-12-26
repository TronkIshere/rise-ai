import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const spec = JSON.parse(
  readFileSync(new URL('../../rise-ai-backend/docs/api/openapi-v1.json', import.meta.url))
);

test('MEDIA-01: OpenAPI contains dedicated and alias cover upload endpoints and public media serve', () => {
  // Dedicated upload endpoint
  assert.ok(spec.paths['/api/v1/media/campaign-cover']?.post, 'POST /api/v1/media/campaign-cover must exist');
  const uploadPost = spec.paths['/api/v1/media/campaign-cover'].post;
  const formDataSchema = uploadPost.requestBody?.content?.['multipart/form-data']?.schema;
  assert.ok(formDataSchema, 'upload requestBody must require multipart/form-data');
  assert.ok(formDataSchema.properties?.file, 'upload form must contain file');

  // Alias endpoint
  assert.ok(spec.paths['/api/v1/campaigns/{id}/cover-image']?.post, 'POST /api/v1/campaigns/{id}/cover-image must exist');

  // Public image serve endpoint
  assert.ok(spec.paths['/api/v1/media/covers/{filename}']?.get, 'GET /api/v1/media/covers/{filename} must exist');

  // Schema definitions
  assert.ok(spec.components.schemas.MediaUploadResult, 'MediaUploadResult schema must exist');
  assert.ok(spec.components.schemas.MediaUploadResult.properties.url, 'url property must exist');
  assert.ok(spec.components.schemas.MediaUploadResult.properties.filename, 'filename property must exist');
  assert.ok(spec.components.schemas.MediaUploadResult.properties.size, 'size property must exist');
  assert.ok(spec.components.schemas.MediaUploadResult.properties.mimeType, 'mimeType property must exist');
});

test('MEDIA-01: CampaignRequest coverImageUrl accepts both HTTP(S) and local media paths', () => {
  const pattern = spec.components.schemas.CampaignRequest?.properties?.coverImageUrl?.pattern;
  assert.ok(pattern, 'coverImageUrl must have pattern regex');
  const regex = new RegExp(pattern);
  assert.ok(regex.test('https://example.com/image.jpg'), 'Must accept https url');
  assert.ok(regex.test('http://example.com/image.png'), 'Must accept http url');
  assert.ok(regex.test('/api/v1/media/covers/abc-123.jpg'), 'Must accept relative /api/v1/media/ path');
  assert.ok(regex.test(''), 'Must accept empty string');
  assert.equal(regex.test('javascript:alert(1)'), false, 'Must reject malicious javascript scheme');
  assert.equal(regex.test('file:///etc/passwd'), false, 'Must reject file protocol');
});

test('MEDIA-01: Frontend source code incorporates cover upload and validation logic', () => {
  const clientSrc = readFileSync(new URL('../src/api/client.ts', import.meta.url), 'utf-8');
  assert.ok(clientSrc.includes('/api/v1/media/campaign-cover'), 'client.ts must declare media campaign-cover route');

  const contractsSrc = readFileSync(new URL('../src/api/contracts.ts', import.meta.url), 'utf-8');
  assert.ok(contractsSrc.includes('MediaUploadResponse'), 'contracts.ts must export MediaUploadResponse');

  const creatorSrc = readFileSync(new URL('../src/api/creator.ts', import.meta.url), 'utf-8');
  assert.ok(creatorSrc.includes('uploadCoverImage'), 'creator.ts must export uploadCoverImage');

  const mediaComponentSrc = readFileSync(new URL('../src/components/ui/CampaignMedia.tsx', import.meta.url), 'utf-8');
  assert.ok(
    mediaComponentSrc.includes("cleanSrc.startsWith('/')") || mediaComponentSrc.includes('/api/v1/media/'),
    'CampaignMedia must support root-relative paths'
  );

  const editorPageSrc = readFileSync(new URL('../src/pages/CreatorCampaignEditorPage.tsx', import.meta.url), 'utf-8');
  assert.ok(editorPageSrc.includes('uploadCoverImage'), 'CreatorCampaignEditorPage must use uploadCoverImage');
  assert.ok(editorPageSrc.includes('5 * 1024 * 1024'), 'CreatorCampaignEditorPage must enforce 5MB limit');
  assert.ok(editorPageSrc.includes('image/jpeg') && editorPageSrc.includes('image/png'), 'CreatorCampaignEditorPage must enforce JPEG/PNG');
});
