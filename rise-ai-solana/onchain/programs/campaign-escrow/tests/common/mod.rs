//! A LiteSVM cluster with the initialized program, and one helper per instruction the scenarios use.
#![allow(dead_code)]

use anchor_lang::prelude::*;
use anchor_lang::solana_program::bpf_loader_upgradeable;
use anchor_lang::solana_program::instruction::Instruction;
use anchor_lang::solana_program::program_pack::Pack;
use anchor_lang::solana_program::system_instruction;
use anchor_lang::{system_program, AccountDeserialize, InstructionData, ToAccountMetas};
use anchor_spl::associated_token::{self, get_associated_token_address_with_program_id};
use anchor_spl::token_2022::spl_token_2022;
use anchor_spl::token_interface::{Mint, TokenAccount};
use campaign_escrow::constants::*;
use campaign_escrow::error::EscrowError;
use campaign_escrow::state::*;
use campaign_escrow::{accounts, instruction, InitializeArgs, MilestonePlan};
use litesvm::LiteSVM;
use solana_clock::Clock as ClusterClock;
use solana_keypair::Keypair;
use solana_message::{Message, VersionedMessage};
use solana_signer::Signer;
use solana_transaction::versioned::VersionedTransaction;

pub const PROGRAM: Pubkey = campaign_escrow::ID;
pub const TOKEN_2022: Pubkey = spl_token_2022::ID;
pub const DELAY: i64 = 3_600;
pub const CAMPAIGN: RecordId = [1; 16];
pub const MILESTONE: RecordId = [2; 16];
pub const OTHER_MILESTONE: RecordId = [3; 16];
pub const DONATION: RecordId = [4; 16];

/// The program's error name, or the raw runtime error when the program did not raise it.
pub type Outcome = std::result::Result<(), String>;

pub fn refused(error: EscrowError) -> Outcome {
    Err(error.name())
}

pub fn pda(seeds: &[&[u8]]) -> Pubkey {
    Pubkey::find_program_address(seeds, &PROGRAM).0
}

pub fn record(prefix: &[u8], id: &RecordId) -> Pubkey {
    pda(&[prefix, campaign().as_ref(), id])
}

pub fn config() -> Pubkey {
    pda(&[CONFIG_SEED])
}

pub fn vault() -> Pubkey {
    pda(&[VAULT_SEED])
}

pub fn campaign() -> Pubkey {
    pda(&[CAMPAIGN_SEED, &CAMPAIGN])
}

pub fn donor_dispute(milestone: &RecordId) -> Pubkey {
    pda(&[DONOR_DISPUTE_SEED, campaign().as_ref(), &DONATION, milestone])
}

pub struct Cluster {
    pub svm: LiteSVM,
    pub admin: Keypair,
    pub operator: Keypair,
    pub approver: Keypair,
    pub guardian: Keypair,
    pub co_signer: Keypair,
    pub beneficiary: Keypair,
    pub stranger: Keypair,
    pub mint: Keypair,
}

impl Cluster {
    /// Deployed, with a mint, but not initialized.
    pub fn deployed() -> Self {
        let mut svm = LiteSVM::new();
        let wallets: [Keypair; 7] = std::array::from_fn(|_| Keypair::new());
        for wallet in &wallets {
            svm.airdrop(&wallet.pubkey(), 100_000_000_000).unwrap();
        }
        let [admin, operator, approver, guardian, co_signer, beneficiary, stranger] = wallets;
        svm.add_program(PROGRAM, include_bytes!(concat!(env!("CARGO_TARGET_TMPDIR"), "/../deploy/campaign_escrow.so"))).unwrap();
        let mut cluster = Self { svm, admin, operator, approver, guardian, co_signer, beneficiary, stranger, mint: Keypair::new() };
        // LiteSVM starts at the Unix epoch, and the program reads a zero timestamp as "not yet".
        cluster.advance(1_800_000_000);
        cluster.set_upgrade_authority();
        cluster.create_mint(config(), None);
        cluster
    }

    pub fn initialized() -> Self {
        let mut cluster = Self::deployed();
        let admin = cluster.admin.insecure_clone();
        cluster.initialize(&admin, cluster.co_signer.pubkey()).unwrap();
        cluster
    }

