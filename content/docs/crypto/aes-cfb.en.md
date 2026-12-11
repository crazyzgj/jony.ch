---
title: "AES_CFB"
weight: 12
date: 2026-12-01
description: "AES in CFB (cipher feedback) mode: the shift register, segment size s (CFB-128 / CFB-8 / CFB-1), serial encryption and parallel decryption, no padding; error propagation, CFB-8 self-synchronisation, and what IV reuse costs. With an interactive lab."
---

# AES_CFB

> **AES_CFB** is AES used in CFB (Cipher Feedback) mode, defined in [NIST SP 800-38A §6.3](https://csrc.nist.gov/pubs/sp/800/38/a/final). PKCS#11 has four mechanisms by segment size — `CKM_AES_CFB128`, `CKM_AES_CFB64`, `CKM_AES_CFB8` and `CKM_AES_CFB1` — all taking a 16-byte IV as the parameter; in OpenSSL they are `aes-128-cfb` (i.e. CFB-128), `aes-128-cfb8` and `aes-128-cfb1`.

CFB sits between [CBC](../aes-cbc/) and [CTR](../aes-ctr/): as in CTR, AES only generates the keystream and the plaintext only takes part in an XOR; as in CBC, the input of the next segment depends on the previous segment's **ciphertext**, so the blocks form a chain.

## 1. How it works

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 220" role="img" aria-label="CFB-128 encryption: the previous ciphertext block is the input of the next AES call, whose output is XORed with the plaintext" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="fa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="60" y="10" width="110" height="30" rx="3" fill="#f5d17f"/><rect x="250" y="10" width="110" height="30" rx="3" fill="#e1e8ea"/><rect x="440" y="10" width="110" height="30" rx="3" fill="#e1e8ea"/>
    <rect x="60" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="250" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="440" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/>
    <rect x="136" y="116" width="44" height="28" rx="3" fill="#b9e5c6"/><rect x="326" y="116" width="44" height="28" rx="3" fill="#b9e5c6"/><rect x="516" y="116" width="44" height="28" rx="3" fill="#b9e5c6"/>
    <rect x="60" y="178" width="110" height="30" rx="3" fill="#10201f"/><rect x="250" y="178" width="110" height="30" rx="3" fill="#10201f"/><rect x="440" y="178" width="110" height="30" rx="3" fill="#10201f"/>
  </g>
  <g font-size="13" text-anchor="middle" fill="#10201f">
    <text x="115" y="30">IV</text><text x="305" y="30">I₁ = C₀</text><text x="495" y="30">I₂ = C₁</text>
    <text x="115" y="82">AES_K</text><text x="305" y="82">AES_K</text><text x="495" y="82">AES_K</text>
    <text x="158" y="135">P₀</text><text x="348" y="135">P₁</text><text x="538" y="135">P₂</text>
  </g>
  <g font-size="13" text-anchor="middle" fill="#edf1f2"><text x="115" y="198">C₀</text><text x="305" y="198">C₁</text><text x="495" y="198">C₂</text></g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M115 40V60" marker-end="url(#fa)"/><path d="M305 40V60" marker-end="url(#fa)"/><path d="M495 40V60" marker-end="url(#fa)"/>
    <path d="M115 92V117" marker-end="url(#fa)"/><path d="M305 92V117" marker-end="url(#fa)"/><path d="M495 92V117" marker-end="url(#fa)"/>
    <path d="M136 130H128" marker-end="url(#fa)"/><path d="M326 130H318" marker-end="url(#fa)"/><path d="M516 130H508" marker-end="url(#fa)"/>
    <path d="M115 141V176" marker-end="url(#fa)"/><path d="M305 141V176" marker-end="url(#fa)"/><path d="M495 141V176" marker-end="url(#fa)"/>
    <path d="M170 193H210V25H248" marker-end="url(#fa)"/><path d="M360 193H400V25H438" marker-end="url(#fa)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="115" cy="130" r="11"/><circle cx="305" cy="130" r="11"/><circle cx="495" cy="130" r="11"/></g>
  <path d="M104 130h22M115 119v22M294 130h22M305 119v22M484 130h22M495 119v22" stroke="#b3261e"/>
  <text x="214" y="110" font-size="10" fill="#4a5b5c">feedback</text><text x="404" y="110" font-size="10" fill="#4a5b5c">feedback</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">CFB-128 encryption: the IV and then each ciphertext block are fed into AES in turn, and the output is XORed with the plaintext as the keystream</figcaption>
</figure>

General form (segment size s bits, register I fixed at 128 bits):

```text
I₀ = IV
Oⱼ = AES_K(Iⱼ)
Cⱼ = Pⱼ ⊕ MSB_s(Oⱼ)       (take the first s bits of the AES output)
Iⱼ₊₁ = LSB₁₂₈₋ₛ(Iⱼ) ‖ Cⱼ  (shift the register left by s bits and append the new ciphertext)
Decrypt: Pⱼ = Cⱼ ⊕ MSB_s(AES_K(Iⱼ))
```

- **CFB-128**: s = 128; the register is simply replaced by the previous ciphertext block, `Cⱼ = Pⱼ ⊕ AES_K(Cⱼ₋₁)`.
- **CFB-8**: s = 8; every byte needs a full AES call, so throughput is only 1/16 of CFB-128.
- **CFB-1**: one AES call per **bit**, 128 times slower; it appears only in a few bit-oriented transmission settings.

Some properties:

- **No padding needed**: if the last segment is short, only the first bits of the keystream are used; the ciphertext is as long as the plaintext.
- **Encryption is serial only**: each segment has to wait for the previous segment's ciphertext.
- **Decryption can run in parallel**: every register value comes straight from the received ciphertext.
- **Only the encryption direction of AES is used**: decryption also uses `AES_K`, so the AES inverse isn't needed.

## 2. Error propagation and self-synchronisation

A corrupted ciphertext segment affects ⌈128 / s⌉ following segments, from when it enters the register until it has been shifted out completely:

| Segment size | 1 bit of one ciphertext byte changed | 1 byte lost |
|---|---|---|
| CFB-128 | The same bit flips exactly in this block, the **next block** is all garbage, then back to normal | Block boundaries are misaligned and **everything** after is unrecoverable |
| CFB-8 | The same bit flips exactly in this byte, the next 16 bytes are garbage, then back to normal | About 16 bytes of garbage, then it **recovers automatically** |

Note that CFB-128's error pattern is the exact opposite of CBC's: CBC gives "this block garbled + exact flip in the next block", CFB gives "exact flip in this block + next block garbled".

CFB-8's **self-synchronisation** is its main reason to exist: on character-oriented links that may drop bytes — serial lines, early terminal encryption — losing one byte only damages a short stretch of data, with no renegotiation needed. In the lab, one byte is dropped at byte 4: bytes 4–19 are garbage, and everything from byte 20 on is correct.

## 3. IV requirements

CFB's IV requirements are the same as [CBC](../aes-cbc/)'s: **it doesn't need to be secret, but it must be unpredictable**, with a fresh random value for every encryption.

When an IV repeats, the two messages have exactly the same keystream up to the first segment where they differ:

- The same plaintext prefix gives the same ciphertext prefix;
- The first differing segment also leaks `P ⊕ P′` (a whole 16-byte block with CFB-128, 1 byte with CFB-8);
- After that, different ciphertext goes into the register and the keystreams diverge.

This is milder than counter reuse in CTR (where the whole message leaks), but just as unacceptable.

## 4. Confidentiality, not authentication

Like ECB, CBC and CTR, CFB has no integrity protection. Flipping a bit in a ciphertext segment flips exactly the same bit of the plaintext, and the attacker only has to sacrifice the next segment (the next block in CFB-128). In the lab, byte 4 of the ciphertext is XORed with `08`, turning "pay **1**00" into "pay **9**00", and the decryptor raises no error.

When integrity is needed, use an authenticated encryption mode such as [AES-GCM](../aes-gcm/), or add a MAC after CFB (Encrypt-then-MAC).

## 5. Interactive lab

The lab below breaks CFB into 8 steps: the first 4 are encryption (inputs, first segment, feedback, remaining segments), steps 5–7 are the decryptor (receive, decrypt, error propagation), and step 8 shows IV reuse. Each row of the 256-byte data block on the right is 16 bytes.

Things to try:

- Switch the "segment size" between CFB-128 and CFB-8: the register shift arrow (≪ s) in the diagram appears only for CFB-8
- CFB-128 + "ciphertext changed": in step 6, byte 4 becomes exactly "9" and bytes 16–31 are a whole block of garbage
- CFB-8 + "1 byte lost in transit": the garbage lasts only 16 bytes and then recovers automatically; under the same conditions with CFB-128, all the following data is unrecoverable
- Step 8: two messages with the same IV and the same beginning have exactly the same ciphertext prefix
- "Example → NIST F.3.13": the CFB-128 ciphertext should be `3b3fd92eb72dad20…`; "Example → NIST F.3.7": the CFB-8 ciphertext should be `3b79424c9c0dd436…`

The lab's interface is currently in Chinese.

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-cfb-lab.html" title="AES_CFB lab" loading="lazy"></iframe>
<p><a href="/crypto/aes-cfb-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. Compared with other modes

| | [CBC](../aes-cbc/) | CFB-128 | CFB-8 | [CTR](../aes-ctr/) |
|---|---|---|---|---|
| Padding | Needed | Not needed | Not needed | Not needed |
| IV | Unpredictable | Unpredictable | Unpredictable | Unique |
| Parallel encryption | No | No | No | Yes |
| Parallel decryption | Yes | Yes | Yes | Yes |
| Uses the AES inverse | Yes | No | No | No |
| AES calls per byte | 1/16 | 1/16 | 1 | 1/16 |
| 1 bad ciphertext bit | This block garbled + same bit of the next block flipped | Same bit of this block flipped + next block garbled | This byte flipped + next 16 bytes garbled | Only the same bit flips |
| Recovers after 1 lost byte | No | No | Yes (self-synchronising) | No |
| PKCS#11 | `CKM_AES_CBC` | `CKM_AES_CFB128` | `CKM_AES_CFB8` | `CKM_AES_CTR` |

Today CFB appears mainly in some older protocols and legacy systems (OpenPGP, for example, uses a CFB variant). New designs usually go straight to CTR or GCM.

## References

- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final), §6.3 and Appendix F.3 (CFB test vectors)
- [RFC 4880 §13.9 — OpenPGP CFB mode](https://www.rfc-editor.org/rfc/rfc4880#section-13.9)
