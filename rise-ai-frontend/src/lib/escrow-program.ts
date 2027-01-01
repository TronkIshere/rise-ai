import {
  AccountRole, address, fixDecoderSize, getAddressDecoder, getAddressEncoder, getBooleanDecoder, getBytesDecoder, getI64Decoder,
  getProgramDerivedAddress, getStructDecoder, getU64Decoder, getU64Encoder, getU8Decoder,
  type AccountMeta, type Address, type Decoder, type Instruction, type ReadonlyUint8Array,
} from '@solana/kit';

/** The parts of the campaign_escrow program that the guardian, the co-signer and the beneficiary use. Checked against the IDL by a test. */
const SYSTEM_PROGRAM = address('11111111111111111111111111111111');

const INSTRUCTIONS = {
  co_sign_release: [54, 25, 145, 146, 58, 128, 255, 56],
  confirm_receipt: [203, 36, 80, 115, 249, 12, 141, 170],
  place_guardian_hold: [59, 221, 84, 135, 205, 122, 45, 203],
  lift_guardian_hold: [254, 244, 105, 64, 50, 23, 33, 111],
  close_donor_dispute: [122, 141, 223, 115, 27, 221, 151, 143],
  attest_reserves: [68, 20, 40, 240, 165, 2, 146, 10],
} as const;

/** The program's custom errors in order; the first one is 6000. */
export const ESCROW_ERRORS = [
  'NotAuthorized', 'RoleConflict', 'BadTerms', 'BadAmount', 'ZeroHash', 'BadMint', 'Paused', 'InvalidEscrowStatus', 'UnknownMilestone',
  'WrongCampaign', 'InvalidRecordStatus', 'AlreadyRecorded', 'InsufficientAvailable', 'ExceedsPlanned', 'ExceedsRefundable',
  'OutstandingReservations', 'MissingAcceptedEvidence', 'MilestoneDisputed', 'MilestoneHeld', 'SameActor', 'NotCoSigned', 'ReleaseNotDue',
  'NotExpired', 'NotBeneficiary', 'BadDisputeProof', 'StalePreviousRoot', 'RecordCountDecreased', 'InvariantViolated',
] as const;

export const uuidBytes = (id: string) => Uint8Array.from(id.replaceAll('-', '').match(/../g) ?? [], pair => parseInt(pair, 16));
export const uuidText = (bytes: ReadonlyUint8Array) =>
  Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');

/** rVND has 2 decimals. */
export const baseUnitsToVnd = (amount: bigint) => Number(amount) / 100;

const seed = (text: string) => new TextEncoder().encode(text);

async function pda(program: Address, ...seeds: ReadonlyUint8Array[]) {
  return (await getProgramDerivedAddress({ programAddress: program, seeds }))[0];
}
export const configAddress = (program: Address) => pda(program, seed('config'));
export const campaignAddress = (program: Address, campaignId: string) => pda(program, seed('campaign'), uuidBytes(campaignId));

// ---- accounts

const key = getAddressDecoder();
const id = fixDecoderSize(getBytesDecoder(), 16);
const hash = fixDecoderSize(getBytesDecoder(), 32);
const discriminator = fixDecoderSize(getBytesDecoder(), 8);
const u64 = getU64Decoder();
const i64 = getI64Decoder();
const flag = getBooleanDecoder();