    /// One campaign with two milestones of 600 and 400, and a confirmed donation of 1,000.
    pub fn funded(dispute_root: [u8; 32]) -> Self {
        let mut cluster = Self::initialized();
        cluster.open(&[(MILESTONE, 600), (OTHER_MILESTONE, 400)], 1_000, DELAY).unwrap();
        cluster.contribute(DONATION, 1_000, dispute_root).unwrap();
        cluster
    }

    /// LiteSVM deploys without an upgrade authority, so the program data header is rewritten as a real deployment has it.
    fn set_upgrade_authority(&mut self) {
        let address = bpf_loader_upgradeable::get_program_data_address(&PROGRAM);
        let mut account = self.svm.get_account(&address).expect("LiteSVM deploys through the upgradeable loader");
        account.data[12] = 1;
        account.data[13..45].copy_from_slice(self.admin.pubkey().as_ref());
        self.svm.set_account(address, account).unwrap();
    }

    fn create_mint(&mut self, authority: Pubkey, freeze_authority: Option<Pubkey>) {
        self.mint = Keypair::new();
        let space = spl_token_2022::state::Mint::LEN;
        let rent = self.svm.minimum_balance_for_rent_exemption(space);
        let instructions = [
            system_instruction::create_account(&self.admin.pubkey(), &self.mint.pubkey(), rent, space as u64, &TOKEN_2022),
            spl_token_2022::instruction::initialize_mint2(&TOKEN_2022, &self.mint.pubkey(), &authority, freeze_authority.as_ref(), 2).unwrap(),
        ];
        let (admin, mint) = (self.admin.insecure_clone(), self.mint.insecure_clone());
        self.send(&instructions, &[&admin, &mint]).unwrap();
    }

    pub fn replace_mint(&mut self, authority: Pubkey, freeze_authority: Option<Pubkey>) {
        self.create_mint(authority, freeze_authority);
    }

    pub fn send(&mut self, instructions: &[Instruction], signers: &[&Keypair]) -> Outcome {
        self.svm.expire_blockhash();
        let message = Message::new_with_blockhash(instructions, Some(&signers[0].pubkey()), &self.svm.latest_blockhash());
        let transaction = VersionedTransaction::try_new(VersionedMessage::Legacy(message), signers).unwrap();
        self.svm.send_transaction(transaction).map(|_| ()).map_err(|failure| {
            let logs = failure.meta.logs.join("\n");
            logs.split("Error Code: ").nth(1).and_then(|rest| rest.split('.').next()).map(str::to_owned).unwrap_or_else(|| format!("{:?}", failure.err))
        })
    }

    pub fn call(&mut self, accounts: impl ToAccountMetas, data: impl InstructionData, signers: &[&Keypair]) -> Outcome {
        self.send(&[Instruction::new_with_bytes(PROGRAM, &data.data(), accounts.to_account_metas(None))], signers)
    }

    pub fn read<T: AccountDeserialize>(&self, address: Pubkey) -> T {
        T::try_deserialize(&mut self.svm.get_account(&address).unwrap().data.as_slice()).unwrap()
    }

    pub fn escrow(&self) -> Campaign {
        self.read(campaign())
    }

    pub fn balance(&self, token_account: Pubkey) -> u64 {
        self.read::<TokenAccount>(token_account).amount
    }

    pub fn beneficiary_tokens(&self) -> Pubkey {
        get_associated_token_address_with_program_id(&self.beneficiary.pubkey(), &self.mint.pubkey(), &TOKEN_2022)
    }

    /// The vault, the supply outside the beneficiary and the escrow total must always be the same number.
    pub fn assert_backed(&self) {
        let held = self.read::<Config>(config()).total_held;
        let escrow = self.escrow();
        let paid_out = self.svm.get_account(&self.beneficiary_tokens()).map_or(0, |_| self.balance(self.beneficiary_tokens()));
        assert_eq!(held, escrow.available + escrow.reserved + escrow.refund_reserved);
        assert_eq!(held, self.balance(vault()));
        assert_eq!(held + paid_out, self.read::<Mint>(self.mint.pubkey()).supply);
        assert_eq!(paid_out, escrow.disbursed);
    }

    pub fn advance(&mut self, seconds: i64) {
        let mut clock = self.svm.get_sysvar::<ClusterClock>();
        clock.unix_timestamp += seconds;
        self.svm.set_sysvar(&clock);
    }

