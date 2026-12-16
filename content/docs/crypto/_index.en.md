---
title: "Cryptography"
weight: 7
bookCollapseSection: false
bookWide: true
cascade:
  bookWide: true
---

# Cryptography

Common cryptographic algorithms, taken apart one at a time: first the principle and a diagram, then an interactive lab where you work through the calculation step by step. Every intermediate value in the labs is computed live in your browser.

The section has two parts. Read the fundamentals first, then the algorithms:

## [Fundamentals](basics/)

The mathematical tools that every algorithm relies on.

- [Mathematical foundations](basics/math/): modular arithmetic, GCD and modular inverses, Euler's theorem, fast modular exponentiation, the Chinese remainder theorem, and the finite fields GF(2⁸) and GF(2¹²⁸) used by AES and GCM.

## [Algorithms](algorithms/)

Typical cryptographic algorithms: RSA encryption and signatures, and the AES and 3DES block ciphers with their modes of operation.

- **RSA encryption**: [RSA_X_509](algorithms/rsa-x509/), [RSA_PKCS](algorithms/rsa-pkcs/), [RSA-PKCS-OAEP](algorithms/rsa-oaep/)
- **RSA signatures**: [SHA1_RSA_PKCS](algorithms/rsa-pkcs-sig/), [SHA1_RSA_PKCS_PSS](algorithms/rsa-pss/)
- **Building blocks**: [MGF1](algorithms/mgf1/)
- **AES**: [AES_ECB](algorithms/aes-ecb/), [AES_CBC](algorithms/aes-cbc/), [AES_CFB](algorithms/aes-cfb/), [AES_OFB](algorithms/aes-ofb/), [AES_CTR](algorithms/aes-ctr/), [AES_GCM](algorithms/aes-gcm/)
- **DES / 3DES**: [DES3_ECB](algorithms/des3-ecb/)
- Hashing and message authentication: SHA-256 / HMAC (coming soon)
- Elliptic curves: ECDH / ECDSA (coming soon)
