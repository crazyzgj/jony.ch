---
title: "Cryptography"
weight: 7
bookCollapseSection: false
bookWide: true
cascade:
  bookWide: true
---

# Cryptography

Common cryptographic algorithms, taken apart one at a time: first the principle and a diagram, then an interactive lab where you work through the calculation step by step. Every intermediate value in the labs is computed live in your browser.

## Asymmetric encryption · RSA

Best read in order: first see what goes wrong with raw RSA without padding, then how the two padding schemes fix it.

- [RSA_X_509](rsa-x509/): raw RSA ("textbook RSA"). Key generation and modular exponentiation, and why it is deterministic, malleable and unable to detect tampering.
- [RSA_PKCS](rsa-pkcs/): PKCS#1 v1.5 encryption padding. Checking the 00 02 ‖ PS ‖ 00 ‖ M format, and Bleichenbacher's padding oracle attack.
- [RSA-PKCS-OAEP](rsa-oaep/): Optimal Asymmetric Encryption Padding. The two-round Feistel structure, MGF1 masks, the label check and CRT decryption.

## Digital signatures · RSA

Signatures run in the opposite direction to encryption: the signer uses the **private key**, and anyone can verify with the **public key**.

- [SHA1_RSA_PKCS](rsa-pkcs-sig/): PKCS#1 v1.5 signatures. DigestInfo, the fixed 00 01 FF…FF 00 padding, re-encoding and comparing the whole block on verification, and signature forgery caused by lenient parsing.
- [SHA1_RSA_PKCS_PSS](rsa-pss/): RSA-PSS probabilistic signatures. mHash, the random salt, the MGF1 mask and the bc trailer byte, and how verification recomputes and compares the hash.

## Building blocks

- [MGF1](mgf1/): the mask generation function. Stretches a short seed into a mask of any length in counter mode; OAEP's G/H and PSS's MGF are both MGF1.

## Symmetric encryption · AES

- [AES_ECB](aes-ecb/): the AES block cipher itself (the 4×4 state, SubBytes / ShiftRows / MixColumns / AddRoundKey, key expansion), and why the simplest mode, ECB, reveals identical plaintext blocks.
- [AES_CBC](aes-cbc/): chaining blocks together with an IV and the previous ciphertext block. IV requirements, PKCS#7 padding, and bit-flipping, IV tampering and padding oracle attacks.
- [AES_CFB](aes-cfb/): cipher feedback mode. The shift register and segment size (CFB-128 / CFB-8), serial encryption and parallel decryption, error propagation and CFB-8's self-synchronisation.
- [AES_OFB](aes-ofb/): output feedback mode. Repeatedly encrypting AES's own output to get a keystream independent of the data; it can be precomputed but only generated serially, bit errors don't spread, plus IV reuse and keystream overlap.
- [AES_CTR](aes-ctr/): counter mode, which turns AES into a stream cipher. No padding, parallel, random access; the counter block layout and wraparound, and the consequences of counter reuse and bit flipping.
- [AES_GCM](aes-gcm/): authenticated encryption. Counter-mode encryption plus GHASH authentication, AAD and the tag, verify-then-decrypt, and why IV reuse is a fatal mistake.

## Symmetric encryption · DES / 3DES

- [DES3_ECB](des3-ecb/): 3DES (TDEA). DES's 16-round Feistel network, the F function and S-boxes, subkeys; why 3DES is encrypt-decrypt-encrypt, the meet-in-the-middle attack, two-key versus three-key, and the Sweet32 problem with 64-bit blocks.

## Hashing and message authentication

- SHA-256 / HMAC (coming soon)

## Elliptic curves

- ECDH / ECDSA (coming soon)