    pub fn initialize(&mut self, admin: &Keypair, co_signer: Pubkey) -> Outcome {
        let accounts = accounts::Initialize {
            admin: admin.pubkey(),
            config: config(),
            mint: self.mint.pubkey(),
            vault: vault(),
            program: PROGRAM,
            program_data: bpf_loader_upgradeable::get_program_data_address(&PROGRAM),
            token_program: TOKEN_2022,
            system_program: system_program::ID,
        };
        let args = InitializeArgs {
            operator: self.operator.pubkey(),
            approver: self.approver.pubkey(),
            guardian: self.guardian.pubkey(),
            co_signer,
            min_release_delay: 60,
        };
        self.call(accounts, instruction::Initialize { args }, &[admin])
    }

    pub fn set_paused(&mut self, paused: bool) -> Outcome {
        let admin = self.admin.insecure_clone();
        self.call(accounts::Administer { admin: admin.pubkey(), config: config() }, instruction::SetPaused { paused }, &[&admin])
    }

    pub fn open(&mut self, plan: &[(RecordId, u64)], target: u64, release_delay: i64) -> Outcome {
        let operator = self.operator.insecure_clone();
        let milestones = plan.iter().map(|(id, planned)| MilestonePlan { id: *id, planned: *planned }).collect();
        let accounts = accounts::OpenCampaign { operator: operator.pubkey(), config: config(), campaign: campaign(), system_program: system_program::ID };
        let data = instruction::OpenCampaign { campaign_id: CAMPAIGN, beneficiary: self.beneficiary.pubkey(), target, release_delay, milestones };
        self.call(accounts, data, &[&operator])
    }

