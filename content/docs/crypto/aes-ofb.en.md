---
title: "AES_OFB"
weight: 13
date: 2026-12-01
description: "AES in OFB (output feedback) mode: repeatedly encrypting AES's own output to get a data-independent keystream; precomputable, no padding, no error propagation, but serial-only generation and no random access; what IV reuse and keystream overlap cause. With an interactive lab."
---

# AES_OFB

> **AES_OFB** is AES used in OFB (Output Feedback) mode, defined in [NIST SP 800-38A §6.4](https://csrc.nist.gov/pubs/sp/800/38/a/final). In PKCS#11 it is the `CKM_AES_OFB` mechanism, with a 16-byte IV as the parameter; in OpenSSL it is `aes-128-ofb` and friends.

[CFB](../aes-cfb/) feeds the **ciphertext** back into AES, and [CTR](../aes-ctr/) encrypts a **counter**. OFB feeds back AES's own **output**: starting from the IV, it repeatedly encrypts the previous result to get a keystream. That keystream has nothing to do with the plaintext or the ciphertext.

## 1. How it works

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 220" role="img" aria-label="OFB encryption: AES output serves both as keystream and as the input of the next AES call" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="oa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="60" y="10" width="110" height="30" rx="3" fill="#f5d17f"/>
    <rect x="60" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="250" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="440" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/>
    <rect x="136" y="122" width="44" height="28" rx="3" fill="#b9e5c6"/><rect x="326" y="122" width="44" height="28" rx="3" fill="#b9e5c6"/><rect x="516" y="122" width="44" height="28" rx="3" fill="#b9e5c6"/>
    <rect x="60" y="180" width="110" height="30" rx="3" fill="#10201f"/><rect x="250" y="180" width="110" height="30" rx="3" fill="#10201f"/><rect x="440" y="180" width="110" height="30" rx="3" fill="#10201f"/>
  </g>
  <g font-size="13" text-anchor="middle" fill="#10201f">
    <text x="115" y="30">IV</text>
    <text x="115" y="82">AES_K</text><text x="305" y="82">AES_K</text><text x="495" y="82">AES_K</text>
    <text x="158" y="141">P₀</text><text x="348" y="141">P₁</text><text x="538" y="141">P₂</text>
  </g>
  <g font-size="13" text-anchor="middle" fill="#edf1f2"><text x="115" y="200">C₀</text><text x="305" y="200">C₁</text><text x="495" y="200">C₂</text></g>
  <g font-size="11" text-anchor="middle" fill="#4a5b5c"><text x="210" y="38">O₀</text><text x="400" y="38">O₁</text></g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M115 40V60" marker-end="url(#oa)"/>
    <path d="M115 92V123" marker-end="url(#oa)"/><path d="M305 92V123" marker-end="url(#oa)"/><path d="M495 92V123" marker-end="url(#oa)"/>
    <path d="M115 106H210V46H305V60" marker-end="url(#oa)"/><path d="M305 106H400V46H495V60" marker-end="url(#oa)"/>
    <path d="M136 136H128" marker-end="url(#oa)"/><path d="M326 136H318" marker-end="url(#oa)"/><path d="M516 136H508" marker-end="url(#oa)"/>
    <path d="M115 147V178" marker-end="url(#oa)"/><path d="M305 147V178" marker-end="url(#oa)"/><path d="M495 147V178" marker-end="url(#oa)"/>
  </g>
  <g fill="#4a5b5c"><circle cx="115" cy="106" r="3"/><circle cx="305" cy="106" r="3"/></g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="115" cy="136" r="11"/><circle cx="305" cy="136" r="11"/><circle cx="495" cy="136" r="11"/></g>
  <path d="M104 136h22M115 125v22M294 136h22M305 125v22M484 136h22M495 125v22" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">OFB encryption: each AES output Oⱼ is both XORed with the plaintext and used as the input of the next AES call. Neither plaintext nor ciphertext is fed back</figcaption>
</figure>

```text
Keystream: O₀ = AES_K(IV), Oⱼ = AES_K(Oⱼ₋₁)
Encrypt:   Cⱼ = Pⱼ ⊕ Oⱼ
Decrypt:   Pⱼ = Cⱼ ⊕ Oⱼ (exactly the same operation as encryption)
If the last block is shorter than 16 bytes, only the first bytes of Oⱼ are used
```

The first block is identical to CFB-128 (both are `P₀ ⊕ AES_K(IV)`); they diverge from the second block on: CFB encrypts C₀, OFB encrypts O₀.

## 2. Properties

| Property | Notes |
|---|---|
| No padding needed | The ciphertext is as long as the plaintext |
| Keystream can be precomputed | It depends only on the key and IV, so it can all be computed before the data arrives, leaving only the XOR |
| Keystream generation is serial only | Oⱼ has to wait for Oⱼ₋₁; it can't be parallelised like CTR |
| No random access | Decrypting block j needs O₀ … Oⱼ first, j + 1 AES calls; CTR needs only 1 |
| Uses only the AES encryption direction | Decryption also uses `AES_K` |
| No error propagation | A one-bit error in the ciphertext affects only the same bit of the plaintext and doesn't spread to other bytes |
| Not self-synchronising | If a byte is lost or inserted, all the following data is misaligned and can't be recovered |

**No error propagation** was OFB's main selling point in its day: on noisy channels such as satellite links, a single bit error damages only one bit of plaintext, so error-correcting codes keep working. CBC / CFB, by contrast, amplify a one-bit error into a whole block of garbage.

From a security point of view, though, it also means an attacker can **rewrite the plaintext precisely**: flip a bit of the ciphertext and the same bit of the plaintext flips, with everything else unchanged and no error raised. As with CTR, OFB must be paired with a MAC or replaced by authenticated encryption.

## 3. The IV must be unique

OFB's keystream depends only on the key and the IV, so a repeated IV is as serious as [counter reuse in CTR](../aes-ctr/):

```text
C  = P  ⊕ KS
C′ = P′ ⊕ KS        → C ⊕ C′ = P ⊕ P′
```

The whole message leaks, not just the common prefix (compare CBC and CFB).

**Keystream overlap** is a subtler problem. OFB's keystream is a chain `IV → O₀ → O₁ → O₂ → …`. If another message's IV′ happens to equal some Oₖ on this chain, its keystream is `Oₖ₊₁, Oₖ₊₂, …` — the first message's keystream shifted by k + 1 blocks — and `P ⊕ P′` leaks just the same.

- With random IVs, the probability of such a collision is negligible;
- But if IVs are generated predictably (for example, using the last Oⱼ of the previous message as the next message's IV, which looks "natural"), the keystreams of the two messages join end to end or even overlap;
- Lab step 9 shows the case IV′ = O₀: aligning the second ciphertext one block offset from the first, knowing the first plaintext recovers the second.

Also, `Oⱼ = AES_K(Oⱼ₋₁)` iterates a random permutation, which in theory eventually enters a cycle; for a 128-bit block the expected cycle length is about 2¹²⁷ blocks, so it never happens in practice. In the early DES era OFB allowed feeding back only s < 64 bits, where cycles could be short, which is why SP 800-38A keeps only full-block-feedback OFB.

## 4. Interactive lab

The lab below breaks OFB into 9 steps: the first 4 are encryption (inputs, O₀, output feedback, XOR), steps 5–7 are the decryptor (receive, decrypt, precompute), and steps 8–9 show IV reuse and keystream overlap. In the 256-byte data block on the right, each row is one 16-byte block.

Things to try:

- "Ciphertext changed": in step 6 only byte 4 is wrong, "pay 100" becomes "pay 900", with no spreading and no error
- "1 byte lost in transit": everything from byte 4 on is garbage and never recovers (compare CFB-8's self-synchronisation)
- Step 7: the whole keystream can be computed without the ciphertext, but you can't jump straight to the last block
- Step 8: encrypt a second message with the same IV and the whole of it is recovered
- Step 9: IV′ = O₀, the keystream is offset by one block, and it's recovered just the same
- "Example → NIST SP 800-38A F.4.1": the ciphertext should be `3b3fd92eb72dad20…`, and block 1 should be `7789508d16918f03f53c52dac54ed825`

The lab's interface is currently in Chinese.

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-ofb-lab.html" title="AES_OFB lab" loading="lazy"></iframe>
<p><a href="/crypto/aes-ofb-lab.html" target="_blank" rel="noopener">Open the lab full screen in a new window ↗</a> · Use ← → to change step, space to play</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 5. The three "streaming" modes compared

CFB, OFB and CTR all use AES as a keystream generator; they differ in what is fed back:

| | [CFB](../aes-cfb/) | OFB | [CTR](../aes-ctr/) |
|---|---|---|---|
| Input to AES | Previous ciphertext segment | Previous AES output | Counter |
| Keystream depends on the data | Yes | No | No |
| Keystream can be precomputed | No | Yes | Yes |
| Parallel encryption | No | No | Yes |
| Parallel decryption | Yes | No | Yes |
| Random access | For decryption | No | Yes |
| 1 bad ciphertext bit | This segment flipped + following garbled | Only the same bit flips | Only the same bit flips |
| Recovers after a lost byte | CFB-8 does | No | No |
| Consequence of IV reuse | Common prefix leaks | Whole message leaks | Whole message leaks |
| PKCS#11 | `CKM_AES_CFB*` | `CKM_AES_OFB` | `CKM_AES_CTR` |

CTR has essentially all of OFB's advantages and can also run in parallel and seek randomly, so new designs almost always choose CTR (or the authenticated [GCM](../aes-gcm/)). Today OFB appears mainly in some older standards and legacy systems.

## References

- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final), §6.4 and Appendix F.4 (OFB test vectors)
- R. Davies, K. Parkin. *The Average Cycle Size of the Key Stream in Output Feedback Encipherment*. CRYPTO 1982
