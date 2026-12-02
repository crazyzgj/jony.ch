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

## 非对称加密 · RSA

建议按顺序阅读:先看不加填充的原始 RSA 有什么问题,再看两种填充方案如何解决。

- [RSA_X_509](rsa-x509/):原始 RSA(教科书 RSA)。密钥生成与模幂原理,以及确定性、可延展、无法发现篡改等问题。
- [RSA_PKCS](rsa-pkcs/):PKCS#1 v1.5 加密填充。00 02 ‖ PS ‖ 00 ‖ M 的格式校验,以及 Bleichenbacher 填充预言机攻击。
- [RSA-PKCS-OAEP](rsa-oaep/):最优非对称加密填充。两轮 Feistel 结构、MGF1 掩码、label 校验与 CRT 解密。


## 数字签名 · RSA

签名的方向与加密相反:签名方用**私钥**,任何人都可以用**公钥**验证。

- [SHA1_RSA_PKCS](rsa-pkcs-sig/):PKCS#1 v1.5 签名。DigestInfo、00 01 FF…FF 00 固定填充,验证时重新编码整体比较,以及宽松解析导致的签名伪造。
- [SHA1_RSA_PKCS_PSS](rsa-pss/):RSA-PSS 概率签名。mHash、随机 salt、MGF1 掩码与 bc 尾字节,以及验证时如何重算哈希比较。

## 基础构件

- [MGF1](mgf1/):掩码生成函数。用计数器模式把短 seed 扩展成任意长度的掩码,OAEP 的 G/H 与 PSS 的 MGF 都是它。

## 对称加密 · AES

- [AES_ECB](aes-ecb/):AES 分组密码本身(4×4 状态矩阵、SubBytes / ShiftRows / MixColumns / AddRoundKey、密钥扩展),以及最简单的 ECB 模式为什么会暴露相同的明文块。
- [AES_CBC](aes-cbc/):用 IV 和前一块密文把块串起来。IV 的要求、PKCS#7 填充,以及位翻转、IV 篡改和填充预言机攻击。
- [AES_CFB](aes-cfb/):密文反馈模式。移位寄存器与段长(CFB-128 / CFB-8),加密串行、解密并行,错误传播与 CFB-8 的自同步。
- [AES_OFB](aes-ofb/):输出反馈模式。反复加密 AES 的输出得到与数据无关的密钥流;可预计算但只能串行生成,误码不扩散,以及 IV 重用与密钥流重叠。
- [AES_CTR](aes-ctr/):计数器模式,把 AES 变成流密码。不需要填充、可并行、可随机访问;计数器块的布局与回绕,以及计数器重用和位翻转的后果。
- [AES_GCM](aes-gcm/):认证加密。计数器模式加密 + GHASH 认证、AAD 与标签、先验证再解密,以及 IV 重用为什么是致命错误。

## 对称加密 · DES / 3DES

- [DES3_ECB](des3-ecb/):3DES(TDEA)。DES 的 16 轮 Feistel、F 函数与 S 盒、子密钥;3DES 为什么是加密-解密-加密、中间相遇攻击、双密钥与三密钥,以及 64 位分组的 Sweet32 问题。

## 哈希与消息认证

- SHA-256 / HMAC(待更新)

## 椭圆曲线

- ECDH / ECDSA(待更新)