/** Reads only the leading fields the signing page shows; later fields are ignored. */
export const configDecoder = getStructDecoder([
  ['discriminator', discriminator], ['admin', key], ['operator', key], ['approver', key], ['guardian', key], ['coSigner', key],
  ['mint', key], ['minReleaseDelay', i64], ['totalHeld', u64], ['paused', flag], ['reservesPeriod', u64],
]);
export const campaignDecoder = getStructDecoder([['discriminator', discriminator], ['id', id], ['status', getU8Decoder()], ['beneficiary', key]]);
const reservationDecoder = getStructDecoder([
  ['discriminator', discriminator], ['campaign', key], ['requestId', id], ['milestoneId', id], ['status', getU8Decoder()], ['amount', u64],
  ['reservedBy', key], ['coSigner', key], ['coSignedAt', i64], ['releaseAt', i64], ['bankReferenceHash', hash], ['payoutRecordedAt', i64],
  ['receiptConfirmedAt', i64],
]);
const guardianHoldDecoder = getStructDecoder([
  ['discriminator', discriminator], ['campaign', key], ['holdId', id], ['milestoneId', id], ['open', flag], ['placedAt', i64],
  ['expiresAt', i64], ['reasonHash', hash],
]);
const donorDisputeDecoder = getStructDecoder([
  ['discriminator', discriminator], ['campaign', key], ['donationId', id], ['milestoneId', id], ['open', flag], ['openedAt', i64],
  ['expiresAt', i64],
]);

const recordType = <T>(type: readonly number[], decoder: Decoder<T>) => ({ discriminator: Uint8Array.from(type), decoder });
/** Record accounts start with their discriminator followed by the campaign's address, so a node can filter on both. */
export const RECORDS = {
  reservation: recordType([188, 235, 0, 111, 208, 253, 247, 212], reservationDecoder),
  guardianHold: recordType([94, 190, 27, 133, 252, 40, 84, 80], guardianHoldDecoder),
  donorDispute: recordType([240, 60, 192, 102, 116, 204, 120, 218], donorDisputeDecoder),
};
export const ReservationStatus = { Reserved: 0, Queued: 1, Released: 2, Cancelled: 3 } as const;

// ---- instructions

const read = (account: Address): AccountMeta => ({ address: account, role: AccountRole.READONLY });
const write = (account: Address): AccountMeta => ({ address: account, role: AccountRole.WRITABLE });
const signer = (account: Address): AccountMeta => ({ address: account, role: AccountRole.READONLY_SIGNER });

function instruction(program: Address, name: keyof typeof INSTRUCTIONS, accounts: AccountMeta[], ...args: ReadonlyUint8Array[]): Instruction {
  return { programAddress: program, accounts, data: Uint8Array.from([INSTRUCTIONS[name], ...args].flatMap(part => [...part])) };
}

export async function coSignRelease(program: Address, wallet: Address, campaign: Address, reservation: Address) {
  return instruction(program, 'co_sign_release', [signer(wallet), read(await configAddress(program)), read(campaign), write(reservation)]);
}

export async function confirmReceipt(program: Address, wallet: Address, campaign: Address, reservation: Address) {
  return instruction(program, 'confirm_receipt', [signer(wallet), read(campaign), write(reservation)]);
}

export async function placeGuardianHold(program: Address, wallet: Address, campaign: Address, milestoneId: string, holdId: string, reasonHash: Uint8Array) {
  const hold = await pda(program, seed('guardian-hold'), getAddressEncoder().encode(campaign), uuidBytes(holdId));
  const payer = { address: wallet, role: AccountRole.WRITABLE_SIGNER };
  return instruction(program, 'place_guardian_hold',
    [payer, read(await configAddress(program)), write(campaign), write(hold), read(SYSTEM_PROGRAM)],
    uuidBytes(milestoneId), uuidBytes(holdId), reasonHash);
}

export async function liftGuardianHold(program: Address, wallet: Address, campaign: Address, hold: Address) {
  return instruction(program, 'lift_guardian_hold', [signer(wallet), read(await configAddress(program)), write(campaign), write(hold)]);
}

export async function closeDonorDispute(program: Address, wallet: Address, campaign: Address, dispute: Address) {
  return instruction(program, 'close_donor_dispute', [signer(wallet), read(await configAddress(program)), write(campaign), write(dispute)]);
}

export async function attestReserves(program: Address, wallet: Address, period: bigint, bankBalanceVnd: bigint, statementHash: Uint8Array) {
  const number = getU64Encoder();
  return instruction(program, 'attest_reserves', [signer(wallet), write(await configAddress(program))],
    number.encode(period), number.encode(bankBalanceVnd * 100n), statementHash);
}
