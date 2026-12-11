---
title: "RSA-PKCS-OAEP"
weight: 3
date: 2026-11-27
description: "OAEP, Optimal Asymmetric Encryption Padding: the two-round Feistel diagram, the RFC 8017 encoding and decoding steps, and a step-by-step interactive lab."
---


# RSA-PKCS-OAEP

> **OAEP** (Optimal Asymmetric Encryption Padding) was proposed by Bellare and Rogaway in 1994 and later adopted in PKCS#1 v2 (the current version is [RFC 8017](https://www.rfc-editor.org/rfc/rfc8017#section-7.1)). In PKCS#11 it is the `CKM_RSA_PKCS_OAEP` mechanism; in OpenSSL it is `rsa_padding_mode:oaep`.

## 1. Why RSA needs padding

"Textbook RSA", which computes `c = mᵉ mod n` directly, has three fatal problems:

- **Deterministic**: the same plaintext always gives the same ciphertext. An attacker can encrypt a guessed plaintext and compare it with the intercepted ciphertext.
- **Malleable**: multiply the ciphertext by `sᵉ` and the decryption becomes `m·s`. An attacker can change the plaintext in a meaningful way without knowing it.
- **Small plaintext**: if `m` is small and `e = 3`, `mᵉ < n` can happen, and a cube root recovers the plaintext.

Before encrypting, OAEP applies a **reversible encoding that includes randomness**: a random seed fixes the determinism, and redundant structure (lHash, PS, 01) lets the decrypting side detect any tampering.

## 2. Diagram

