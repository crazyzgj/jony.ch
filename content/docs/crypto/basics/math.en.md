---
title: "Mathematical foundations"
weight: 1
date: 2026-12-14
description: "The maths needed for RSA, AES and GCM: modular arithmetic, GCD and modular inverses, Euler's theorem, fast modular exponentiation, the Chinese remainder theorem, and the finite fields GF(2⁸) and GF(2¹²⁸)."
---

# Mathematical foundations

> This page covers only the maths the later articles actually use, with a small example you can work by hand for each idea. The RSA parts reuse the parameters from [RSA_X_509](../../algorithms/rsa-x509/): `p = 61, q = 53, e = 17`.

## 1. Modular arithmetic

`a mod n` is the remainder of `a` divided by `n`, a value in `0 … n−1`. If `a` and `b` leave the same remainder modulo `n`, we write `a ≡ b (mod n)` (they are congruent).

Addition, subtraction and multiplication can all reduce first and compute afterwards:

```text
(a + b) mod n = ((a mod n) + (b mod n)) mod n
(a · b) mod n = ((a mod n) · (b mod n)) mod n
```

This keeps every intermediate result below `n²`, so even huge exponents can be computed on a real machine.

**XOR is addition modulo 2.** For a single bit, `a ⊕ b = (a + b) mod 2`. So the XOR that appears everywhere in symmetric cryptography is a kind of modular arithmetic too: it satisfies `x ⊕ k ⊕ k = x`, which is why stream ciphers and the modes of operation can recover the plaintext.

## 2. GCD and modular inverses

**Modular inverse**: if `a · x ≡ 1 (mod n)`, then `x` is the inverse of `a` modulo `n`, written `a⁻¹ mod n`. It exists exactly when `gcd(a, n) = 1` (the two are coprime).

RSA's private exponent `d = e⁻¹ mod φ(n)` is a modular inverse, found with the **extended Euclidean algorithm**. For `e = 17, φ(n) = 3120`:

```text
Divide repeatedly:                Substitute back:
3120 = 17 × 183 + 9               1 = 9 − 8
  17 =  9 ×   1 + 8                 = 9 − (17 − 9)      = 2·9 − 17
   9 =  8 ×   1 + 1                 = 2·(3120 − 183·17) − 17
   8 =  1 ×   8 + 0                 = 2·3120 − 367·17
```

So `17 × (−367) ≡ 1 (mod 3120)`, and `d = −367 + 3120 = 2753`.

## 3. Euler's totient and Euler's theorem

**Euler's totient** `φ(n)` counts the numbers in `1 … n` that are coprime to `n`. For a prime `p`, `φ(p) = p − 1`; for a product of two distinct primes, `φ(p·q) = (p − 1)(q − 1)`. For example `φ(3233) = 60 × 52 = 3120`.

**Euler's theorem**: if `gcd(a, n) = 1`, then

```text
a^φ(n) ≡ 1 (mod n)
```

When `n` is prime this is **Fermat's little theorem**, `a^(p−1) ≡ 1 (mod p)`.

**Why RSA decryption works**: `e·d ≡ 1 (mod φ(n))`, that is `e·d = 1 + k·φ(n)`, so

```text
(mᵉ)ᵈ = m^(1 + k·φ(n)) = m · (m^φ(n))ᵏ ≡ m · 1ᵏ = m (mod n)
```

(When `m` is not coprime to `n`, checking modulo `p` and modulo `q` separately with the Chinese remainder theorem gives the same result.)

Knowing `n` is easy, but without factoring it into `p` and `q` you cannot compute `φ(n)`, and so cannot find `d`. RSA's security rests on the **difficulty of factoring large integers**.

## 4. Fast modular exponentiation (square-and-multiply)

You can't compute `m^e` first and reduce afterwards: a 2048-bit number raised to the 65537th power is astronomically large. Instead, walk the exponent's binary digits, **squaring repeatedly and reducing at every step**.

For `65¹⁷ mod 3233`, with `17 = 10001₂ = 16 + 1`:

| Step | Computation | Result |
|---|---|---|
| 65¹ | | 65 |
| 65² | 65² mod 3233 | 992 |
| 65⁴ | 992² mod 3233 | 1232 |
| 65⁸ | 1232² mod 3233 | 1547 |
| 65¹⁶ | 1547² mod 3233 | 789 |
| 65¹⁷ = 65¹⁶ · 65¹ | 789 × 65 mod 3233 | **2790** |

A `k`-bit exponent needs at most `k` squarings and `k` multiplications. That is why `e = 65537 = 10000000000000001₂` is popular: it has only two 1 bits, so encryption takes 16 squarings and a single multiplication.

## 5. Chinese remainder theorem (CRT)

If `p` and `q` are coprime, a number modulo `n = p·q` is uniquely determined by its remainders modulo `p` and modulo `q`. RSA's private-key operation uses this to replace one large computation modulo `n` with two smaller ones modulo `p` and `q`, about 4 times faster. That is what the `dP`, `dQ` and `qInv` fields of a PKCS#1 private key are for:

