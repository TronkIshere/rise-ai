-- The donor's commitment for on-chain disputes, computed in the donor's browser. The platform never sees the secret behind it.
ALTER TABLE donations ADD COLUMN dispute_root VARCHAR(66) NULL;
