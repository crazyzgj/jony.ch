---
title: "AES_ECB"
aliases: ["/docs/crypto/aes-ecb/"]
weight: 10
date: 2026-11-30
description: "The internal structure of the AES block cipher (state matrix, SubBytes, ShiftRows, MixColumns, AddRoundKey, key expansion) and ECB mode: each block encrypted independently, PKCS#7 padding, and how identical plaintext blocks leak. With an interactive lab."
---

# AES_ECB

> **AES_ECB** is AES used in ECB (Electronic Codebook) mode. AES is specified in [FIPS 197](https://csrc.nist.gov/pubs/fips/197/final), and ECB mode in [NIST SP 800-38A](https://csrc.nist.gov/pubs/sp/800/38/a/final). In PKCS#11 it is the `CKM_AES_ECB` mechanism (no padding; the input must be a multiple of 16 bytes); in OpenSSL it is `aes-128-ecb` and friends.

The RSA pages so far are all **asymmetric** algorithms: the public and private keys differ. AES is a **symmetric** algorithm: encryption and decryption use **the same key**. It is orders of magnitude faster than RSA and does the real work of encrypting bulk data.

## 1. Block ciphers and modes of operation

AES is a **block cipher**: it only defines how one key turns **one 16-byte block** into another 16-byte block.

```text
C = AES_K(P)       P and C are 16 bytes; K is 16 / 24 / 32 bytes
P = AES⁻¹_K(C)
```

To encrypt data of any length you also need a **mode of operation** that says how multiple blocks are chained together. ECB is the simplest mode; CBC, CTR and GCM all build on it to fix its problems.

| Variant | Key length | Rounds Nr | Round keys |
|---|---|---|---|
| AES-128 | 16 bytes | 10 | 11 |
| AES-192 | 24 bytes | 12 | 13 |
| AES-256 | 32 bytes | 14 | 15 |

## 2. Inside AES: how one block is encrypted

AES arranges the 16 bytes **column-major** into a 4×4 **state matrix** (bytes 0–3 are the first column), then does:

```text
state = P ⊕ K₀                                   initial round
for r = 1 … Nr−1:                                 middle rounds
    SubBytes → ShiftRows → MixColumns → AddRoundKey(K_r)
SubBytes → ShiftRows → AddRoundKey(K_Nr)          final round (no MixColumns)
C = state
```

| Step | What it does | Why |
|---|---|---|
| **SubBytes** | Replaces each byte through the S-box | The only non-linear part (confusion). S-box = inversion in GF(2⁸) + an affine transform |
| **ShiftRows** | Rotates row r left by r bytes | Spreads the bytes of one column across different columns |
| **MixColumns** | Multiplies each column by the fixed matrix `[2 3 1 1; 1 2 3 1; 1 1 2 3; 3 1 1 2]` | A change in any byte of a column affects the whole column (diffusion) |
| **AddRoundKey** | XORs the state byte by byte with the round key | Brings in the key; without it, the other three steps are public fixed transforms |

Together, ShiftRows and MixColumns make every input bit affect every byte of the state after two rounds. The last round drops MixColumns so that decryption has the same structure as encryption.

**Key expansion** stretches the original key into Nr + 1 round keys of 16 bytes each. Every Nk words it applies `SubWord(RotWord(w)) ⊕ Rcon`, so every round key depends non-linearly on the original key.

**Decryption** applies the inverse operations in reverse order: InvShiftRows, InvSubBytes, AddRoundKey, InvMixColumns, with the round keys used in reverse order.

## 3. ECB mode

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:520px;height:auto" viewBox="0 0 520 170" role="img" aria-label="ECB mode: each plaintext block encrypted independently with the same key" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ea" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="30" y="10" width="100" height="30" rx="3" fill="#b9e5c6"/><rect x="210" y="10" width="100" height="30" rx="3" fill="#b9e5c6"/><rect x="390" y="10" width="100" height="30" rx="3" fill="#b9e5c6"/>
    <rect x="30" y="60" width="100" height="36" rx="18" fill="#e1e8ea"/><rect x="210" y="60" width="100" height="36" rx="18" fill="#e1e8ea"/><rect x="390" y="60" width="100" height="36" rx="18" fill="#e1e8ea"/>
    <rect x="30" y="120" width="100" height="30" rx="3" fill="#10201f"/><rect x="210" y="120" width="100" height="30" rx="3" fill="#10201f"/><rect x="390" y="120" width="100" height="30" rx="3" fill="#10201f"/>
  </g>
  <g font-size="13" text-anchor="middle">
    <g fill="#10201f"><text x="80" y="30">P₀</text><text x="260" y="30">P₁</text><text x="440" y="30">P₂</text>
    <text x="80" y="83">AES_K</text><text x="260" y="83">AES_K</text><text x="440" y="83">AES_K</text></g>
    <g fill="#edf1f2"><text x="80" y="140">C₀</text><text x="260" y="140">C₁</text><text x="440" y="140">C₂</text></g>
  </g>
  <g stroke="#4a5b5c" stroke-width="1.4">
    <path d="M80 40V58" marker-end="url(#ea)"/><path d="M260 40V58" marker-end="url(#ea)"/><path d="M440 40V58" marker-end="url(#ea)"/>
    <path d="M80 96V118" marker-end="url(#ea)"/><path d="M260 96V118" marker-end="url(#ea)"/><path d="M440 96V118" marker-end="url(#ea)"/>
  </g>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">ECB: each block is encrypted independently with the same key, with no link between blocks</figcaption>
</figure>

```text
Encrypt: Cᵢ = AES_K(Pᵢ)
Decrypt: Pᵢ = AES⁻¹_K(Cᵢ)
```

Its advantages are simplicity, parallelism and random access to any block; a corrupted ciphertext block affects only the matching block.

## 4. Padding

ECB and CBC can only process multiples of 16 bytes. `CKM_AES_ECB` itself **does not pad**, so the caller must ensure the length. The most common padding is **PKCS#7**:

```text
append n = 16 − (len mod 16) bytes, each with the value n     (n ∈ 1…16)
"YELLOW SUBMARINE!" (17 bytes) → … ‖ 0f 0f … 0f (15 × 0f)
when the length is already a multiple of 16, append a whole block of 16 × 10
```

The last case looks wasteful, but it guarantees the decryptor can always read the final byte to learn the padding length and never mistakes real data for padding.

## 5. ECB's fatal flaw

ECB is **deterministic** and its blocks are independent, so **identical plaintext blocks always give identical ciphertext blocks**.

- **It leaks structure**: without the key, an attacker can see which blocks have the same content. The famous "ECB penguin" is an image encrypted with ECB whose outline is still clearly visible; the lab's "pattern" example reproduces the same effect in 16 rows of data.
- **Blocks can be cut and spliced**: an attacker can swap, delete or replay ciphertext blocks, and the decryptor can't tell. For example, the block containing "pay 100 to alice" can be replaced with the block at the same position from another message.
- **No integrity protection**: if one block is altered, only that block decrypts to garbage; no error is raised.

So **ECB should not be used to encrypt more than one block of data**. Its only reasonable uses are encrypting a single random block — for example an internal step of a key-wrapping algorithm — or as the low-level primitive for implementing other modes (CTR and GCM both "encrypt counter blocks with ECB" internally).

## 6. Interactive lab

The lab below has three parts: the first 9 steps take apart the whole AES encryption of block 0 (the 4×4 state matrix is shown step by step on the right), steps 10–11 are ECB mode, and step 12 is decryption. In the 256-byte data block on the right, **each row is one AES block**.

Things to try:

- The default plaintext contains "YELLOW SUBMARINE" 3 times; in step 11, C₀ = C₂ = C₃ and they're shown in the same colour
- "Example → pattern plaintext": a 16-row ASCII pattern; identical rows stay identical after encryption, and the outline is clearly visible in the ciphertext
- "Example → FIPS-197 test vector": the ciphertext should be `69c4e0d86a7b0430d8cdb78070b4c55a`
- Change the key to 48 or 64 hex characters to switch to AES-192 / AES-256; the round count becomes 12 / 14
- When the plaintext is exactly 64 bytes, PKCS#7 still adds a whole block of 16 × `10`

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/en/aes-ecb-lab.html" title="AES_ECB lab" loading="lazy"></iframe>
<p><a href="/crypto/en/aes-ecb-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 7. Compared with other modes

| Mode | Same plaintext block → same ciphertext block | Needs IV / nonce | Parallel encryption | Integrity protection | PKCS#11 mechanism |
|---|---|---|---|---|---|
| **ECB** | **Yes** | No | Yes | No | `CKM_AES_ECB` |
| [CBC](../../algorithms/aes-cbc/) | No | Random IV | No | No | `CKM_AES_CBC`, `CKM_AES_CBC_PAD` |
| [CFB](../../algorithms/aes-cfb/) | No | Random IV | No | No | `CKM_AES_CFB128`, `CKM_AES_CFB8` |
| [OFB](../../algorithms/aes-ofb/) | No | Unique IV | No | No | `CKM_AES_OFB` |
| [CTR](../../algorithms/aes-ctr/) | No | Unique nonce | Yes | No | `CKM_AES_CTR` |
| [GCM](../../algorithms/aes-gcm/) | No | Unique nonce | Yes | **Yes** | `CKM_AES_GCM` |

For encrypting data in new systems, prefer an authenticated mode (GCM or ChaCha20-Poly1305).

## References

- [FIPS 197 — Advanced Encryption Standard (AES)](https://csrc.nist.gov/pubs/fips/197/final), Appendix C has the test vectors
- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final), Appendix F.1 has the ECB test vectors
- [RFC 5652 §6.3 — PKCS#7 / CMS padding](https://www.rfc-editor.org/rfc/rfc5652#section-6.3)
- J. Daemen, V. Rijmen. *The Design of Rijndael*. Springer, 2002
