---
title: "MGF1"
weight: 6
date: 2026-11-30
description: "The MGF1 mask generation function: stretching a short seed into a mask of any length in counter mode. Definition, a block-by-block worked example, how OAEP and PSS use it, the avalanche effect and common parameter pitfalls. With an interactive lab."
---

# MGF1 (Mask Generation Function)

> **MGF1** is the mask generation function defined by PKCS#1; the specification is [RFC 8017 Appendix B.2.1](https://www.rfc-editor.org/rfc/rfc8017#appendix-B.2.1). It is a core building block of [RSA-PKCS-OAEP](../rsa-oaep/) and [SHA1_RSA_PKCS_PSS](../rsa-pss/): G and H in the OAEP diagram and the MGF box in PSS are all MGF1. In PKCS#11 it is selected with constants such as `CKG_MGF1_SHA1` and `CKG_MGF1_SHA256`; in OpenSSL it corresponds to the `rsa_mgf1_md` parameter.

## 1. Why MGF1 is needed

A hash function's output has a fixed length (20 bytes for SHA-1, 32 bytes for SHA-256), but padding schemes need masks of many different lengths. OAEP with RSA-2048, for example, has to cover a 235-byte DB. MGF1 solves exactly this:

- **Input**: a short seed, a hash function and the required length maskLen;
- **Output**: maskLen bytes of mask that look completely random;
- **Deterministic**: the same seed always gives the same mask, so a receiver who has the seed can recompute the mask; XORing twice restores the data.

## 2. Definition

```text
MGF1(mgfSeed, maskLen), using hash function Hash (output hLen bytes)

1. If maskLen > 2³² · hLen, error "mask too long"
2. T = empty string
3. For counter = 0, 1, …, ⌈maskLen / hLen⌉ − 1:
       C = I2OSP(counter, 4)          4-byte big-endian integer, e.g. 00000000, 00000001
       T = T ‖ Hash(mgfSeed ‖ C)
4. Output the first maskLen bytes of T
```

