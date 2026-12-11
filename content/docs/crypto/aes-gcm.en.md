---
title: "AES_GCM"
weight: 15
date: 2026-11-30
description: "AES-GCM authenticated encryption: counter-mode encryption + GHASH authentication, AAD, the tag and verify-before-decrypt; and why reusing an IV is a fatal mistake. With an interactive lab."
---

# AES_GCM

> **AES_GCM** is AES used in GCM (Galois/Counter Mode), defined in [NIST SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final). In PKCS#11 it is the `CKM_AES_GCM` mechanism, whose `CK_GCM_PARAMS` parameter holds the IV, the AAD and the tag length; in OpenSSL it is `aes-128-gcm` and friends. It is the workhorse algorithm of TLS 1.3, IPsec, SSH and WPA3.

[AES_ECB](../aes-ecb/) exposes identical plaintext blocks, and [AES_CBC](../aes-cbc/) solves that, but both **only provide confidentiality and can't detect tampering**. GCM is an **authenticated encryption** mode (AEAD, Authenticated Encryption with Associated Data): one operation does both encryption and authentication.

## 1. Structure: CTR encryption + GHASH authentication

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:620px;height:auto" viewBox="0 0 620 330" role="img" aria-label="GCM structure: counter-mode encryption and GHASH authentication" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ga" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="20" y="10" width="90" height="28" rx="3" fill="#f5d17f"/><rect x="200" y="10" width="90" height="28" rx="3" fill="#f5d17f"/><rect x="380" y="10" width="90" height="28" rx="3" fill="#f5d17f"/>
    <rect x="20" y="58" width="90" height="28" rx="14" fill="#e1e8ea"/><rect x="200" y="58" width="90" height="28" rx="14" fill="#e1e8ea"/><rect x="380" y="58" width="90" height="28" rx="14" fill="#e1e8ea"/>
    <rect x="140" y="100" width="40" height="26" rx="3" fill="#b9e5c6"/><rect x="320" y="100" width="40" height="26" rx="3" fill="#b9e5c6"/>
    <rect x="200" y="146" width="90" height="28" rx="3" fill="#10201f"/><rect x="380" y="146" width="90" height="28" rx="3" fill="#10201f"/>
    <rect x="20" y="196" width="90" height="28" rx="3" fill="#b7d3f3"/>
    <rect x="490" y="240" width="110" height="28" rx="3" fill="#e1e8ea"/>
    <rect x="200" y="294" width="90" height="28" rx="3" fill="#f4bed3"/>
  </g>
  <g font-size="12" text-anchor="middle" fill="#10201f">
    <text x="65" y="29">J₀</text><text x="245" y="29">J₀+1</text><text x="425" y="29">J₀+2</text>
    <text x="65" y="77">AES_K</text><text x="245" y="77">AES_K</text><text x="425" y="77">AES_K</text>
    <text x="160" y="118">P₁</text><text x="340" y="118">P₂</text>
    <text x="65" y="215">AAD</text><text x="545" y="259">len(A)‖len(C)</text><text x="245" y="313">Tag T</text>
  </g>
  <g font-size="12" text-anchor="middle" fill="#edf1f2"><text x="245" y="165">C₁</text><text x="425" y="165">C₂</text></g>
  <g stroke="#4a5b5c" stroke-width="1.3" fill="none">
    <path d="M110 24H198" marker-end="url(#ga)"/><path d="M290 24H378" marker-end="url(#ga)"/>
    <path d="M65 38V56" marker-end="url(#ga)"/><path d="M245 38V56" marker-end="url(#ga)"/><path d="M425 38V56" marker-end="url(#ga)"/>
    <path d="M245 86V103" marker-end="url(#ga)"/><path d="M425 86V103" marker-end="url(#ga)"/>
    <path d="M180 113H234" marker-end="url(#ga)"/><path d="M360 113H414" marker-end="url(#ga)"/>
    <path d="M245 124V144" marker-end="url(#ga)"/><path d="M425 124V144" marker-end="url(#ga)"/>
    <path d="M65 224V242H234" marker-end="url(#ga)"/>
    <path d="M245 174V231" marker-end="url(#ga)"/><path d="M425 174V231" marker-end="url(#ga)"/>
    <path d="M256 242H414" marker-end="url(#ga)"/><path d="M436 242H488" marker-end="url(#ga)"/>
    <path d="M545 268V283H256" marker-end="url(#ga)"/>
    <path d="M20 72H8V283H234" marker-end="url(#ga)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="245" cy="113" r="10"/><circle cx="425" cy="113" r="10"/><circle cx="245" cy="283" r="10"/></g>
  <path d="M235 113h20M245 103v20M415 113h20M425 103v20M235 283h20M245 273v20" stroke="#b3261e"/>
  <g fill="#b5e3e8" stroke="#0a7a85"><circle cx="245" cy="242" r="11"/><circle cx="425" cy="242" r="11"/></g>
  <g font-size="9" text-anchor="middle" fill="#10201f"><text x="245" y="245">·H</text><text x="425" y="245">·H</text></g>
  <text x="255" y="212" font-size="11" fill="#4a5b5c">GHASH: XOR each block, then multiply by H</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">GCM: the top half is counter-mode encryption; the bottom half, GHASH, authenticates the AAD and the ciphertext, and the result is masked with AES_K(J₀) to give the tag</figcaption>