    pub fn change_status(&mut self, next: EscrowStatus) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::ChangeCampaignStatus { operator: operator.pubkey(), config: config(), campaign: campaign() };
        self.call(accounts, instruction::ChangeCampaignStatus { next }, &[&operator])
    }

    pub fn contribute(&mut self, donation_id: RecordId, amount: u64, dispute_root: [u8; 32]) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::RecordContribution {
            operator: operator.pubkey(),
            config: config(),
            campaign: campaign(),
            contribution: record(CONTRIBUTION_SEED, &donation_id),
            mint: self.mint.pubkey(),
            vault: vault(),
            token_program: TOKEN_2022,
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::RecordContribution { donation_id, amount, dispute_root }, &[&operator])
    }

    pub fn anchor_evidence(&mut self, evidence_id: RecordId, milestone_id: RecordId, content_hash: [u8; 32]) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::AnchorEvidence {
            operator: operator.pubkey(),
            config: config(),
            campaign: campaign(),
            evidence: record(EVIDENCE_SEED, &evidence_id),
            evidence_hash: pda(&[EVIDENCE_HASH_SEED, &content_hash]),
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::AnchorEvidence { milestone_id, evidence_id, content_hash }, &[&operator])
    }

    pub fn decide_evidence(&mut self, evidence_id: RecordId, accepted: bool) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::DecideEvidence {
            operator: operator.pubkey(),
            config: config(),
            campaign: campaign(),
            evidence: record(EVIDENCE_SEED, &evidence_id),
        };
        self.call(accounts, instruction::DecideEvidence { accepted }, &[&operator])
    }

    pub fn accept_evidence(&mut self) {
        self.anchor_evidence([20; 16], MILESTONE, [21; 32]).unwrap();
        self.decide_evidence([20; 16], true).unwrap();
    }

    pub fn open_dispute(&mut self, dispute_id: RecordId) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::OpenDispute {
            operator: operator.pubkey(),
            config: config(),
            campaign: campaign(),
            dispute: record(DISPUTE_SEED, &dispute_id),
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::OpenDispute { milestone_id: MILESTONE, dispute_id }, &[&operator])
    }

    pub fn close_dispute(&mut self, dispute_id: RecordId) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::CloseDispute {
            operator: operator.pubkey(),
            config: config(),
            campaign: campaign(),
            dispute: record(DISPUTE_SEED, &dispute_id),
        };
        self.call(accounts, instruction::CloseDispute {}, &[&operator])
    }

    pub fn open_donor_dispute(&mut self, milestone_id: RecordId, milestone_secret: [u8; 32], leaf_index: u8, proof: Vec<[u8; 32]>) -> Outcome {
        let payer = self.stranger.insecure_clone();
        let accounts = accounts::OpenDonorDispute {
            payer: payer.pubkey(),
            campaign: campaign(),
            contribution: record(CONTRIBUTION_SEED, &DONATION),
            donor_dispute: donor_dispute(&milestone_id),
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::OpenDonorDispute { milestone_id, milestone_secret, leaf_index, proof }, &[&payer])
    }

    pub fn close_donor_dispute(&mut self, closer: &Keypair) -> Outcome {
        let accounts = accounts::CloseDonorDispute {
            closer: closer.pubkey(),
            config: config(),
            campaign: campaign(),
            donor_dispute: donor_dispute(&MILESTONE),
        };
        self.call(accounts, instruction::CloseDonorDispute {}, &[closer])
    }

    pub fn reserve(&mut self, request_id: RecordId, amount: u64) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::ReserveFunds {
            operator: operator.pubkey(),
            config: config(),
            campaign: campaign(),
            reservation: record(RESERVATION_SEED, &request_id),
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::ReserveFunds { milestone_id: MILESTONE, request_id, amount }, &[&operator])
    }

    fn operate_reservation(&self, request_id: &RecordId) -> accounts::OperateReservation {
        accounts::OperateReservation {
            operator: self.operator.pubkey(),
            config: config(),
            campaign: campaign(),
            reservation: record(RESERVATION_SEED, request_id),
        }
    }

    pub fn cancel_reservation(&mut self, request_id: RecordId) -> Outcome {
        let operator = self.operator.insecure_clone();
        self.call(self.operate_reservation(&request_id), instruction::CancelReservation {}, &[&operator])
    }

    pub fn record_payout(&mut self, request_id: RecordId) -> Outcome {
        let operator = self.operator.insecure_clone();
        self.call(self.operate_reservation(&request_id), instruction::RecordPayout { bank_reference_hash: [9; 32] }, &[&operator])
    }

    pub fn co_sign(&mut self, request_id: RecordId, signer: &Keypair) -> Outcome {
        let accounts = accounts::CoSignRelease {
            co_signer: signer.pubkey(),
            config: config(),
            campaign: campaign(),
            reservation: record(RESERVATION_SEED, &request_id),
        };
        self.call(accounts, instruction::CoSignRelease {}, &[signer])
    }

    pub fn queue(&mut self, request_id: RecordId) -> Outcome {
        let approver = self.approver.insecure_clone();
        let accounts = accounts::QueueRelease {
            approver: approver.pubkey(),
            config: config(),
            campaign: campaign(),
            reservation: record(RESERVATION_SEED, &request_id),
        };
        self.call(accounts, instruction::QueueRelease {}, &[&approver])
    }

    pub fn execute_to(&mut self, request_id: RecordId, beneficiary: Pubkey) -> Outcome {
        let payer = self.stranger.insecure_clone();
        let accounts = accounts::ExecuteRelease {
            payer: payer.pubkey(),
            config: config(),
            campaign: campaign(),
            reservation: record(RESERVATION_SEED, &request_id),
            beneficiary,
            beneficiary_tokens: get_associated_token_address_with_program_id(&beneficiary, &self.mint.pubkey(), &TOKEN_2022),
            mint: self.mint.pubkey(),
            vault: vault(),
            token_program: TOKEN_2022,
            associated_token_program: associated_token::ID,
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::ExecuteRelease {}, &[&payer])
    }

    pub fn execute(&mut self, request_id: RecordId) -> Outcome {
        self.execute_to(request_id, self.beneficiary.pubkey())
    }

    /// Accepted evidence, reserved, co-signed and queued: one step before the objection window.
    pub fn queue_release_of(&mut self, request_id: RecordId, amount: u64) {
        self.accept_evidence();
        self.reserve(request_id, amount).unwrap();
        let co_signer = self.co_signer.insecure_clone();
        self.co_sign(request_id, &co_signer).unwrap();
        self.queue(request_id).unwrap();
    }

    pub fn confirm_receipt(&mut self, request_id: RecordId, signer: &Keypair) -> Outcome {
        let accounts = accounts::ConfirmReceipt {
            beneficiary: signer.pubkey(),
            campaign: campaign(),
            reservation: record(RESERVATION_SEED, &request_id),
        };
        self.call(accounts, instruction::ConfirmReceipt {}, &[signer])
    }

    pub fn place_hold(&mut self, hold_id: RecordId, signer: &Keypair) -> Outcome {
        let accounts = accounts::PlaceGuardianHold {
            guardian: signer.pubkey(),
            config: config(),
            campaign: campaign(),
            guardian_hold: record(GUARDIAN_HOLD_SEED, &hold_id),
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::PlaceGuardianHold { milestone_id: MILESTONE, hold_id, reason_hash: [8; 32] }, &[signer])
    }

    pub fn lift_hold(&mut self, hold_id: RecordId, signer: &Keypair) -> Outcome {
        let accounts = accounts::LiftGuardianHold {
            lifter: signer.pubkey(),
            config: config(),
            campaign: campaign(),
            guardian_hold: record(GUARDIAN_HOLD_SEED, &hold_id),
        };
        self.call(accounts, instruction::LiftGuardianHold {}, &[signer])
    }

    pub fn attest(&mut self, period: u64, bank_balance: u64, signer: &Keypair) -> Outcome {
        let accounts = accounts::AttestReserves { guardian: signer.pubkey(), config: config() };
        self.call(accounts, instruction::AttestReserves { period, bank_balance, statement_hash: [7; 32] }, &[signer])
    }

    pub fn reserve_refund(&mut self, refund_id: RecordId, amount: u64) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::ReserveRefund {
            operator: operator.pubkey(),
            config: config(),
            campaign: campaign(),
            contribution: record(CONTRIBUTION_SEED, &DONATION),
            refund: record(REFUND_SEED, &refund_id),
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::ReserveRefund { refund_id, amount }, &[&operator])
    }

    pub fn release_refund_reservation(&mut self, refund_id: RecordId) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::ReleaseRefundReservation {
            operator: operator.pubkey(),
            config: config(),
            campaign: campaign(),
            contribution: record(CONTRIBUTION_SEED, &DONATION),
            refund: record(REFUND_SEED, &refund_id),
        };
        self.call(accounts, instruction::ReleaseRefundReservation {}, &[&operator])
    }

    pub fn record_refund(&mut self, refund_id: RecordId) -> Outcome {
        let approver = self.approver.insecure_clone();
        let accounts = accounts::RecordRefund {
            approver: approver.pubkey(),
            config: config(),
            campaign: campaign(),
            contribution: record(CONTRIBUTION_SEED, &DONATION),
            refund: record(REFUND_SEED, &refund_id),
            mint: self.mint.pubkey(),
            vault: vault(),
            token_program: TOKEN_2022,
        };
        self.call(accounts, instruction::RecordRefund {}, &[&approver])
    }

    pub fn settlement_refund(&mut self, settlement_id: RecordId, amount: u64) -> Outcome {
        let approver = self.approver.insecure_clone();
        let accounts = accounts::RecordSettlementRefund {
            approver: approver.pubkey(),
            config: config(),
            campaign: campaign(),
            contribution: record(CONTRIBUTION_SEED, &DONATION),
            applied: pda(&[SETTLEMENT_SEED, campaign().as_ref(), &settlement_id, &DONATION]),
            mint: self.mint.pubkey(),
            vault: vault(),
            token_program: TOKEN_2022,
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::RecordSettlementRefund { settlement_id, amount }, &[&approver])
    }

    pub fn adjust(&mut self, adjustment_id: RecordId, credit: bool, amount: u64) -> Outcome {
        let approver = self.approver.insecure_clone();
        let accounts = accounts::RecordAdjustment {
            approver: approver.pubkey(),
            config: config(),
            campaign: campaign(),
            applied: record(ADJUSTMENT_SEED, &adjustment_id),
            mint: self.mint.pubkey(),
            vault: vault(),
            token_program: TOKEN_2022,
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::RecordAdjustment { adjustment_id, credit, amount }, &[&approver])
    }

    pub fn anchor_history(&mut self, kind: HistoryKind, root: [u8; 32], previous_root: [u8; 32], record_count: u64) -> Outcome {
        let operator = self.operator.insecure_clone();
        let accounts = accounts::AnchorHistory {
            operator: operator.pubkey(),
            config: config(),
            history_anchor: pda(&[HISTORY_ANCHOR_SEED, &[kind as u8]]),
            system_program: system_program::ID,
        };
        self.call(accounts, instruction::AnchorHistory { kind, root, previous_root, record_count }, &[&operator])
    }
}