At the heart of OAEP is a **two-round Feistel network**. G and H are hash functions that "stretch or compress any input to a given length":

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:360px;height:auto" viewBox="0 0 320 300" role="img" aria-label="OAEP diagram: m with 000 and the random number r pass through two XOR rounds with G and H to give X and Y" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="oa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M85 54V72H186V54M118 72V99" marker-end="url(#oa)"/>
    <path d="M270 54V181" marker-end="url(#oa)"/>
    <path d="M270 110H217" marker-end="url(#oa)"/>
    <path d="M183 110H128" marker-end="url(#oa)"/>
    <path d="M118 120V249" marker-end="url(#oa)"/>
    <path d="M118 190H183" marker-end="url(#oa)"/>
    <path d="M217 190H260" marker-end="url(#oa)"/>
    <path d="M270 199V249" marker-end="url(#oa)"/>
    <path d="M112 90l12-8M264 86l12-8M112 232l12-8M264 232l12-8" stroke-width="1"/>
  </g>
  <circle cx="270" cy="110" r="3" fill="#4a5b5c"/><circle cx="118" cy="190" r="3" fill="#4a5b5c"/>
  <rect x="20" y="20" width="130" height="34" rx="3" fill="#b7d3f3" stroke="#c3cfd1"/>
  <rect x="156" y="20" width="60" height="34" rx="3" fill="#b9e5c6" stroke="#c3cfd1"/>
  <rect x="240" y="20" width="60" height="34" rx="3" fill="#f5d17f" stroke="#c3cfd1"/>
  <rect x="20" y="250" width="196" height="34" rx="3" fill="#b7d3f3" stroke="#c3cfd1"/>
  <rect x="240" y="250" width="60" height="34" rx="3" fill="#f5d17f" stroke="#c3cfd1"/>
  <g fill="#10201f" font-size="14" text-anchor="middle">
    <text x="85" y="42">m</text><text x="186" y="42">000</text><text x="270" y="42">r</text>
    <text x="118" y="272">X</text><text x="270" y="272">Y</text>
  </g>
  <g fill="#4a5b5c" font-size="10">
    <text x="20" y="67">n−k₀−k₁</text><text x="196" y="67">k₁</text><text x="281" y="88">k₀</text>
    <text x="78" y="234">n−k₀</text><text x="281" y="234">k₀</text>
  </g>
  <circle cx="118" cy="110" r="9" fill="#f2b5b0" stroke="#b3261e"/><path d="M109 110h18M118 101v18" stroke="#b3261e"/>
  <circle cx="270" cy="190" r="9" fill="#f2b5b0" stroke="#b3261e"/><path d="M261 190h18M270 181v18" stroke="#b3261e"/>
  <circle cx="200" cy="110" r="16" fill="#f8dcd8" stroke="#b3261e"/><text x="200" y="115" text-anchor="middle" font-size="14" fill="#10201f">G</text>
  <circle cx="200" cy="190" r="16" fill="#f8dcd8" stroke="#b3261e"/><text x="200" y="195" text-anchor="middle" font-size="14" fill="#10201f">H</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">The classic OAEP diagram (Wikipedia notation): X = (m‖0^k₁) ⊕ G(r), Y = r ⊕ H(X)</figcaption>
</figure>

Encryption:

```text
X = (m ‖ 00…0) ⊕ G(r)      round 1: hide the message under a mask generated from the random r
Y = r ⊕ H(X)                round 2: hide the random number under a mask generated from X
Output X ‖ Y, then apply RSA
```

Decryption runs the two rounds in reverse: first `r = Y ⊕ H(X)`, then `m‖00…0 = X ⊕ G(r)`, and finally check that the k₁ trailing zeros are still there. **If any bit of X or Y has changed, r comes out wrong, all of G(r) is wrong with it, and the redundant zeros are almost certain to fail**. That's how OAEP detects tampering.

### Wikipedia notation versus RFC 8017

Real implementations use the RFC 8017 version, which has the same structure with different names and details:

| Wikipedia diagram | RFC 8017 / PKCS#1 v2.2 | Notes |
|---|---|---|
| `m` | `M` | Plaintext |
| `000…` (k₁ zeros) | `lHash ‖ PS ‖ 01` | The redundancy. lHash = Hash(label), PS is a run of 00 bytes, 01 is the separator |
| `m ‖ 000…` | `DB` | Data Block, length k − hLen − 1 |
| `r` (k₀ bits) | `seed` (hLen bytes) | The random value, as long as the hash output |
| `G` | `MGF1(seed, len(DB))` | Stretches seed into a mask as long as DB |
| `H` | `MGF1(maskedDB, hLen)` | Compresses maskedDB into a mask as long as seed |
| `X` | `maskedDB` | |
| `Y` | `maskedSeed` | |
| `X ‖ Y` | `EM = 00 ‖ maskedSeed ‖ maskedDB` | Note that Y comes first; the leading 00 keeps EM < n |

## 3. Encryption: EME-OAEP encoding (RFC 8017 §7.1.1)

For RSA-2048 (k = 256 bytes) with SHA-1 (hLen = 20):

```text
1. lHash = Hash(L)                       L is the label, empty by default
2. PS    = (k − mLen − 2·hLen − 2) bytes of 00
3. DB    = lHash ‖ PS ‖ 01 ‖ M           length k − hLen − 1 = 235
4. seed  = hLen random bytes             20 bytes
5. dbMask     = MGF1(seed, k − hLen − 1)  → G
6. maskedDB   = DB ⊕ dbMask
7. seedMask   = MGF1(maskedDB, hLen)      → H
8. maskedSeed = seed ⊕ seedMask
9. EM = 00 ‖ maskedSeed ‖ maskedDB        256 bytes
10. c = EM^e mod n                        RSA public-key operation
```

**[MGF1](../mgf1/)** itself is simple: `Hash(input ‖ 00000000) ‖ Hash(input ‖ 00000001) ‖ …`, concatenated until long enough and then truncated.

## 4. Decryption and checks (RFC 8017 §7.1.2)

```text
11. EM = c^d mod n                        private-key operation, usually sped up with CRT
12. Split EM = Y ‖ maskedSeed ‖ maskedDB
    seed = maskedSeed ⊕ MGF1(maskedDB, hLen)
13. DB   = maskedDB ⊕ MGF1(seed, k − hLen − 1)
14. Check: Y == 00?  DB starts with Hash(L)?  01 after PS?
15. All passed → output M after the 01; anything failed → return a single generic "decryption error"
```

The single generic error in step 15 is critical: if an implementation gives different errors or timings for "first byte isn't 00" and "lHash is wrong", an attacker can exploit the difference to recover the plaintext bit by bit (Manger's attack, 2001).

## 5. Length limit

The plaintext can be at most `k − 2·hLen − 2` bytes:

| Key | OAEP hash | Longest plaintext |
|---|---|---|
| RSA-2048 | SHA-1 | 214 bytes |
| RSA-2048 | SHA-256 | 190 bytes |
| RSA-3072 | SHA-256 | 318 bytes |
| RSA-4096 | SHA-256 | 446 bytes |

So OAEP is only used to encrypt **short data**. The typical use is encrypting a symmetric key (hybrid encryption), leaving the bulk data to AES-GCM.

## 6. Interactive lab

The lab below walks through the 15 steps above one by one. The diagram on the left **highlights where the current step is**: during encryption the data flows down; during decryption every vertical line is reversed while the horizontal G and H lines keep their direction — which is exactly why a Feistel structure is reversible. The middle shows the live state of a 256-byte data block, and the right side shows the step's formula and real values.

Things to try:

- Change the seed: the same plaintext gives a completely different ciphertext (the randomness comes from the seed)
- "1 bit of the ciphertext changed": see how a single bit turns seed and DB into garbage, failing at step 12
- "Different label on the decrypting side": seed and DB are both recovered correctly, yet the lHash check in step 14 fails

The lab's interface is currently in Chinese.

<iframe id="oaep-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/oaep-lab.html" title="OAEP lab" loading="lazy"></iframe>
<p><a href="/crypto/oaep-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'oaep-lab:height') return;
    document.getElementById('oaep-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 7. Security notes

- **Always use OAEP in new systems, never PKCS#1 v1.5 encryption padding**: v1.5 was broken in 1998 by Bleichenbacher's "million message attack", and variants keep appearing (ROBOT and others).
- **A failed decryption must produce one kind of error with one timing**, otherwise Manger's attack applies.
- **Both sides must use exactly the same parameters**: OAEP hash, MGF1 hash and label. Any difference makes decryption fail. Libraries have different defaults (OpenSSL defaults to SHA-1, many others to SHA-256), and this is the most common mistake when connecting different systems.
- SHA-1 as the OAEP hash is still secure today (OAEP doesn't rely on collision resistance), but new designs should simply use SHA-256.
- The RSA key in the lab is a public demo key, for teaching only.

## References

- [RFC 8017 — PKCS #1 v2.2, §7.1 RSAES-OAEP](https://www.rfc-editor.org/rfc/rfc8017#section-7.1)
- [Wikipedia: Optimal asymmetric encryption padding](https://en.wikipedia.org/wiki/Optimal_asymmetric_encryption_padding)
- M. Bellare, P. Rogaway. *Optimal Asymmetric Encryption — How to Encrypt with RSA*. EUROCRYPT 1994
- J. Manger. *A Chosen Ciphertext Attack on RSA OAEP as Standardized in PKCS #1 v2.0*. CRYPTO 2001