</figure>

```text
H   = AES_K(0¹²⁸)                         hash subkey
J₀  = IV ‖ 00000001                       when the IV is 96 bits
C   = P ⊕ (AES_K(J₀+1) ‖ AES_K(J₀+2) ‖ …)  counter-mode encryption, no padding
S   = GHASH_H(pad(A) ‖ pad(C) ‖ [len(A)]₆₄ ‖ [len(C)]₆₄)
T   = AES_K(J₀) ⊕ S                       16-byte authentication tag
Send: IV ‖ A ‖ C ‖ T
```

**Encryption ([CTR mode](../aes-ctr/))**: the counter blocks are encrypted with AES one by one to produce a keystream, which is XORed with the plaintext. Unlike ECB and CBC, AES is only used here to generate the keystream, so:

- No padding is needed; the ciphertext is as long as the plaintext;
- Both encryption and decryption are fully parallel, and the keystream can be precomputed;
- Decryption also uses only the **encryption** direction of AES; the AES inverse isn't needed.

**Authentication (GHASH)**: polynomial evaluation over GF(2¹²⁸). X₀ = 0, each block gives `Xᵢ = (Xᵢ₋₁ ⊕ Bᵢ) · H`, and the final result equals `Σ Bᵢ · Hⁿ⁻ⁱ⁺¹`. A change to any input bit changes the result, and nobody who doesn't know H can predict it.

## 2. AAD: authenticated but not encrypted

AAD (Additional Authenticated Data) isn't encrypted and is sent as is, but it is **protected by the tag**: change one bit and verification fails. Typical uses:

