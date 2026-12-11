---
title: "AES_CBC"
weight: 11
date: 2026-11-30
description: "AES in CBC mode: the IV and chaining of ciphertext blocks, serial encryption and parallel decryption, PKCS#7 padding (CKM_AES_CBC_PAD), and bit-flipping, IV tampering and padding oracle attacks. With an interactive lab."
---

# AES_CBC

> **AES_CBC** is AES used in CBC (Cipher Block Chaining) mode, defined in [NIST SP 800-38A §6.2](https://csrc.nist.gov/pubs/sp/800/38/a/final). PKCS#11 has two mechanisms: `CKM_AES_CBC` (no padding; the input must be a multiple of 16 bytes) and `CKM_AES_CBC_PAD` (PKCS#7 padding applied automatically). In OpenSSL it is `aes-128-cbc` and friends (PKCS#7 padding by default).

The problem with [AES_ECB](../aes-ecb/) is that blocks are completely independent, so identical plaintext blocks give identical ciphertext blocks. CBC's fix is direct: **before encrypting each block, XOR it with the previous ciphertext block**, chaining all the blocks together.

## 1. How it works

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 220" role="img" aria-label="CBC encryption: each plaintext block is XORed with the previous ciphertext block before encryption" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ca" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="130" y="10" width="90" height="30" rx="3" fill="#b9e5c6"/><rect x="300" y="10" width="90" height="30" rx="3" fill="#b9e5c6"/><rect x="470" y="10" width="90" height="30" rx="3" fill="#b9e5c6"/>
    <rect x="130" y="110" width="90" height="34" rx="17" fill="#e1e8ea"/><rect x="300" y="110" width="90" height="34" rx="17" fill="#e1e8ea"/><rect x="470" y="110" width="90" height="34" rx="17" fill="#e1e8ea"/>
    <rect x="130" y="180" width="90" height="30" rx="3" fill="#10201f"/><rect x="300" y="180" width="90" height="30" rx="3" fill="#10201f"/><rect x="470" y="180" width="90" height="30" rx="3" fill="#10201f"/>
    <rect x="20" y="55" width="60" height="30" rx="3" fill="#f5d17f"/>
  </g>
  <g font-size="13" text-anchor="middle">
    <g fill="#10201f"><text x="175" y="30">P₀</text><text x="345" y="30">P₁</text><text x="515" y="30">P₂</text><text x="50" y="75">IV</text>
    <text x="175" y="132">AES_K</text><text x="345" y="132">AES_K</text><text x="515" y="132">AES_K</text></g>
    <g fill="#edf1f2"><text x="175" y="200">C₀</text><text x="345" y="200">C₁</text><text x="515" y="200">C₂</text></g>
  </g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M175 40V58" marker-end="url(#ca)"/><path d="M345 40V58" marker-end="url(#ca)"/><path d="M515 40V58" marker-end="url(#ca)"/>
    <path d="M175 82V108" marker-end="url(#ca)"/><path d="M345 82V108" marker-end="url(#ca)"/><path d="M515 82V108" marker-end="url(#ca)"/>
    <path d="M175 144V178" marker-end="url(#ca)"/><path d="M345 144V178" marker-end="url(#ca)"/><path d="M515 144V178" marker-end="url(#ca)"/>
    <path d="M80 70H161" marker-end="url(#ca)"/>
    <path d="M220 195H255V70H331" marker-end="url(#ca)"/><path d="M390 195H425V70H501" marker-end="url(#ca)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="175" cy="70" r="11"/><circle cx="345" cy="70" r="11"/><circle cx="515" cy="70" r="11"/></g>
  <path d="M164 70h22M175 59v22M334 70h22M345 59v22M504 70h22M515 59v22" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">CBC encryption: each plaintext block is first XORed with the previous ciphertext block (the IV for the first block), then encrypted with AES</figcaption>
</figure>

```text
Encrypt: C₋₁ = IV
         Cᵢ = AES_K(Pᵢ ⊕ Cᵢ₋₁)
Decrypt: Pᵢ = AES⁻¹_K(Cᵢ) ⊕ Cᵢ₋₁
Send:    IV ‖ C₀ ‖ C₁ ‖ …
```

- Every ciphertext block depends on **all** the plaintext blocks before it, so identical plaintext blocks no longer give identical ciphertext blocks.
- **Encryption is serial only** (Cᵢ has to wait for Cᵢ₋₁), while **decryption can run in parallel** (each block depends only on two adjacent ciphertext blocks).
- A single corrupted ciphertext block affects only two decrypted blocks (that block becomes garbage, and the matching bits of the next block flip); the damage doesn't keep propagating.

## 2. IV requirements

The IV (initialisation vector) is 16 bytes and acts as "ciphertext block −1" in the XOR of the first block.

| Requirement | Why |
|---|---|
| Doesn't need to be secret | Usually sent in front of the ciphertext |
| **Must be unpredictable** | Use a fresh random value for every encryption. CBC itself is deterministic: the same key, IV and plaintext give exactly the same ciphertext |
| Must not be known to the attacker in advance | The 2011 BEAST attack exploited TLS 1.0 using the last ciphertext block of the previous record as the IV of the next record, making the IV predictable |

If an IV is reused, two messages with the same beginning have the same beginning of ciphertext, and an attacker can see their common prefix.

## 3. Padding

Like ECB, CBC can only process multiples of 16 bytes, so it needs padding:

- `CKM_AES_CBC`: no padding; the caller ensures the length;
- `CKM_AES_CBC_PAD`: automatic **PKCS#7** padding, appending `n = 16 − (len mod 16)` bytes with value `n`, and a whole block when the length is already a multiple of 16.

When removing the padding, the decryptor checks that the last `n` bytes all equal `n`. That check is what makes the **padding oracle attack** below possible.

## 4. CBC's weakness: confidentiality without integrity

CBC only stops others from **reading** the data, not from **changing** it. Without the key, an attacker can do the following:

**IV tampering.** P₀ = AES⁻¹_K(C₀) ⊕ IV, and the IV only takes part in an XOR. XOR one byte of the IV with Δ and the same byte of P₀ is XORed with Δ, with everything else unchanged. In the lab, XORing byte 4 of the IV with `08` ('1' ⊕ '9') turns "pay **1**00 to alice" into "pay **9**00 to alice".

**Bit-flipping attack.** Flip one bit of ciphertext block Cᵢ: Pᵢ becomes garbage, and **the same bit** of Pᵢ₊₁ flips exactly. By sacrificing one block, the attacker can precisely rewrite the next one.

**Padding oracle attack (Vaudenay 2002).** If the decryptor reacts differently to "bad padding" and "other errors" (different error codes or different response times), an attacker can:

1. Modify the last byte of Cᵢ₋₁, submit `Cᵢ₋₁′ ‖ Cᵢ` and watch whether it reports "bad padding";
2. Within at most 256 tries, find the value that makes the decryption end in `01`, which gives away the last byte of Pᵢ;
3. Repeat byte by byte to **decrypt the whole plaintext without the key**, at about 128 queries per byte on average.

This attack has affected many systems, including ASP.NET, JavaServer Faces and TLS (POODLE 2014, Lucky 13 2013).

**Defences:**

- Compute a MAC after encrypting (Encrypt-then-MAC), verify the MAC before decrypting, and reject immediately on failure, without ever decrypting or checking the padding;
- Better still, use an **authenticated encryption mode** directly, such as [AES-GCM](../aes-gcm/) or ChaCha20-Poly1305. TLS 1.3 has removed CBC entirely.

## 5. Interactive lab

The lab below breaks CBC into 10 steps: the first 7 are encryption (split into blocks, IV, ⊕ IV, AES, chaining, the remaining blocks, comparison with ECB) and the last 3 are decryption. In the 256-byte data block on the right, **each row is one AES block**. For the AES round transforms themselves, see [AES_ECB](../aes-ecb/).

Things to try:

- Step 7: the default plaintext has 3 identical "YELLOW SUBMARINE" blocks; the ECB ciphertext repeats, the CBC ciphertext blocks are all different
- "Random" IV: the same plaintext gives a completely different ciphertext
- "1 bit of C₀ flipped": in step 10, P₀ is all garbage while only byte 4 of P₁ changes ("YELLOW" → "YELLNW"), and no error is raised
- "IV changed": in step 9, "pay 100 to alice" becomes "pay 900 to alice", only 1 byte different
- "Example → NIST SP 800-38A": the ciphertext should start with `7649abac8119b246…`

The lab's interface is currently in Chinese.

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-cbc-lab.html" title="AES_CBC lab" loading="lazy"></iframe>
<p><a href="/crypto/aes-cbc-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. Compared with ECB

| | ECB | CBC |
|---|---|---|
| Same plaintext block → same ciphertext block | Yes | No |
| IV | Not needed | 16 bytes, must be unpredictable |
| Parallel encryption | Yes | No |
| Parallel decryption | Yes | Yes |
| Effect of one bad ciphertext block | That block only | That block garbled + matching bits of the next block flipped |
| Integrity protection | None | None (add a MAC) |
| Typical attacks | Cut-and-splice, pattern leakage | Bit flipping, padding oracle |
| PKCS#11 | `CKM_AES_ECB` | `CKM_AES_CBC`, `CKM_AES_CBC_PAD` |

## References

- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final), §6.2 and Appendix F.2 (CBC test vectors)
- S. Vaudenay. *Security Flaws Induced by CBC Padding*. EUROCRYPT 2002
- B. Möller, T. Duong, K. Kotowicz. *This POODLE Bites: Exploiting the SSL 3.0 Fallback* (2014)
- [RFC 5652 §6.3 — PKCS#7 / CMS padding](https://www.rfc-editor.org/rfc/rfc5652#section-6.3)
