---
title: "RSA_PKCS"
weight: 2
date: 2026-11-30
description: "PKCS#1 v1.5 encryption padding: encoding and checking 00 02 ‖ PS ‖ 00 ‖ M, the encryption and signature block types, and Bleichenbacher's padding oracle attack. With an interactive lab."
---

# RSA_PKCS (PKCS#1 v1.5)

> **RSA_PKCS** means PKCS#1 v1.5 padding; its formal name is RSAES-PKCS1-v1_5 ([RFC 8017 §7.2](https://www.rfc-editor.org/rfc/rfc8017#section-7.2)). In PKCS#11 it is the `CKM_RSA_PKCS` mechanism; in OpenSSL it is `RSA_PKCS1_PADDING`. It adds randomness and a fixed format on top of [raw RSA](../rsa-x509/), and was the most common way to encrypt with RSA before TLS 1.3.

## 1. Why pad at all

[Raw RSA](../rsa-x509/) is deterministic: the same plaintext always gives the same ciphertext, and a short plaintext can even be recovered by taking a root. The v1.5 idea is straightforward: **fill the space in front of the plaintext with random bytes**, so the input is different every time and the integer m is large (the top byte is followed immediately by non-zero random data).

## 2. Encoding

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:560px;height:auto" viewBox="0 0 560 120" role="img" aria-label="Byte layout of EM = 00 02 PS 00 M" font-family="ui-monospace, Menlo, Consolas, monospace">
  <g stroke="#c3cfd1">
    <rect x="10" y="30" width="40" height="40" fill="#f8fafa"/>
    <rect x="50" y="30" width="40" height="40" fill="#b7d3f3"/>
    <rect x="90" y="30" width="250" height="40" fill="#f5d17f"/>
    <rect x="340" y="30" width="40" height="40" fill="#f4bed3"/>
    <rect x="380" y="30" width="170" height="40" fill="#b9e5c6"/>
  </g>
  <g fill="#10201f" font-size="14" text-anchor="middle">
    <text x="30" y="55">00</text><text x="70" y="55">02</text>
    <text x="215" y="55">PS: non-zero random</text><text x="360" y="55">00</text><text x="465" y="55">M</text>
  </g>
  <g fill="#4a5b5c" font-size="11" text-anchor="middle">
    <text x="30" y="20">1 B</text><text x="70" y="20">1 B</text><text x="215" y="20">k − mLen − 3 bytes (≥ 8)</text>
    <text x="360" y="20">1 B</text><text x="465" y="20">mLen bytes</text>
    <text x="30" y="90">EM&lt;n</text><text x="70" y="90">block type</text><text x="215" y="90">the only source of randomness</text>
    <text x="360" y="90">separator</text><text x="465" y="90">plaintext</text>
  </g>
  <text x="280" y="112" fill="#4a5b5c" font-size="11" text-anchor="middle">EM is k bytes in total (256 bytes for RSA-2048)</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">PKCS#1 v1.5 encryption block: EM = 00 ‖ 02 ‖ PS ‖ 00 ‖ M</figcaption>
</figure>

| Field | Length | Purpose |
|---|---|---|
| `00` | 1 byte | Keeps the integer value of EM below n |
| `02` | 1 byte | Block type; 02 means encryption |
| `PS` | k − mLen − 3 bytes, at least 8 | Non-zero random bytes that provide the randomness; non-zero so they can't be confused with the separator |
| `00` | 1 byte | Separator; the first 00 after PS marks the start of M |
| `M` | mLen bytes | The plaintext |

## 3. Encryption (RFC 8017 §7.2.1)

For RSA-2048 (k = 256 bytes):

```text
1. Check mLen ≤ k − 11                     at most 245 bytes
2. PS = k − mLen − 3 non-zero random bytes   any 00 is discarded and redrawn
3. EM = 00 ‖ 02 ‖ PS ‖ 00 ‖ M              256 bytes
4. c  = EM^e mod n                         RSA public-key operation
```

## 4. Decryption and checks (RFC 8017 §7.2.2)

```text
5. EM = c^d mod n                         private-key operation, usually sped up with CRT
6. Check EM[0] == 00 and EM[1] == 02
7. Find the first 00 from EM[2] on; the PS before it must be ≥ 8 bytes
8. All passed → output M after the separator; anything failed → return a single generic "decryption error"
```

The v1.5 check only looks at the **format**: there's no hash and no mask. For a random 256-byte value, roughly one in 65,536 starts with `00 02`, and many of those also contain a valid separator. That is what the attack below is built on.