This is **counter mode**: the inputs of the blocks differ only in the trailing 4-byte counter, but thanks to the hash function's avalanche effect the outputs of the blocks are unrelated to each other.

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:620px;height:auto" viewBox="0 0 620 200" role="img" aria-label="MGF1 counter mode diagram" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ma" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="10" y="10" width="130" height="30" rx="3" fill="#b9e5c6"/><rect x="140" y="10" width="40" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="220" y="10" width="130" height="30" rx="3" fill="#b9e5c6"/><rect x="350" y="10" width="40" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="450" y="10" width="120" height="30" rx="3" fill="#b9e5c6"/><rect x="570" y="10" width="40" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="30" y="130" width="160" height="30" rx="3" fill="#b7d3f3"/><rect x="190" y="130" width="160" height="30" rx="3" fill="#f5d17f"/>
    <rect x="350" y="130" width="60" height="30" rx="3" fill="#f8fafa"/><rect x="410" y="130" width="120" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="530" y="130" width="60" height="30" rx="3" fill="#e1e8ea"/>
  </g>
  <g fill="#10201f" font-size="12" text-anchor="middle">
    <text x="75" y="30">seed</text><text x="160" y="30">0</text>
    <text x="285" y="30">seed</text><text x="370" y="30">1</text>
    <text x="510" y="30">seed</text><text x="590" y="30">n−1</text>
    <text x="110" y="150">T₀</text><text x="270" y="150">T₁</text><text x="380" y="150">…</text><text x="470" y="150">Tₙ₋₁</text>
    <text x="560" y="150">cut</text>
  </g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M95 40V62" marker-end="url(#ma)"/><path d="M305 40V62" marker-end="url(#ma)"/><path d="M530 40V62" marker-end="url(#ma)"/>
    <path d="M95 98V128" marker-end="url(#ma)"/><path d="M305 98V112H270V128" marker-end="url(#ma)"/><path d="M530 98V112H470V128" marker-end="url(#ma)"/>
  </g>
  <g fill="#f8dcd8" stroke="#b3261e"><circle cx="95" cy="80" r="18"/><circle cx="305" cy="80" r="18"/><circle cx="530" cy="80" r="18"/></g>
  <g fill="#10201f" font-size="11" text-anchor="middle"><text x="95" y="84">Hash</text><text x="305" y="84">Hash</text><text x="530" y="84">Hash</text></g>
  <text x="420" y="84" fill="#4a5b5c" font-size="14" text-anchor="middle">…</text>
  <text x="310" y="188" fill="#4a5b5c" font-size="11" text-anchor="middle">mask = first maskLen bytes of (T₀ ‖ T₁ ‖ … ‖ Tₙ₋₁)</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">MGF1 counter mode: the same seed is followed by a 4-byte counter, each block is hashed, and the results are concatenated and truncated</figcaption>
</figure>

## 3. A complete example

seed = `"hello"` (68 65 6c 6c 6f), Hash = SHA-1, maskLen = 50 bytes. That needs ⌈50 / 20⌉ = 3 blocks:

| counter | Input | Output (20 bytes) |
|---|---|---|
| 0 | `68656c6c6f` ‖ `00000000` | `4c0af1f9eb7489fcd78f404698d3dd46b012cd92` |
| 1 | `68656c6c6f` ‖ `00000001` | `98cd87fb6e649ce26e333f73b33c8dc8d2534408` |
| 2 | `68656c6c6f` ‖ `00000002` | `25f12a88e9f2556292d8`~~`0a1528b71f09be04fd29`~~ |

Concatenating gives 60 bytes; dropping the last 10 gives the 50-byte mask:

```text
4c0af1f9eb7489fcd78f404698d3dd46b012cd92
98cd87fb6e649ce26e333f73b33c8dc8d2534408
25f12a88e9f2556292d8
```

Change the seed to `"hellp"` (one letter different) and **all** 50 bytes change: 194 of the 400 bits differ (about 49%).

## 4. How OAEP and PSS use it

| Scheme | Call | Purpose |
|---|---|---|
| G in the [OAEP](../rsa-oaep/) diagram | `dbMask = MGF1(seed, k − hLen − 1)` | Covers DB (lHash ‖ PS ‖ 01 ‖ M) with the random seed |
| H in the [OAEP](../rsa-oaep/) diagram | `seedMask = MGF1(maskedDB, hLen)` | Covers the seed with maskedDB; the opposite direction: long input, short output |
| MGF in [PSS](../rsa-pss/) | `dbMask = MGF1(H, emLen − hLen − 1)` | Covers DB (PS ‖ 01 ‖ salt) with H, hiding the salt |

For RSA-2048, OAEP's G and PSS's MGF both stretch 20 bytes to 235 bytes (12 blocks with SHA-1), while OAEP's H compresses 235 bytes to 20 bytes and needs only 1 block.

## 5. Properties

- **Deterministic**: the same seed, hash and length always give the same result. This is what lets both sides recover the data.
- **Avalanche effect**: changing 1 bit of the seed flips about half the bits of the whole mask. In OAEP this means any change to the ciphertext scrambles the recovered seed and then the whole DB, so the lHash check is bound to fail.
- **Length limit**: the counter is 4 bytes, so there are at most 2³² blocks and maskLen ≤ 2³² · hLen. Real use never gets close.
- **Security comes from the hash function**: the security proofs treat MGF1 as a random oracle, so its strength depends on the hash it uses.
- **Not an encryption algorithm**: MGF1 has no key; anyone who knows the seed can compute the mask. It's only a component inside padding schemes and must not be used on its own as a stream cipher. The structurally similar KDF1/KDF2 (IEEE 1363, ANSI X9.63) are used for key derivation; they differ only in the counter's starting value and their purpose.

## 6. Common parameter pitfalls

OAEP and PSS both have **two** hash parameters: the scheme's own hash (lHash in OAEP; mHash and H in PSS) and the hash inside MGF1. They can differ, and different libraries have different defaults:

- OpenSSL: `rsa_oaep_md` and `rsa_mgf1_md` both default to SHA-1; if you set only `rsa_oaep_md:sha256`, MGF1 follows and uses SHA-256 as well.
- Java (SunJCE) `RSA/ECB/OAEPWithSHA-256AndMGF1Padding`: the OAEP hash is SHA-256, but **MGF1 still defaults to SHA-1** unless you pass an `OAEPParameterSpec` explicitly.
- PKCS#11: `CK_RSA_PKCS_OAEP_PARAMS` and `CK_RSA_PKCS_PSS_PARAMS` each have separate `hashAlg` and `mgf` fields, which must be set separately.

When integrating systems, "OAEP with SHA-256, but one side uses SHA-1 for MGF1 and the other SHA-256" is one of the most common causes of decryption failure.

## 7. Interactive lab

The lab below breaks MGF1 into 8 steps: input, appending the counter, hashing each block, concatenating, truncating, and then its use as a mask and the avalanche effect. The diagram on the left **highlights where the current step is**; on the right, the 256-byte data block is coloured block by block in alternating colours, and the truncated part is dimmed.

Things to try:

- Set maskLen to 235 (the SHA-1 dbMask length in OAEP/PSS), then to 20 (OAEP's seedMask length)
- Switch to SHA-256: blocks become 32 bytes and the block count drops
- Step 8: change just 1 bit of the seed and nearly every byte of the mask changes

The lab's interface is currently in Chinese.

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/mgf1-lab.html" title="MGF1 lab" loading="lazy"></iframe>
<p><a href="/crypto/mgf1-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## References

- [RFC 8017 — PKCS #1 v2.2, Appendix B.2.1 MGF1](https://www.rfc-editor.org/rfc/rfc8017#appendix-B.2.1)
- IEEE Std 1363a-2004, KDF1 / KDF2
- [Oracle Java documentation: OAEPParameterSpec](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/javax/crypto/spec/OAEPParameterSpec.html)
