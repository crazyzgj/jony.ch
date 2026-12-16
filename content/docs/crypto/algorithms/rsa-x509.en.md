---
title: "RSA_X_509"
aliases: ["/docs/crypto/rsa-x509/"]
weight: 1
date: 2026-11-30
description: "Raw RSA (textbook RSA): key generation, how c = mᵉ mod n works, and why it can't be used to encrypt directly — it is deterministic, malleable and can't detect tampering. With an interactive lab."
---

# RSA_X_509 (raw RSA)

> **RSA_X_509** is "raw RSA" with no padding at all, also called textbook RSA. In PKCS#11 it is the `CKM_RSA_X_509` mechanism; in OpenSSL it is `RSA_NO_PADDING`. It is the operation underneath [RSA_PKCS](../../algorithms/rsa-pkcs/) and [RSA-PKCS-OAEP](../../algorithms/rsa-oaep/): both of those schemes pad first and then do the modular exponentiation described here.

## 1. The mathematics of RSA

**Key generation:**

1. Choose two large primes `p` and `q` (1024 bits each for RSA-2048)
2. The modulus `n = p · q` is public
3. `φ(n) = (p − 1)(q − 1)`
4. Choose the public exponent `e`, usually `e = 65537`, with `gcd(e, φ(n)) = 1`
5. The private exponent `d = e⁻¹ mod φ(n)` is kept secret

The public key is `(n, e)` and the private key is `(n, d)`.

**Encryption and decryption:**

```text
Encrypt: c = mᵉ mod n
Decrypt: m = cᵈ mod n
```

This works because `e·d ≡ 1 (mod φ(n))`, so by Euler's theorem `(mᵉ)ᵈ = m^(e·d) ≡ m (mod n)`.

**A small example you can do by hand:**

| Parameter | Value |
|---|---|
| p, q | 61, 53 |
| n = p·q | 3233 |
| φ(n) = 60 × 52 | 3120 |
| e | 17 |
| d = 17⁻¹ mod 3120 | 2753 (17 × 2753 = 46801 = 15 × 3120 + 1) |
| Plaintext m | 65 |
| Ciphertext c = 65¹⁷ mod 3233 | 2790 |
| Decrypt 2790²⁷⁵³ mod 3233 | 65 |

## 2. Input format

The input to raw RSA is simply a **k-byte integer** (k is the modulus length, 256 bytes for RSA-2048):

- If the plaintext is shorter than k bytes, it is **padded on the left with 00**. Leading zeros don't change the integer's value.
- The integer must be **less than n**, otherwise it can't be recovered.
- The decrypted output is also k bytes. The receiver has to know the plaintext length in advance to strip the leading zeros; if the plaintext itself starts with 00, it can't be told apart from the padding.

```text
m = 00 00 … 00 ‖ M        k bytes, 0 ≤ m < n
c = mᵉ mod n              k bytes
```

## 3. Why it can't be used to encrypt data directly

| Problem | Explanation | Where to see it in the lab |
|---|---|---|
| **Deterministic** | There's no randomness, so the same plaintext always gives the same ciphertext. An attacker can guess a plaintext, encrypt it and compare with the intercepted ciphertext (for example a message that can only be "yes" or "no"). | "Encrypt again" in step 3 |
| **Malleable** | It is multiplicatively homomorphic: `(m₁·m₂)ᵉ = m₁ᵉ·m₂ᵉ`. If an attacker multiplies c by `sᵉ`, the receiver decrypts `s·m`, and no private key is needed. | The "attacker multiplies the ciphertext by 2ᵉ" option |
| **Can't detect tampering** | There's no format or redundancy to check; whatever comes out of decryption is returned. | The "1 bit of the ciphertext changed" option |
| **Small plaintext** | If `mᵉ < n` (for example e = 3 and a short m), the modular reduction never happens and taking the e-th root gives the plaintext. | — |
| **Broadcast attack** | If the same plaintext is sent to three people with e = 3, an attacker can combine the three ciphertexts with the Chinese Remainder Theorem and take a cube root (Håstad's attack). | — |

All of these are solved by **randomised padding**: [RSA_PKCS](../../algorithms/rsa-pkcs/) adds a random PS and a fixed format, and [RSA-PKCS-OAEP](../../algorithms/rsa-oaep/) goes further with a hash check and a two-round Feistel mask.

## 4. Legitimate uses

Raw RSA isn't useless; it's suitable as a **low-level primitive**:

- A higher layer does its own padding (OAEP, PSS, …) and then calls raw RSA for the modular exponentiation.
- **RSA-KEM**: pick a random integer r as long as n, send `rᵉ mod n`, and both sides derive a symmetric key from r with a KDF. Because r is already uniformly random, no padding is needed.

Data that an application has put together and that hasn't been randomly padded should never be handed straight to raw RSA.

## 5. Interactive lab

The lab below walks through the 5 steps of raw RSA. The diagram on the left **highlights where the current step is**, the right side shows the live state of a 256-byte data block, and below are the step's formula and real values.

Things to try:

- Step 3: "encrypt again" produces exactly the same ciphertext as the first time — deterministic encryption
- "Attacker multiplies the ciphertext by 2ᵉ": the receiver decrypts exactly 2·m, with no error at all
- "1 bit of the ciphertext changed": the output becomes 256 bytes of garbage, again with no error

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/en/x509-lab.html" title="RSA_X_509 lab" loading="lazy"></iframe>
<p><a href="/crypto/en/x509-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. The three RSA encryption methods compared

| | RSA_X_509 | RSA_PKCS (v1.5) | RSA-PKCS-OAEP |
|---|---|---|---|
| Randomness | None | PS (≥ 8 non-zero random bytes) | seed (hLen bytes) |
| Redundancy check | None | 00 02 header + 00 separator | lHash + 01 separator + Feistel mask |
| Detects tampering | No | Only an invalid format | Almost any change fails |
| Longest plaintext for RSA-2048 | 256 bytes (value < n) | 245 bytes | 214 (SHA-1) / 190 (SHA-256) bytes |
| Security | Must not be used on its own for encryption | Vulnerable to Bleichenbacher's attack; legacy compatibility only | Recommended |

## References

- [RFC 8017 — PKCS #1 v2.2, §5.1 RSAEP / RSADP](https://www.rfc-editor.org/rfc/rfc8017#section-5.1)
- R. Rivest, A. Shamir, L. Adleman. *A Method for Obtaining Digital Signatures and Public-Key Cryptosystems*. CACM 1978
- D. Boneh. *Twenty Years of Attacks on the RSA Cryptosystem*. Notices of the AMS, 1999
- [Wikipedia: RSA (cryptosystem)](https://en.wikipedia.org/wiki/RSA_(cryptosystem))