```text
dP = d mod (p−1)     dQ = d mod (q−1)     qInv = q⁻¹ mod p
m₁ = c^dP mod p      m₂ = c^dQ mod q
h  = qInv · (m₁ − m₂) mod p
m  = m₂ + h · q
```

Checking with `c = 2790`:

| Quantity | Value |
|---|---|
| dP = 2753 mod 60 | 53 |
| dQ = 2753 mod 52 | 49 |
| qInv = 53⁻¹ mod 61 | 38 (53 × 38 = 2014 = 33 × 61 + 1) |
| m₁ = 2790⁵³ mod 61 | 4 |
| m₂ = 2790⁴⁹ mod 53 | 12 |
| h = 38 × (4 − 12) mod 61 | 1 |
| m = 12 + 1 × 53 | **65** |

## 6. Primes and primality testing

RSA needs two random primes of 1024 bits or more. Primes are common enough (roughly one in every `ln N` numbers) that the method is simple: pick a random odd number, test whether it is prime, and move on to the next candidate if not.

The test is the probabilistic **Miller–Rabin** algorithm, based on Fermat's little theorem and a stronger form of it. A composite number passes one round with probability at most 1/4, so after a few dozen rounds the chance of error is negligible. Factoring `n`, on the other hand, has no known efficient algorithm. That asymmetry is exactly what RSA relies on.

## 7. The finite field GF(2⁸): byte arithmetic in AES

AES treats each byte as a polynomial whose coefficients are 0 or 1. For example `0x57 = 01010111₂` is `x⁶ + x⁴ + x² + x + 1`.

- **Addition**: add coefficients modulo 2, which is **bitwise XOR**. `0x57 + 0x83 = 0xD4`.
- **Multiplication**: multiply the polynomials, then reduce modulo the irreducible polynomial `x⁸ + x⁴ + x³ + x + 1` (`0x11B`). The result is again one byte.

Multiplication is built on **xtime** (multiply by `x`, i.e. by `0x02`): shift left one bit, and if a bit falls off the top, XOR with `0x1B`. Any product can be assembled from xtime and XOR:

```text
0x57 · 0x02 = 0xAE
0x57 · 0x13 = 0x57 · (0x10 ⊕ 0x02 ⊕ 0x01) = 0xFE
0x57 · 0x83 = 0xC1            (the example from FIPS 197)
```

Every non-zero byte has a multiplicative inverse in this field, for example `0x53⁻¹ = 0xCA`. Where AES uses it:

| AES step | Finite-field operation |
|---|---|
| SubBytes | S-box = inverse in GF(2⁸) + an affine transformation |
| MixColumns | each column multiplied by a matrix of `0x01`, `0x02`, `0x03` |
| AddRoundKey | addition in GF(2⁸), i.e. XOR |
| Key expansion | the round constants `Rcon` are successive powers of `0x02` |

## 8. The finite field GF(2¹²⁸): authentication in GCM

GHASH in [AES_GCM](../../algorithms/aes-gcm/) treats each 16-byte block as an element of GF(2¹²⁸), reduced modulo `x¹²⁸ + x⁷ + x² + x + 1`. The authentication tag comes from evaluating a polynomial in the ciphertext blocks at the hash subkey `H`:

```text
GHASH = ((X₁ · H ⊕ X₂) · H ⊕ … ⊕ Xₘ) · H
```

Addition is again XOR, and multiplication is polynomial multiplication with reduction. Note that GCM uses a **bit-reflected** convention: the first bit of a block is the coefficient of `x⁰`, which is why implementations write the reduction constant as starting with `0xE1`.

## 9. Which articles use which maths

| Concept | Used in |
|---|---|
| Modular arithmetic, fast modular exponentiation | [RSA_X_509](../../algorithms/rsa-x509/) and every RSA padding and signature scheme |
| Modular inverses, Euler's theorem | RSA key generation and why decryption is correct |
| Chinese remainder theorem | CRT decryption in [RSA-PKCS-OAEP](../../algorithms/rsa-oaep/) |
| XOR (addition in GF(2)) | every mode of operation, and the [MGF1](../../algorithms/mgf1/) mask |
| GF(2⁸) | the S-box and MixColumns in [AES_ECB](../../algorithms/aes-ecb/) |
| GF(2¹²⁸) | GHASH in [AES_GCM](../../algorithms/aes-gcm/) |

## References

- [FIPS 197](https://csrc.nist.gov/pubs/fips/197/final): the AES standard; section 4 covers GF(2⁸) arithmetic
- [RFC 8017](https://www.rfc-editor.org/rfc/rfc8017): PKCS#1 v2.2, RSA and the CRT private-key representation
- [NIST SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final): GCM and GHASH
- [FIPS 186-5](https://csrc.nist.gov/pubs/fips/186-5/final) Appendix B: prime generation and Miller–Rabin testing
