---
title: "SHA1_RSA_PKCS"
aliases: ["/docs/crypto/rsa-pkcs-sig/"]
weight: 4
date: 2026-11-30
description: "PKCS#1 v1.5 signatures: SHA-1 → DigestInfo → 00 01 FF…FF 00 padding → sign with the private key; verification by re-encoding and comparing byte by byte, and signature forgery caused by lenient parsing. With an interactive lab."
---

# SHA1_RSA_PKCS (PKCS#1 v1.5 signature)

> **SHA1_RSA_PKCS** is a PKCS#1 v1.5 signature with SHA-1 as the hash. The formal name is RSASSA-PKCS1-v1_5 ([RFC 8017 §8.2](https://www.rfc-editor.org/rfc/rfc8017#section-8.2)), and the encoding method is EMSA-PKCS1-v1_5 ([§9.2](https://www.rfc-editor.org/rfc/rfc8017#section-9.2)). In PKCS#11 it is the `CKM_SHA1_RSA_PKCS` mechanism (the mechanism computes SHA-1 and wraps the DigestInfo itself); if the caller prepares the DigestInfo and passes it in, the mechanism is `CKM_RSA_PKCS`. The `sha1WithRSAEncryption` and `sha256WithRSAEncryption` you see in certificates are this kind of signature.

## 1. The direction of a signature

[RSA_X_509](../rsa-x509/), [RSA_PKCS](../rsa-pkcs/) and [RSA-PKCS-OAEP](../rsa-oaep/) are all about **encryption**. Signatures run in exactly the opposite direction:

| | Encryption | Signature |
|---|---|---|
| Who uses the private key | The receiver, to decrypt | **The sender, to sign** |
| Who uses the public key | The sender, to encrypt | **Anyone, to verify** |
| What is processed | The plaintext itself | The message's **hash** |
| What the receiver gets | The plaintext | A verdict: valid / invalid |

```text
Sign:   s = EMᵈ mod n         EM = 00 ‖ 01 ‖ FF…FF ‖ 00 ‖ DigestInfo(Hash(M))
Verify: EM′ = sᵉ mod n        compare with EM re-encoded from the received message
```

## 2. Encoding

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 120" role="img" aria-label="Byte layout of EM = 00 01 FF…FF 00 DigestInfo" font-family="ui-monospace, Menlo, Consolas, monospace">
  <g stroke="#c3cfd1">
    <rect x="10" y="30" width="40" height="40" fill="#f8fafa"/>
    <rect x="50" y="30" width="40" height="40" fill="#b7d3f3"/>
    <rect x="90" y="30" width="230" height="40" fill="#dce3e5"/>
    <rect x="320" y="30" width="40" height="40" fill="#f4bed3"/>
    <rect x="360" y="30" width="120" height="40" fill="#d3c8f2"/>
    <rect x="480" y="30" width="110" height="40" fill="#b7d3f3"/>
  </g>
  <g fill="#10201f" font-size="14" text-anchor="middle">
    <text x="30" y="55">00</text><text x="70" y="55">01</text><text x="205" y="55">FF FF … FF</text>
    <text x="340" y="55">00</text><text x="420" y="55">OID prefix</text><text x="535" y="55">H</text>
  </g>
  <g fill="#4a5b5c" font-size="11" text-anchor="middle">
    <text x="30" y="20">1 B</text><text x="70" y="20">1 B</text><text x="205" y="20">emLen − tLen − 3 bytes (≥ 8)</text>
    <text x="340" y="20">1 B</text><text x="420" y="20">15 B</text><text x="535" y="20">20 B</text>
    <text x="30" y="90">EM&lt;n</text><text x="70" y="90">block type</text><text x="205" y="90">fixed padding, no randomness</text>
    <text x="340" y="90">separator</text><text x="475" y="90">T = DigestInfo (35 bytes)</text>
  </g>
  <text x="300" y="112" fill="#4a5b5c" font-size="11" text-anchor="middle">EM is emLen bytes (256 for RSA-2048, of which PS = 218 × FF)</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">PKCS#1 v1.5 signature block: EM = 00 ‖ 01 ‖ PS (FF) ‖ 00 ‖ T</figcaption>