- Protocol headers, sequence numbers and version numbers (the receiver needs to read them in the clear, but they mustn't be tampered with);
- The record header in TLS 1.3, and the SPI and sequence number in IPsec ESP;
- "Binding" ciphertext to a context — for example, using the row ID as AAD in a database so that ciphertext can't be moved to another row.

The length block `[len(A)]₆₄ ‖ [len(C)]₆₄` stops an attacker from shifting the boundary between AAD and ciphertext.

## 3. Decryption: verify first, then decrypt

```text
1. Recompute T″ = AES_K(J₀) ⊕ GHASH_H(A′, C′) from the received A′ and C′
2. Compare T″ with the received T′ in constant time
3. Mismatch → return an authentication failure and output no plaintext
4. Match    → P = C′ ⊕ keystream
```

This is the fundamental difference between GCM and CBC. In the lab, byte 4 of the ciphertext is XORed with `08`: decrypting without verification, as CBC does, would precisely change "pay 100" into "pay 900", whereas GCM notices the tag mismatch in step 2 and rejects the whole message. In PKCS#11 a verification failure returns `CKR_ENCRYPTED_DATA_INVALID`.

## 4. IV requirements: never repeat

GCM's requirement on the IV (nonce) is much stricter than CBC's: **under the same key, an IV must never repeat**. It doesn't have to be random, but it must be unique.

Once it repeats, the two messages have exactly the same keystream:

```text
C  = P  ⊕ KS
C′ = P′ ⊕ KS        → C ⊕ C′ = P ⊕ P′
```

- **Confidentiality is lost**: knowing one plaintext gives you the other directly (lab step 12).
- **Authentication fails completely**: from two (C, T) pairs an attacker can set up polynomial equations in H and solve for H (Joux's "forbidden attack"), after which they can forge valid tags for any message.

Practical advice:

| Practice | Notes |
|---|---|
| 96-bit IV | Other lengths need an extra GHASH to derive J₀; not recommended |
| Counter IV | The sender keeps a monotonically increasing counter, which guarantees no repeats; the most reliable option |
| Random IV | A 96-bit random number; the number of messages under one key should stay far below 2³² (NIST requirement) |
| Rotate keys | Change keys regularly when the message volume is large, or use the nonce-misuse-resistant AES-GCM-SIV (RFC 8452) |

## 5. Parameters and limits

| Parameter | Value |
|---|---|
| Key | 128 / 192 / 256 bits |
| IV | 96 bits recommended |
| Tag | 128 bits recommended; minimum 96 bits; 32 / 64 bits allowed only in special cases |
| Maximum message length | 2³⁹ − 256 bits (about 64 GB), because the counter is 32 bits |
| Maximum AAD length | 2⁶⁴ − 1 bits |

PKCS#11's `CK_GCM_PARAMS` contains `pIv / ulIvLen`, `pAAD / ulAADLen` and `ulTagBits`; `C_Encrypt` outputs the ciphertext followed directly by the tag.

## 6. Interactive lab

The lab below breaks GCM into 12 steps: the first 8 are the encryptor (inputs, H, J₀, keystream, XOR, GHASH input, GHASH, tag), steps 9–11 are the decryptor (receive, verify, decrypt), and step 12 shows the consequences of IV reuse. In the 256-byte data block on the right, each row is one 16-byte block.

Things to try:

- "Ciphertext changed": the tag doesn't match in step 10 and step 11 outputs no plaintext; for comparison it shows the "pay 900 to alice" you'd get by decrypting without verifying
- "AAD changed": the AAD isn't encrypted, but changing it still makes verification fail
- "Random" IV: the ciphertext and tag all change
- Step 12: encrypt a second message with the same IV; knowing the first plaintext recovers the second
- "Example → GCM spec Test Case 4": the ciphertext should start with `42831ec2…` and the tag should be `5bc94fbc3221a5db94fae95ae7121a47`

The lab's interface is currently in Chinese.

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-gcm-lab.html" title="AES_GCM lab" loading="lazy"></iframe>
<p><a href="/crypto/aes-gcm-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 7. Three modes compared

| | [ECB](../aes-ecb/) | [CBC](../aes-cbc/) | GCM |
|---|---|---|---|
| Same plaintext block → same ciphertext block | Yes | No | No |
| Padding | Needed | Needed | Not needed |
| IV / nonce | Not needed | Unpredictable | Unique (must never repeat) |
| Parallel encryption | Yes | No | Yes |
| Parallel decryption | Yes | Yes | Yes |
| Uses the AES inverse | Yes | Yes | No |
| Integrity protection | None | None | Yes (128-bit tag) |
| Typical attacks | Pattern leakage, cut-and-splice | Bit flipping, padding oracle | IV reuse |
| PKCS#11 | `CKM_AES_ECB` | `CKM_AES_CBC(_PAD)` | `CKM_AES_GCM` |

## References

- [NIST SP 800-38D — Recommendation for Block Cipher Modes of Operation: GCM and GMAC](https://csrc.nist.gov/pubs/sp/800/38/d/final)
- D. McGrew, J. Viega. *The Galois/Counter Mode of Operation (GCM)*, including Test Cases 1–18
- A. Joux. *Authentication Failures in NIST version of GCM* (the forbidden attack), 2006
- [RFC 5116 — An Interface and Algorithms for Authenticated Encryption](https://www.rfc-editor.org/rfc/rfc5116)
- [RFC 8452 — AES-GCM-SIV: Nonce Misuse-Resistant Authenticated Encryption](https://www.rfc-editor.org/rfc/rfc8452)
