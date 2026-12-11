---
title: "AES_CTR"
weight: 14
date: 2026-12-01
description: "AES in CTR (counter) mode: turning a block cipher into a stream cipher with no padding, parallel encryption and decryption, and random access; counter-block layouts and widths, what counter reuse and wrap-around cause, and why CTR can't detect tampering. With an interactive lab."
---

# AES_CTR

> **AES_CTR** is AES used in CTR (Counter) mode, defined in [NIST SP 800-38A §6.5](https://csrc.nist.gov/pubs/sp/800/38/a/final). In PKCS#11 it is the `CKM_AES_CTR` mechanism, whose `CK_AES_CTR_PARAMS` parameter holds the 16-byte initial counter block `cb` and the number of counter bits `ulCounterBits`; in OpenSSL it is `aes-128-ctr` and friends.

[AES_ECB](../aes-ecb/) and [AES_CBC](../aes-cbc/) both feed the **plaintext** into AES. CTR takes a different approach: AES never touches the plaintext. It only encrypts a sequence of increasing counters to produce a **keystream**, which is then XORed with the plaintext. This turns the block cipher into a stream cipher.

## 1. How it works

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 220" role="img" aria-label="CTR encryption: counter blocks are encrypted with AES to make a keystream, which is XORed with the plaintext" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ra" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="60" y="10" width="110" height="30" rx="3" fill="#f5d17f"/><rect x="250" y="10" width="110" height="30" rx="3" fill="#f5d17f"/><rect x="440" y="10" width="110" height="30" rx="3" fill="#f5d17f"/>
    <rect x="60" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="250" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="440" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/>
    <rect x="20" y="116" width="48" height="28" rx="3" fill="#b9e5c6"/><rect x="210" y="116" width="48" height="28" rx="3" fill="#b9e5c6"/><rect x="400" y="116" width="48" height="28" rx="3" fill="#b9e5c6"/>
    <rect x="60" y="178" width="110" height="30" rx="3" fill="#10201f"/><rect x="250" y="178" width="110" height="30" rx="3" fill="#10201f"/><rect x="440" y="178" width="110" height="30" rx="3" fill="#10201f"/>
  </g>
  <g font-size="13" text-anchor="middle" fill="#10201f">
    <text x="115" y="30">CTR₀</text><text x="305" y="30">CTR₀+1</text><text x="495" y="30">CTR₀+2</text>
    <text x="115" y="82">AES_K</text><text x="305" y="82">AES_K</text><text x="495" y="82">AES_K</text>
    <text x="44" y="135">P₀</text><text x="234" y="135">P₁</text><text x="424" y="135">P₂</text>
  </g>
  <g font-size="13" text-anchor="middle" fill="#edf1f2"><text x="115" y="198">C₀</text><text x="305" y="198">C₁</text><text x="495" y="198">C₂</text></g>
  <g font-size="11" text-anchor="middle" fill="#4a5b5c"><text x="210" y="20">+1</text><text x="400" y="20">+1</text>
    <text x="140" y="112">S₀</text><text x="330" y="112">S₁</text><text x="520" y="112">S₂</text></g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M170 25H248" marker-end="url(#ra)"/><path d="M360 25H438" marker-end="url(#ra)"/>
    <path d="M115 40V60" marker-end="url(#ra)"/><path d="M305 40V60" marker-end="url(#ra)"/><path d="M495 40V60" marker-end="url(#ra)"/>
    <path d="M115 92V117" marker-end="url(#ra)"/><path d="M305 92V117" marker-end="url(#ra)"/><path d="M495 92V117" marker-end="url(#ra)"/>
    <path d="M68 130H102" marker-end="url(#ra)"/><path d="M258 130H292" marker-end="url(#ra)"/><path d="M448 130H482" marker-end="url(#ra)"/>
    <path d="M115 141V176" marker-end="url(#ra)"/><path d="M305 141V176" marker-end="url(#ra)"/><path d="M495 141V176" marker-end="url(#ra)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="115" cy="130" r="11"/><circle cx="305" cy="130" r="11"/><circle cx="495" cy="130" r="11"/></g>
  <path d="M104 130h22M115 119v22M294 130h22M305 119v22M484 130h22M495 119v22" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">CTR encryption: the counter block goes up by 1 each time and is encrypted with AES to give the keystream Sᵢ, which is XORed with the plaintext. Decryption uses exactly the same diagram with P and C swapped</figcaption>
</figure>

```text
Counter:   CTRᵢ = CTR₀ + i (only the counter part is incremented)
Keystream: Sᵢ = AES_K(CTRᵢ)
Encrypt:   Cᵢ = Pᵢ ⊕ Sᵢ
Decrypt:   Pᵢ = Cᵢ ⊕ Sᵢ (exactly the same operation as encryption)
If the last block is shorter than 16 bytes, only the first bytes of Sᵢ are used
```

This gives several properties completely different from ECB / CBC:

- **No padding needed**: the ciphertext is as long as the plaintext; the last block is simply truncated.
- **Encryption and decryption are both fully parallel**: each block depends only on its own counter.
- **The keystream can be precomputed**: it doesn't depend on the plaintext, so it can be ready before the data arrives.
- **Random access**: to decrypt block i, compute `AES_K(CTR₀ + i)` directly without processing the earlier blocks. Disk encryption, reading large files in segments and seeking in video playback all rely on this.
- **Only the encryption direction of AES is used**: hardware or code doesn't need to implement the AES inverse.

## 2. The counter block: nonce + counter

The 16-byte counter block is usually split in two: a fixed **nonce** at the front (different for each message) and a **counter** at the back that increases by 1 per block.

| Layout | Nonce | Counter | Maximum message length | Used in |
|---|---|---|---|---|
| RFC 3686 | 4-byte nonce + 8-byte IV | 32 bits, starting at 1 | 2³² blocks = 64 GB | IPsec ESP |
| Inside GCM | 12-byte IV | 32 bits | About 64 GB | [AES_GCM](../aes-gcm/) |
| 64 / 64 | 8 bytes | 64 bits | Effectively unlimited | Many file / disk encryption schemes |
| Whole-block counter | None | 128 bits | Effectively unlimited | NIST SP 800-38A test vectors |

PKCS#11's `CK_AES_CTR_PARAMS` uses `ulCounterBits` to say how many low-order bits are the counter: only those bits take part in the "+1", and the high bits (the nonce part) stay fixed.

**Counter wrap-around.** The counter part has only n bits; after 2ⁿ − 1 it wraps back to 0. The counter blocks after the wrap may repeat ones already used by this message or by other messages, so the keystream repeats (see the next section). A single message must therefore not exceed 2ⁿ blocks, and an implementation must report an error when it would, rather than wrap silently. The lab's "32-bit counter wrap-around" example starts at `…fffffffe`, and by block 2 it has wrapped to `…00000000`.

## 3. The one requirement: a counter block must never repeat

CTR is essentially a stream cipher: the same key and the same counter block produce the same keystream. If two messages use overlapping counter ranges:

```text
C  = P  ⊕ KS
C′ = P′ ⊕ KS        → C ⊕ C′ = P ⊕ P′
```

The keystream cancels out completely. Knowing one plaintext gives you the other directly; even if neither is known, when the plaintexts are natural language or have a fixed format, both can often be guessed from P ⊕ P′ (exactly like using a one-time pad twice).

Compared with CBC's IV:

| | CBC IV | CTR nonce / counter |
|---|---|---|
| Must be unpredictable | Yes | No |
| Must be unique | Preferably | **Must be unique**, including every block's counter value |
| Consequence of repeating | Leaks a common prefix | The XOR of the two messages leaks directly |

Common practice: use a persistent message counter for the nonce, or a sufficiently long random number; a counter range used by one message must never be used again.

## 4. CTR provides confidentiality, not authentication

CTR has no integrity protection at all, and it's even easier to tamper with than CBC:

- Ciphertext and plaintext **correspond bit for bit**. Flip a bit of the ciphertext and the same bit of the decrypted plaintext flips exactly; the other bytes are completely unaffected and no error is raised.
- A bit-flipping attack on CBC at least costs one block (that block decrypts to garbage); with CTR there isn't even that cost.

In the lab, byte 4 of the ciphertext is XORed with `08` ('1' ⊕ '9'), turning "pay **1**00 to alice" into "pay **9**00 to alice", and the decryptor has no way to notice.

So CTR is almost never used on its own, but combined with authentication:

- **[AES-GCM](../aes-gcm/)** = CTR + GHASH, the most widely used AEAD;
- **AES-CCM** = CTR + CBC-MAC (Bluetooth, CCMP in Wi-Fi WPA2);
- or CTR followed by HMAC (Encrypt-then-MAC);
- ChaCha20-Poly1305 is a stream-cipher scheme built on the same idea.

## 5. Interactive lab

The lab below breaks CTR into 8 steps: the first 4 are encryption (inputs, counter, keystream, XOR), steps 5–7 are the decryptor (receive, decrypt, random access), and step 8 shows counter reuse. In the 256-byte data block on the right, each row is one 16-byte block.

Things to try:

- "Ciphertext changed": step 6 decrypts to "pay 900 to alice", just 1 byte different, and no error is raised
- "Counter out of sync": the receiver starts at CTR₀+1, every block uses the wrong keystream, and the whole message becomes garbage
- Set "counter bits" to 32, then pick the "32-bit counter wrap-around" example: step 2 shows the counter wrapping from block 2 on
- Step 7: decrypt the last block directly without processing the earlier ones
- Step 8: encrypt a second message with the same CTR₀; knowing the first plaintext recovers the second
- "Example → NIST SP 800-38A F.5.1": the ciphertext should be `874d6191b620e326…`, and block 3 should be `1e031dda2fbe03d1792170a0f3009cee`

The lab's interface is currently in Chinese.

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-ctr-lab.html" title="AES_CTR lab" loading="lazy"></iframe>
<p><a href="/crypto/aes-ctr-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. Four modes compared

| | [ECB](../aes-ecb/) | [CBC](../aes-cbc/) | CTR | [GCM](../aes-gcm/) |
|---|---|---|---|---|
| Same plaintext block → same ciphertext block | Yes | No | No | No |
| Padding | Needed | Needed | Not needed | Not needed |
| IV / nonce | Not needed | Unpredictable | Unique | Unique |
| Parallel encryption | Yes | No | Yes | Yes |
| Parallel decryption | Yes | Yes | Yes | Yes |
| Random access | Yes | Decryption only | Yes | The whole message's tag must be verified first |
| Uses the AES inverse | Yes | Yes | No | No |
| Effect of one bad ciphertext bit | That block garbled | That block garbled + same bit of the next block flipped | Only the same bit flips | Whole message rejected |
| Integrity protection | None | None | None | Yes |
| PKCS#11 | `CKM_AES_ECB` | `CKM_AES_CBC(_PAD)` | `CKM_AES_CTR` | `CKM_AES_GCM` |

## References

- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final), §6.5, Appendix B (generating counter blocks) and Appendix F.5 (CTR test vectors)
- [RFC 3686 — Using AES Counter Mode With IPsec ESP](https://www.rfc-editor.org/rfc/rfc3686)
- H. Lipmaa, P. Rogaway, D. Wagner. *Comments to NIST concerning AES Modes of Operation: CTR-Mode Encryption* (2000)