</figure>

| Field | Length | Purpose |
|---|---|---|
| `00` | 1 byte | Keeps the integer value of EM below n |
| `01` | 1 byte | Block type 01 means signature (encryption uses 02) |
| `PS` | emLen − tLen − 3 bytes, at least 8 | Fixed padding, all `FF` |
| `00` | 1 byte | Separator |
| `T` | tLen bytes | DigestInfo: hash algorithm identifier + hash value |

## 3. DigestInfo

DigestInfo is an ASN.1 DER structure that signs "which hash was used" together with "the hash value", so an attacker can't move the signature over to a weaker hash algorithm:

```text
DigestInfo ::= SEQUENCE {
    digestAlgorithm  AlgorithmIdentifier,   -- hash algorithm OID + NULL parameters
    digest           OCTET STRING           -- the hash value
}
```

Real implementations don't need an ASN.1 encoder: each hash has a fixed prefix, and you simply append the hash value (RFC 8017 §9.2, note 1):

| Hash | DigestInfo prefix | Prefix + hash = tLen |
|---|---|---|
| SHA-1 | `30 21 30 09 06 05 2b 0e 03 02 1a 05 00 04 14` | 15 + 20 = 35 |
| SHA-224 | `30 2d 30 0d 06 09 60 86 48 01 65 03 04 02 04 05 00 04 1c` | 19 + 28 = 47 |
| SHA-256 | `30 31 30 0d 06 09 60 86 48 01 65 03 04 02 01 05 00 04 20` | 19 + 32 = 51 |
| SHA-384 | `30 41 30 0d 06 09 60 86 48 01 65 03 04 02 02 05 00 04 30` | 19 + 48 = 67 |
| SHA-512 | `30 51 30 0d 06 09 60 86 48 01 65 03 04 02 03 05 00 04 40` | 19 + 64 = 83 |

## 4. Signing (RFC 8017 §9.2 + §8.2.1)

For RSA-2048 with SHA-1:

```text
1. H  = SHA-1(M)                            20 bytes
2. T  = DigestInfo prefix ‖ H               35 bytes
3. PS = emLen − tLen − 3 bytes of FF        218 bytes
4. EM = 00 ‖ 01 ‖ PS ‖ 00 ‖ T               256 bytes
5. s  = EM^d mod n                          RSA private-key operation
```

There's no randomness anywhere: **the same message with the same private key always gives the same signature**.

## 5. Verification (RFC 8017 §8.2.2)

The specification recommends **re-encoding and comparing the whole block** rather than parsing it:

```text
6. EM′ = s^e mod n                          RSA public-key operation
7. H′  = SHA-1(received message)
8. EM″ = 00 ‖ 01 ‖ FF…FF ‖ 00 ‖ DigestInfo prefix ‖ H′
9. EM′ == EM″ → valid signature; otherwise invalid     256-byte, byte-by-byte comparison
```

Another common implementation **parses** EM′: check `00 01`, skip the FFs, find the `00`, parse the ASN.1, extract the hash and compare. That style easily becomes vulnerable by being "lenient" — see section 7. The lab splits steps 6–7 out only to explain them; the final verdict uses the whole-block comparison.

## 6. How it differs from v1.5 encryption padding

Signatures and encryption use the same `00 ‖ BT ‖ PS ‖ 00 ‖ data` format in completely different ways:

