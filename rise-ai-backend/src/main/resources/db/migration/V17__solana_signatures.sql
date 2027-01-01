-- A Solana signature has up to 88 base58 characters, and base58 is case-sensitive.
ALTER TABLE chain_commands MODIFY COLUMN tx_hash VARCHAR(88) CHARACTER SET ascii COLLATE ascii_bin NULL;
ALTER TABLE chain_anchors MODIFY COLUMN tx_hash VARCHAR(88) CHARACTER SET ascii COLLATE ascii_bin NULL;
