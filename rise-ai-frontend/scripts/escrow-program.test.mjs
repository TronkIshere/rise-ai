import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AccountRole, address, getBase16Encoder } from '@solana/kit';
import {
  attestReserves, closeDonorDispute, confirmReceipt, coSignRelease, ESCROW_ERRORS, liftGuardianHold, placeGuardianHold, RECORDS, uuidText,
} from '../src/lib/escrow-program.ts';
import { explorerLink, safeExplorer } from '../src/lib/solana-explorer.ts';

const idl = JSON.parse(readFileSync(new URL('../../rise-ai-solana/idl/campaign_escrow.json', import.meta.url), 'utf8'));
const program = address(idl.address);
const [wallet, campaign, record] = ['SysvarC1ock11111111111111111111111111111111', 'SysvarRent111111111111111111111111111111111',
  'SysvarRecentB1ockHashes11111111111111111111'].map(value => address(value));
const id = '103b2ec4-2940-49cb-9464-5016683a8b53';
const hash = new Uint8Array(32).fill(7);

const argumentSize = { u64: 8 };
for (const [name, build] of Object.entries({
  co_sign_release: coSignRelease(program, wallet, campaign, record),
  confirm_receipt: confirmReceipt(program, wallet, campaign, record),
  place_guardian_hold: placeGuardianHold(program, wallet, campaign, id, id, hash),
  lift_guardian_hold: liftGuardianHold(program, wallet, campaign, record),
  close_donor_dispute: closeDonorDispute(program, wallet, campaign, record),
  attest_reserves: attestReserves(program, wallet, 2n, 1_500n, hash),
})) {
  test(name + ' matches the program interface', async () => {
    const expected = idl.instructions.find(item => item.name === name);
    const { accounts, data } = await build;
    assert.deepEqual([...data.slice(0, 8)], expected.discriminator);
    assert.equal(data.length, 8 + expected.args.reduce((size, { type }) => size + (argumentSize[type] ?? type.array[1]), 0));
    assert.deepEqual(accounts.map(({ role }) => role), expected.accounts.map(({ signer, writable }) =>
      (signer ? AccountRole.READONLY_SIGNER : AccountRole.READONLY) | (writable ? AccountRole.WRITABLE : 0)));
  });
}

test('errors and record types match the program interface', () => {
  assert.deepEqual(idl.errors.map(({ code, name }) => [code, name]), ESCROW_ERRORS.map((name, i) => [6000 + i, name]));
  for (const [name, { discriminator }] of Object.entries(RECORDS)) {
    const expected = idl.accounts.find(item => item.name.toLowerCase() === name.toLowerCase());
    assert.deepEqual([...discriminator], expected.discriminator);
  }
});

test('reads a guardian hold', () => {
  const hex = '5ebe1b85fc285450' + '00'.repeat(32) + id.replaceAll('-', '') + '02'.repeat(16) + '01' + '0100000000000000' + 'ff00000000000000' + '07'.repeat(32);
  const hold = RECORDS.guardianHold.decoder.decode(getBase16Encoder().encode(hex));
  assert.equal(uuidText(hold.holdId), id);
  assert.deepEqual([hold.open, hold.placedAt, hold.expiresAt], [true, 1n, 255n]);
});

test('links only to the official explorer', () => {
  assert.equal(explorerLink('https://explorer.solana.com/tx/{id}?cluster=devnet', 'abc'), 'https://explorer.solana.com/tx/abc?cluster=devnet');
  for (const url of ['https://explorer.solana.com.evil.test/tx/a', 'http://explorer.solana.com/tx/a', 'javascript:alert(1)', '', null]) assert.equal(safeExplorer(url), null);
  assert.equal(explorerLink('https://explorer.solana.com/tx/{id}', null), null);
});