| | Signature (this page) | Encryption ([RSA_PKCS](../rsa-pkcs/)) |
|---|---|---|
| Block type BT | `01` | `02` |
| PS | All `FF` | Non-zero random bytes |
| Data | DigestInfo (the hash) | The plaintext |
| Private key used to | Create the signature | Decrypt |
| Deterministic | Yes | No |
| Bleichenbacher's 1998 padding oracle | Doesn't apply (verification only uses the public key; there's no private-key operation to query) | Applies |
| Status | Still considered secure when implemented correctly; widely used in X.509 certificates | Not recommended for new systems |

## 7. Signature forgery from lenient parsing (Bleichenbacher 2006)

In 2006 Bleichenbacher showed that if a verifier uses the "parsing" approach and **doesn't check whether there are extra bytes after the DigestInfo**, then with e = 3 an attacker can forge a signature **without the private key**:

1. Build `EM = 00 01 FF 00 ‖ DigestInfo(H) ‖ garbage`, keeping the FF run very short and leaving the rest of the space for the trailing "garbage";
2. Adjust the garbage so that EM is close to a perfect cube, and take the cube root directly to get s;
3. The verifier computes `s³`, parses out a correct `00 01 FF 00 DigestInfo(H)`, ignores the garbage after it, and declares the signature valid.

Several variants followed, such as BERserk against NSS in 2014 (exploiting lenient parsing of ASN.1 length fields).

**Defence:** as in section 5, **re-encode and compare the entire EM byte by byte**. Any extra bytes, length-field tricks or a wrong FF run length then make the comparison fail, and no ASN.1 parser is needed.

## 8. Security notes

- **SHA-1 is no longer recommended for signatures.** The 2017 SHAttered attack produced a practical SHA-1 collision, and chosen-prefix collisions followed in 2020. v1.5 signatures have no random salt, so a collision attack translates directly into a signature forgery. New systems should use `SHA256_RSA_PKCS` or `SHA256_RSA_PKCS_PSS`.
- When implemented correctly, v1.5 signatures have no known practical attack today, but they have no security proof. Newer protocols (for example TLS 1.3 handshake signatures) require [PSS](../rsa-pss/).
- Keep signing keys and encryption keys separate.
- A signature provides no confidentiality; the message itself is sent in the clear.

## 9. Interactive lab

The lab below walks through the 9 steps of a v1.5 signature: the first 4 are the signer signing with the private key, the last 5 are the verifier checking with the public key. The diagram on the left **highlights where the current step is**, the right side shows the live state of the 256-byte EM, and below are the step's formula and real values.

Things to try:

- Step 4: "sign again" produces exactly the same signature as the first time — a deterministic signature
- "Message changed": the padding and DigestInfo checks all pass, and only the whole-block comparison in step 9 finds that the 20 bytes holding H differ
- "1 bit of the signature changed": EM′ becomes garbage and fails the padding check in step 6

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/en/pkcs1sig-lab.html" title="SHA1_RSA_PKCS lab" loading="lazy"></iframe>
<p><a href="/crypto/en/pkcs1sig-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 10. Compared with PSS

| | SHA1_RSA_PKCS (v1.5) | [SHA1_RSA_PKCS_PSS](../rsa-pss/) |
|---|---|---|
| Encoding | `00 01 FF…FF 00 ‖ DigestInfo` | `maskedDB ‖ H ‖ bc` |
| Randomness | None | Random salt |
| Hash algorithm identifier | Signed inside DigestInfo | Not signed; agreed through parameters |
| Verification | Re-encode and compare the whole block | Recover the salt, recompute H′ and compare |
| Security proof | No | Yes |
| Usage | X.509 certificates, TLS 1.2, code signing and more — very widespread | Mandatory for TLS 1.3 handshake signatures |

## References

- [RFC 8017 — PKCS #1 v2.2, §8.2 RSASSA-PKCS1-v1_5 and §9.2 EMSA-PKCS1-v1_5](https://www.rfc-editor.org/rfc/rfc8017#section-8.2)
- H. Finney. *Bleichenbacher's RSA signature forgery based on implementation error* (write-up of the CRYPTO 2006 rump session talk)
- Intel Security. *BERserk Vulnerability* (2014)
- M. Stevens et al. *The first collision for full SHA-1* (SHAttered). CRYPTO 2017
