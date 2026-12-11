---
title: "SHA1_RSA_PKCS_PSS"
weight: 5
date: 2026-11-30
description: "RSA-PSS probabilistic signatures: signing with the private key and verifying with the public key, EMSA-PSS encoding (mHash, salt, M′, MGF1 mask, the bc trailer byte), the verification steps and SHA-1 security notes. With an interactive lab."
---

# SHA1_RSA_PKCS_PSS (RSA-PSS signature)

> **SHA1_RSA_PKCS_PSS** is an RSA-PSS signature using the SHA-1 hash. The formal name is RSASSA-PSS ([RFC 8017 §8.1](https://www.rfc-editor.org/rfc/rfc8017#section-8.1)), and the encoding method is EMSA-PSS ([§9.1](https://www.rfc-editor.org/rfc/rfc8017#section-9.1)). In PKCS#11 it is the `CKM_SHA1_RSA_PKCS_PSS` mechanism (the mechanism computes SHA-1 of the message itself); if the caller computes the hash and passes it in, the mechanism is `CKM_RSA_PKCS_PSS`. In OpenSSL it corresponds to `-sigopt rsa_padding_mode:pss`.

[RSA_X_509](../rsa-x509/), [RSA_PKCS](../rsa-pkcs/) and [RSA-PKCS-OAEP](../rsa-oaep/) are all about **encryption**. PSS, like [SHA1_RSA_PKCS](../rsa-pkcs-sig/), is a **signature**, and runs in exactly the opposite direction. That's the first thing to understand about it.

## 1. Signatures vs encryption

| | Encryption (X_509 / PKCS / OAEP) | Signature (PSS) |
|---|---|---|
| Purpose | Confidentiality: only the private-key holder can read | Authentication + integrity: proves the message came from the private-key holder and hasn't been changed |
| Who uses the private key | The receiver, to decrypt | **The sender, to sign** |
| Who uses the public key | The sender, to encrypt | **Anyone, to verify** |
| What is processed | The plaintext itself (length limited) | The message's **hash** (any message length) |
| Output | Ciphertext, sent instead of the plaintext | Signature s, sent **alongside** the message |
| What the receiver gets | The plaintext | A verdict: valid / invalid |

```text
Sign:   s = EMᵈ mod n         EM = EMSA-PSS-ENCODE(Hash(M), salt)
Verify: EM′ = sᵉ mod n        check the format of EM′ and compare the hashes
```

## 2. Why PSS

[PKCS#1 v1.5 signatures](../rsa-pkcs-sig/) (`00 01 FF…FF 00 ‖ DigestInfo`) are deterministic and have no security proof. The verifier also has to **parse** the whole structure, and a small slip in the implementation can allow forgery (for example Bleichenbacher's 2006 forgery against e = 3).

What PSS (Probabilistic Signature Scheme, proposed by Bellare and Rogaway in 1996) improves:

- A random **salt** is added, so each signature of the same message is different;
- It has a **tight security proof** in the random oracle model: forging a PSS signature is as hard as breaking RSA itself;
- Verification doesn't parse an ASN.1 structure. It **recomputes the hash and compares**, leaving no room for "lenient parsing".

## 3. Diagram

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:520px;height:auto" viewBox="0 0 520 410" role="img" aria-label="EMSA-PSS encoding diagram" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="pa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M230 44V58" marker-end="url(#pa)"/>
    <path d="M230 96V118" marker-end="url(#pa)"/>
    <path d="M230 150V170" marker-end="url(#pa)"/>
    <path d="M250 188H440V357" marker-end="url(#pa)"/>
    <path d="M440 310H352" marker-end="url(#pa)"/>
    <path d="M316 310H192" marker-end="url(#pa)"/>
    <path d="M180 280V298" marker-end="url(#pa)"/>
    <path d="M180 322V357" marker-end="url(#pa)"/>
    <path d="M350 150V232H275V248" stroke-dasharray="4 3" marker-end="url(#pa)"/>
  </g>
  <circle cx="440" cy="310" r="3" fill="#4a5b5c"/>
  <g stroke="#c3cfd1">
    <rect x="190" y="14" width="80" height="30" rx="3" fill="#b9e5c6"/>
    <rect x="60" y="120" width="100" height="30" rx="3" fill="#f8fafa"/>
    <rect x="160" y="120" width="140" height="30" rx="3" fill="#b9e5c6"/>
    <rect x="300" y="120" width="100" height="30" rx="3" fill="#f5d17f"/>
    <rect x="40" y="250" width="180" height="30" rx="3" fill="#dce3e5"/>
    <rect x="220" y="250" width="30" height="30" rx="3" fill="#f4bed3"/>
    <rect x="250" y="250" width="70" height="30" rx="3" fill="#f5d17f"/>
    <rect x="40" y="360" width="340" height="30" rx="3" fill="#d3c8f2"/>
    <rect x="380" y="360" width="100" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="480" y="360" width="30" height="30" rx="3" fill="#b5e3e8"/>
  </g>
  <g fill="#10201f" font-size="13" text-anchor="middle">
    <text x="230" y="34">M</text>
    <text x="110" y="140">00×8</text><text x="230" y="140">mHash</text><text x="350" y="140">salt</text>
    <text x="130" y="270">PS 00…00</text><text x="235" y="270">01</text><text x="285" y="270">salt</text>
    <text x="210" y="380">maskedDB</text><text x="430" y="380">H</text><text x="495" y="380">bc</text>
  </g>
  <g fill="#4a5b5c" font-size="12" text-anchor="end">
    <text x="54" y="140">M′ =</text><text x="34" y="270">DB =</text><text x="34" y="380">EM =</text>
  </g>
  <circle cx="230" cy="77" r="19" fill="#f8dcd8" stroke="#b3261e"/><text x="230" y="81" text-anchor="middle" font-size="11" fill="#10201f">Hash</text>
  <circle cx="230" cy="188" r="19" fill="#f8dcd8" stroke="#b3261e"/><text x="230" y="192" text-anchor="middle" font-size="11" fill="#10201f">Hash</text>
  <circle cx="334" cy="310" r="18" fill="#f8dcd8" stroke="#b3261e"/><text x="334" y="314" text-anchor="middle" font-size="11" fill="#10201f">MGF</text>
  <circle cx="180" cy="310" r="10" fill="#f2b5b0" stroke="#b3261e"/><path d="M170 310h20M180 300v20" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">EMSA-PSS encoding (after RFC 8017 Figure 2): H binds the message and the salt, and the MGF mask then hides the salt inside maskedDB</figcaption>
</figure>

The core idea:

1. The message is first compressed into **mHash**;
2. **H = Hash(00×8 ‖ mHash ‖ salt)** binds both the message and the random salt;
3. The salt goes into DB, which is then covered by a mask generated from **MGF(H)**, so the verifier must obtain H before it can recover the salt;
4. The verifier recomputes H′ from the recovered salt and the message it received, and compares it with the H inside EM.

## 4. Signing: EMSA-PSS encoding (RFC 8017 §9.1.1)

For RSA-2048, SHA-1 (hLen = 20) and sLen = 20: modBits = 2048, emBits = modBits − 1 = 2047, emLen = 256:

```text
1. mHash = SHA-1(M)                         20 bytes
2. salt  = sLen random bytes                20 bytes
3. M′    = 00×8 ‖ mHash ‖ salt              48 bytes
4. H     = SHA-1(M′)                        20 bytes
5. PS    = emLen − sLen − hLen − 2 bytes 00 214 bytes
6. DB    = PS ‖ 01 ‖ salt                   235 bytes
7. dbMask   = MGF1(H, emLen − hLen − 1)
8. maskedDB = DB ⊕ dbMask
9. clear the leftmost 8·emLen − emBits = 1 bit of maskedDB
10. EM = maskedDB ‖ H ‖ bc                  256 bytes
11. s  = EM^d mod n                         RSA private-key operation
```

Step 9 replaces the leading `00` used in encryption padding: with the top bit 0, EM is always less than n.

## 5. Verification: EMSA-PSS verify (RFC 8017 §9.1.2)

```text
12. EM′ = s^e mod n                         RSA public-key operation
13. check that the last byte of EM′ == bc and the top bit == 0
14. split out maskedDB and H; DB = maskedDB ⊕ MGF1(H), then clear the top bit
15. check that DB starts with PS (all 00) ‖ 01, and take the last sLen bytes as the salt
16. H′ = SHA-1(00×8 ‖ SHA-1(M) ‖ salt)
17. H′ == H → valid signature; otherwise invalid
```

## 6. Parameters

| Parameter | Value in SHA1_RSA_PKCS_PSS | Notes |
|---|---|---|
| Message hash | SHA-1 (hLen = 20) | The "SHA1_" in the mechanism name |
| MGF | [MGF1](../mgf1/)-SHA1 | PKCS#11 parameter `mgf = CKG_MGF1_SHA1` |
| sLen | Usually 20 (= hLen) | Signer and verifier must agree; sLen = 0 makes it a deterministic signature |
| emBits | modBits − 1 | Guarantees EM < n |
| Trailer byte | `0xbc` | trailer field |

In PKCS#11 these three parameters are passed in `CK_RSA_PKCS_PSS_PARAMS { hashAlg, mgf, sLen }`. Many libraries can "auto-detect the salt length" when verifying, but sLen must be explicit when signing.

## 7. Security notes

- **SHA-1 is no longer recommended for signatures.** The 2017 SHAttered attack produced a practical SHA-1 collision, and chosen-prefix collisions followed in 2020. PSS's random salt mitigates part of the risk, but new systems should use `SHA256_RSA_PKCS_PSS` or a stronger hash. SHA1_RSA_PKCS_PSS is mainly for compatibility with legacy systems.
- **Keep signing keys and encryption keys separate.** Using the same RSA key both to sign and to decrypt lets an attack on one use affect the other.
- **Verification must compare the full H**, not just check the format.
- A signature provides no confidentiality: the message itself is sent in the clear.

## 8. Interactive lab

The lab below walks through PSS step by step: the first 9 steps are the signer signing with the private key, the last 6 are the verifier checking with the public key. The diagram on the left **highlights where the current step is**, the right side shows the live state of the 256-byte EM, and below are the step's formula and real values.

Things to try:

- "New" salt: the same message gets a completely different signature, and both verify
- Set sLen to 0: with no salt, the signature doesn't change however many times you press "new"
- "Message changed": the signature itself is intact and all format checks in steps 10–13 pass; it fails only at step 15, when H′ ≠ H
- "1 bit of the signature changed": EM′ becomes garbage and usually fails at the trailer-byte check in step 11

The lab's interface is currently in Chinese.

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/pss-lab.html" title="SHA1_RSA_PKCS_PSS lab" loading="lazy"></iframe>
<p><a href="/crypto/pss-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 9. PKCS#1 v1.5 signatures vs PSS

| | RSASSA-PKCS1-v1_5 | RSASSA-PSS |
|---|---|---|
| PKCS#11 mechanism | `CKM_SHA1_RSA_PKCS` etc. | `CKM_SHA1_RSA_PKCS_PSS` etc. |
| Encoding | `00 01 FF…FF 00 ‖ DigestInfo` | `maskedDB ‖ H ‖ bc` |
| Randomness | None, deterministic | Random salt |
| Verification | Parse the structure, or re-encode and compare | Recover the salt, recompute H′ and compare |
| Security proof | No | Yes (tight reduction in the random oracle model) |
| Usage | Still widespread in certificates and TLS 1.2 | RSA signatures in TLS 1.3 must use PSS |

## References

- [RFC 8017 — PKCS #1 v2.2, §8.1 RSASSA-PSS and §9.1 EMSA-PSS](https://www.rfc-editor.org/rfc/rfc8017#section-8.1)
- M. Bellare, P. Rogaway. *The Exact Security of Digital Signatures — How to Sign with RSA and Rabin*. EUROCRYPT 1996
- [RFC 8446 — TLS 1.3, §4.2.3 Signature Algorithms](https://www.rfc-editor.org/rfc/rfc8446#section-4.2.3)
- M. Stevens et al. *The first collision for full SHA-1* (SHAttered). CRYPTO 2017
