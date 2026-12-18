---
title: "Cryptography 密码学"
weight: 7
bookCollapseSection: false
bookWide: true
cascade:
  bookWide: true
---

# Cryptography 密码学

逐个拆解常用的加密算法:先讲原理图,再用交互实验台一步步亲手算一遍。实验台里的每个中间值都是浏览器当场算出来的真实结果。

栏目分为两部分,建议先读基础,再读算法:

## [密码学基础](basics/)

后面所有算法都要用到的数学工具,以及 RSA 和椭圆曲线这两大公钥密码的基本原理。

- [数论基础](basics/math/):模运算、最大公约数与模逆元、欧拉定理、快速模幂、中国剩余定理、素数与素性检测。
- [代数结构:群、环、域](basics/algebra/):群、循环群与生成元、拉格朗日定理、环与零因子、域,以及 AES / GCM 用到的有限域 GF(2⁸)、GF(2¹²⁸)。
- [RSA 基础](basics/rsa/):用小素数完整算一遍 RSA:密钥生成、平方-乘加密、解密、签名,以及为什么安全。
- [椭圆曲线基础](basics/ecc/):点加法的几何意义、有限域上的曲线、点乘与离散对数难题、ECDH 密钥交换。

## [算法](algorithms/)

典型的密码算法:RSA 加密与签名,AES、3DES 分组密码及其工作模式。

- **RSA 加密**:[RSA_X_509](algorithms/rsa-x509/)、[RSA_PKCS](algorithms/rsa-pkcs/)、[RSA-PKCS-OAEP](algorithms/rsa-oaep/)
- **RSA 签名**:[SHA1_RSA_PKCS](algorithms/rsa-pkcs-sig/)、[SHA1_RSA_PKCS_PSS](algorithms/rsa-pss/)
- **构件**:[MGF1](algorithms/mgf1/)
- **AES**:[AES_ECB](algorithms/aes-ecb/)、[AES_CBC](algorithms/aes-cbc/)、[AES_CFB](algorithms/aes-cfb/)、[AES_OFB](algorithms/aes-ofb/)、[AES_CTR](algorithms/aes-ctr/)、[AES_GCM](algorithms/aes-gcm/)
- **DES / 3DES**:[DES3_ECB](algorithms/des3-ecb/)
- 哈希与消息认证:SHA-256 / HMAC(待更新)
- 椭圆曲线:ECDH / ECDSA(待更新)
