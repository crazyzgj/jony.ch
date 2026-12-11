---
title: "DES3_ECB"
weight: 20
date: 2026-12-01
description: "3DES (TDEA) in ECB mode: DES's Feistel structure, the F function and S-boxes, subkey generation; why 3DES is encrypt-decrypt-encrypt, why there's no 2DES (meet-in-the-middle), two-key vs three-key, the Sweet32 problem with 64-bit blocks, and the retirement timeline. With an interactive lab."
---

# DES3_ECB

> **DES3_ECB** is 3DES (Triple DES, standard name TDEA) used in ECB mode, defined in [NIST SP 800-67](https://csrc.nist.gov/pubs/sp/800/67/r2/final); DES itself is defined in FIPS 46-3. In PKCS#11 it is the `CKM_DES3_ECB` mechanism, with key type `CKK_DES3` (24 bytes) or `CKK_DES2` (16 bytes); the mechanism itself does no padding. In OpenSSL it is `des-ede3-ecb` (three-key) and `des-ede-ecb` (two-key).

DES, the Data Encryption Standard published in 1977, dominated for over twenty years before AES arrived, and it is still widespread in payments (PIN encryption, EMV cards), older HSMs and legacy systems. Its 56-bit key has long been brute-forceable; 3DES extends its life by "doing DES three times".

## 1. DES: 16 Feistel rounds

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:620px;height:auto" viewBox="0 0 620 300" role="img" aria-label="One Feistel round of DES, and 3DES as encrypt-decrypt-encrypt" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="da" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="20" y="10" width="260" height="28" rx="3" fill="#e1e8ea"/>
    <rect x="20" y="60" width="100" height="28" rx="3" fill="#ffffff"/><rect x="180" y="60" width="100" height="28" rx="3" fill="#ffffff"/>
    <rect x="180" y="110" width="100" height="28" rx="3" fill="#b7d3f3"/>
    <rect x="20" y="190" width="100" height="28" rx="3" fill="#ffffff"/><rect x="180" y="190" width="100" height="28" rx="3" fill="#ffffff"/>
    <rect x="20" y="258" width="260" height="28" rx="3" fill="#e1e8ea"/>
    <rect x="430" y="10" width="140" height="28" rx="3" fill="#b9e5c6"/>
    <rect x="430" y="64" width="140" height="28" rx="14" fill="#e1e8ea"/><rect x="430" y="118" width="140" height="28" rx="14" fill="#e1e8ea"/><rect x="430" y="172" width="140" height="28" rx="14" fill="#e1e8ea"/>
    <rect x="430" y="226" width="140" height="28" rx="3" fill="#10201f"/>
  </g>
  <g font-size="12" text-anchor="middle" fill="#10201f">
    <text x="150" y="28">IP initial permutation</text>
    <text x="70" y="78">Lᵢ₋₁</text><text x="230" y="78">Rᵢ₋₁</text><text x="230" y="128">F(R, kᵢ)</text>
    <text x="70" y="208">Lᵢ</text><text x="230" y="208">Rᵢ</text><text x="150" y="276">swap + IP⁻¹</text>
    <text x="500" y="28">Plaintext (8 B)</text>
    <text x="500" y="82">E_K1 encrypt</text><text x="500" y="136">D_K2 decrypt</text><text x="500" y="190">E_K3 encrypt</text>
  </g>
  <text x="500" y="244" font-size="12" text-anchor="middle" fill="#edf1f2">Ciphertext</text>
  <g font-size="11" fill="#4a5b5c"><text x="150" y="245" text-anchor="middle">× 16 rounds</text><text x="500" y="290" text-anchor="middle">3DES: each box is a full DES</text></g>
  <g stroke="#4a5b5c" stroke-width="1.3" fill="none">
    <path d="M70 38V58" marker-end="url(#da)"/><path d="M230 38V58" marker-end="url(#da)"/>
    <path d="M215 88V108" marker-end="url(#da)"/>
    <path d="M70 88V113" marker-end="url(#da)"/><path d="M180 124H82" marker-end="url(#da)"/>
    <path d="M70 136V150L230 172V188" marker-end="url(#da)"/>
    <path d="M260 88V96H292V156L70 172V188" marker-end="url(#da)"/>
    <path d="M70 218V256" marker-end="url(#da)"/><path d="M230 218V256" marker-end="url(#da)"/>
    <path d="M500 38V62" marker-end="url(#da)"/><path d="M500 92V116" marker-end="url(#da)"/><path d="M500 146V170" marker-end="url(#da)"/><path d="M500 200V224" marker-end="url(#da)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="70" cy="124" r="11"/></g>
  <path d="M59 124h22M70 113v22" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">Left: one DES Feistel round, Lᵢ = Rᵢ₋₁, Rᵢ = Lᵢ₋₁ ⊕ F(Rᵢ₋₁, kᵢ). Right: 3DES runs the whole of DES three times</figcaption>
</figure>

DES has a **64-bit (8-byte)** block and a 64-bit key, of which the lowest bit of each byte is an odd parity bit, so only **56 bits** are actually used.

```text
L₀‖R₀ = IP(P)
Round i: Lᵢ = Rᵢ₋₁, Rᵢ = Lᵢ₋₁ ⊕ F(Rᵢ₋₁, kᵢ) (i = 1 … 16)
C = IP⁻¹(R₁₆ ‖ L₁₆)
```

The **F function** mixes the 32-bit R with a 48-bit subkey and outputs 32 bits:

1. **E expansion**: 32 → 48 bits. Each group of 4 bits borrows 1 bit from each neighbouring group to become 6 bits.
2. **XOR with the subkey**: 48 bits.
3. **S-boxes**: split into 8 groups of 6 bits, each looked up in S₁…S₈. Bits 1 and 6 of each group select the row (0–3), the middle 4 bits select the column (0–15), and each outputs 4 bits, 32 bits in total. The S-boxes are the only non-linear part of DES, and were designed to resist differential cryptanalysis (something the public academic world only discovered in 1990).
4. **P permutation**: shuffles the 32 bit positions so that each S-box's output feeds different S-boxes in the next round.

**Subkeys**: PC-1 selects 56 bits from the 64-bit key (dropping the parity bits) and splits them into two 28-bit halves, C and D. Each round rotates both left by 1 or 2 bits (28 bits over 16 rounds, exactly one full turn), and PC-2 then selects 48 bits as the subkey kᵢ.

**Why the Feistel structure helps**: the F function doesn't have to be invertible. Decryption uses exactly the same structure with the subkeys applied in reverse, k₁₆ down to k₁, undoing one round at a time. So DES encryption and decryption are the same circuit, unlike AES, which needs separate inverse operations (InvSubBytes, InvMixColumns).

## 2. 3DES: why "encrypt-decrypt-encrypt"

```text
Encrypt: C = E_K3( D_K2( E_K1(P) ) )
Decrypt: P = D_K1( E_K2( D_K3(C) ) )
```

**Why is the middle step a decryption?** For backward compatibility. With K1 = K2 = K3 the first two steps cancel out and 3DES falls back to single DES, so devices supporting 3DES can interoperate with older devices that only support DES. In the lab's "K1 = K2 = K3" example, the 3DES output is exactly the same as single DES.

**Why not just do it twice (2DES)?** Because of the **meet-in-the-middle attack**. For `C = E_K2(E_K1(P))`, once an attacker has one plaintext-ciphertext pair:

1. Compute E_K1(P) for all 2⁵⁶ values of K1 and store them in a table;
2. Compute D_K2(C) for all 2⁵⁶ values of K2 and look each up in the table;
3. Every match (K1, K2) is a candidate key.

That's about 2⁵⁷ operations in total, only one bit more than single DES. The same attack against triple DES needs at least 2¹¹² operations, which is why the effective strength of three-key 3DES is **112 bits**, not 168.

| Keying option | Key length | Nominal length | Security strength per NIST | PKCS#11 |
|---|---|---|---|---|
| Three-key (K1, K2, K3 all different) | 24 bytes | 168 bits | 112 bits | `CKK_DES3` |
| Two-key (K3 = K1) | 16 bytes | 112 bits | 80 bits (no longer allowed) | `CKK_DES2` |
| One-key (K1 = K2 = K3) | 8 bytes | 56 bits | Same as single DES | `CKK_DES` |

DES also has 4 **weak keys** (such as `0101010101010101`), with which encrypting twice gives back the plaintext, and 6 pairs of semi-weak keys. Proper key generation excludes them.

## 3. ECB mode

`CKM_DES3_ECB` encrypts each 8-byte block independently with the same 3DES key, and has exactly the same problem as [AES_ECB](../aes-ecb/): **identical plaintext blocks give identical ciphertext blocks**. And since a DES block is only 8 bytes, repeats are even more likely: an 8-byte field, a run of spaces or all-zero data are exposed directly.

In the DES era, ECB's main legitimate use was encrypting single blocks of random data, for example:

- Wrapping another DES key with a key-encryption key (KEK);
- A PIN block in the financial industry (ISO 9564) is itself one 8-byte block;
- Computing a key check value (KCV): ECB-encrypt an 8-byte all-zero block with the key and take the first 3 bytes.

To encrypt multiple blocks of data, use another mode such as CBC, or switch to AES.

## 4. The problem with 64-bit blocks, and retirement

Even if three-key 3DES has a long enough key, **the 64-bit block** itself is no longer enough. By the birthday paradox, after about 2³² blocks (32 GB) under the same key, two identical ciphertext blocks are likely to appear; in CBC mode that leaks the XOR of the corresponding two plaintext blocks. The 2016 **Sweet32** attack used this to recover cookies from long-running HTTPS (3DES-CBC) connections.

NIST's timeline:

- SP 800-67 Rev.2 (2017): a single 3DES key may encrypt at most **2²⁰ blocks** (8 MB);
- Two-key 3DES has not been allowed for encryption since 2015;
- SP 800-131A Rev.2: **after the end of 2023, 3DES is no longer allowed for encryption**, only for decrypting legacy data.

New systems should use [AES](../aes-ecb/).

## 5. Interactive lab

The lab below breaks DES3_ECB into 12 steps: the first 8 are DES encrypting one block (split into blocks, key, subkeys, IP, F function, Feistel, 16 rounds, IP⁻¹), i.e. the first 3DES stage E_K1; step 9 runs DES three times; steps 10–11 are ECB mode; and step 12 is decryption. Each row of the 256-byte data block on the right is 2 DES blocks.

Things to try:

- Step 5: see every intermediate value inside the F function — E expansion, XOR, the 8 S-box lookups and the P permutation
- Step 11: "ATTACK!!" appears 3 times in the default plaintext, and the ciphertext has C₀ = C₂ = C₃
- "Example → NIST SP 800-67": plaintext "The qufck brown fox jump", ciphertext should be `a826fd8ce53b855f cce21c8112256fe6 68d5c05dd9b6b900`
- "Example → K1 = K2 = K3": uses the classic DES teaching example (key `133457799bbcdff1`, plaintext `0123456789abcdef`); the E_K1 result in step 8 is `85e813540f0ab405`, and the 3DES result in step 9 is exactly the same
- "Example → two-key": a 16-byte key, with K3 automatically equal to K1

The lab's interface is currently in Chinese.

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/des3-ecb-lab.html" title="DES3_ECB lab" loading="lazy"></iframe>
<p><a href="/crypto/des3-ecb-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. Compared with AES

| | DES | 3DES | AES |
|---|---|---|---|
| Block size | 64 bits | 64 bits | 128 bits |
| Key length | 56 bits | 112 / 168 bits | 128 / 192 / 256 bits |
| Effective security strength | 56 bits (brute-forceable) | 80 / 112 bits | 128 bits or more |
| Structure | 16-round Feistel | 3 × 16-round Feistel | 10–14-round SPN |
| Decryption | Same structure, subkeys reversed | Same | Needs inverse operations |
| Relative speed | Slow | Very slow (3× DES) | Fast (AES-NI hardware instructions) |
| Status | Broken | Banned for encryption after 2023 | Recommended |
| PKCS#11 ECB mechanism | `CKM_DES_ECB` | `CKM_DES3_ECB` | `CKM_AES_ECB` |

## References

- [NIST SP 800-67 Rev.2 — Recommendation for the Triple Data Encryption Algorithm (TDEA) Block Cipher](https://csrc.nist.gov/pubs/sp/800/67/r2/final) (includes a three-key example)
- FIPS 46-3 — Data Encryption Standard (DES) (withdrawn)
- [NIST SP 800-131A Rev.2 — Transitioning the Use of Cryptographic Algorithms and Key Lengths](https://csrc.nist.gov/pubs/sp/800/131/a/r2/final)
- K. Bhargavan, G. Leurent. *On the Practical (In-)Security of 64-bit Block Ciphers* (Sweet32), ACM CCS 2016
- W. Diffie, M. Hellman. *Exhaustive Cryptanalysis of the NBS Data Encryption Standard*, 1977