## 5. Two block types: encryption and signatures

The same PKCS#1 v1.5 format is also used for signatures, just with a different block type and padding bytes:

| | Encryption (RSAES-PKCS1-v1_5) | Signature (RSASSA-PKCS1-v1_5) |
|---|---|---|
| Block type | `02` | `01` |
| PS | Random non-zero bytes | All `FF` |
| Data | Plaintext M | DigestInfo (hash algorithm OID + hash value) |
| Operation | Encrypt with public key, decrypt with private key | Sign with private key, verify with public key |
| Status | Vulnerable to Bleichenbacher; not recommended for new systems | Still widely used, secure when implemented correctly |

## 6. Bleichenbacher's attack (1998)

The biggest problem with v1.5 encryption: **whether the decrypting side reports "format error" — a single bit of information — is enough for an attacker to recover the plaintext**.

1. The attacker intercepts a ciphertext c and wants the corresponding m.
2. They pick a number s and send `c′ = c · sᵉ mod n`. Because RSA is multiplicatively homomorphic, the receiver decrypts `m·s mod n`.
3. The receiver answers "format OK" or "format error". If OK, the attacker knows `m·s mod n` starts with `00 02`, i.e. lies in `[2B, 3B)` (B = 2^(8(k−2))).
4. By trying different s and narrowing the possible range of m, after roughly **several hundred thousand to a few million queries** m is known exactly.

A server that answers "is the format right?" is called a **padding oracle**. It can be a different error code, a different TLS alert, or merely a difference in response time. The 2017 ROBOT research found the vulnerability still present in the TLS implementations of several major vendors.

**Defences:**

- **Use [RSA-PKCS-OAEP](../rsa-oaep/) in new systems.**
- If v1.5 compatibility is unavoidable: return a single kind of error with identical timing; the safer approach is **implicit rejection**, where a format error returns a pseudo-random plaintext derived from the ciphertext instead of an error.
- TLS 1.3 removed RSA key transport entirely.

## 7. Length limit

The plaintext can be at most `k − 11` bytes:

| Key | Longest plaintext |
|---|---|
| RSA-2048 | 245 bytes |
| RSA-3072 | 373 bytes |
| RSA-4096 | 501 bytes |

## 8. Interactive lab

The lab below walks through the 8 steps of v1.5. The diagram on the left **highlights where the current step is**, the right side shows the live state of a 256-byte data block, and below are the step's formula and real values.

Things to try:

- Step 2: every byte of PS is non-zero; "discarded 00s" shows how many times the random generator produced a 00 that was thrown away
- "Regenerate" the randomness: the same plaintext gives a completely different ciphertext
- "Attacker multiplies the ciphertext by 2ᵉ": the result is 2·EM, whose header becomes 00 04 or 00 05 and is rejected in step 6. That rejection is exactly the information the attacker needs
- "1 bit of the ciphertext changed": EM′ becomes garbage and almost always fails the header check

The lab's interface is currently in Chinese.

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/pkcs1-lab.html" title="RSA_PKCS lab" loading="lazy"></iframe>
<p><a href="/crypto/pkcs1-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 9. Compared with OAEP

| | RSA_PKCS (v1.5) | RSA-PKCS-OAEP |
|---|---|---|
| Randomness | PS (≥ 8 non-zero random bytes) | seed (hLen bytes) |
| Redundancy check | 00 02 header + 00 separator | lHash + 01 separator |
| Mask | None; M sits in the clear at the end of EM | Two rounds of MGF1 masking; M and seed fully mixed |
| Chance a random ciphertext passes the check | On the order of 2⁻¹⁶ | Negligible |
| Provably secure | No | Yes (IND-CCA2 in the random oracle model) |
| Longest plaintext for RSA-2048 | 245 bytes | 214 (SHA-1) / 190 (SHA-256) bytes |

## References

- [RFC 8017 — PKCS #1 v2.2, §7.2 RSAES-PKCS1-v1_5](https://www.rfc-editor.org/rfc/rfc8017#section-7.2)
- D. Bleichenbacher. *Chosen Ciphertext Attacks Against Protocols Based on the RSA Encryption Standard PKCS #1*. CRYPTO 1998
- H. Böck, J. Somorovsky, C. Young. *Return Of Bleichenbacher's Oracle Threat (ROBOT)*. USENIX Security 2018
- [draft-irtf-cfrg-rsa-guidance — Implementation Guidance for the PKCS #1 RSA Cryptography Specification](https://datatracker.ietf.org/doc/draft-irtf-cfrg-rsa-guidance/)
