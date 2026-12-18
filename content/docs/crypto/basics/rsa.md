---
title: "RSA 基础"
weight: 3
date: 2026-12-14
description: "用 p = 5、q = 11 这样的小素数把 RSA 完整算一遍:密钥生成、φ(n)、模逆元求 d、平方-乘加密、解密、签名,以及为什么它能还原、为什么安全。附带图形化的交互实验台。"
---

# RSA 基础

> RSA 由 Rivest、Shamir、Adleman 于 1977 年提出,是第一个实用的公钥密码算法,至今仍广泛用于 TLS 证书、代码签名和密钥封装。本页只讲算法本身,用两位数的小素数把每一步都算出来。用到的数学见[数论基础](../math/)和[代数结构](../algebra/)。

## 1. 公钥密码的想法

对称密码(如 AES)加密和解密用同一把密钥,双方得先想办法安全地共享这把密钥。公钥密码把密钥拆成两把:

| | 公钥 | 私钥 |
|---|---|---|
| 谁持有 | 公开给所有人 | 只有本人 |
| 加密 | 任何人用公钥加密 | 只有私钥能解密 |
| 签名 | 任何人用公钥验证 | 只有私钥能签名 |

要做到这一点,需要一个**陷门单向函数**:正向计算容易,反向计算很难,但知道某个秘密(陷门)后反向也变得容易。RSA 的陷门是 n 的两个素因子。

## 2. 密钥生成

| 步骤 | 做什么 | 例子 |
|---|---|---|
| 1 | 选两个不同的素数 p、q,保密 | p = 5,q = 11 |
| 2 | 模数 n = p · q,公开 | n = 55 |
| 3 | 欧拉函数 φ(n) = (p − 1)(q − 1) | φ(n) = 4 × 10 = 40 |
| 4 | 选 e,满足 1 < e < φ(n) 且 gcd(e, φ(n)) = 1 | e = 7 |
| 5 | 求 d = e⁻¹ mod φ(n) | d = 23(7 × 23 = 161 = 4 × 40 + 1) |

得到**公钥 (n, e) = (55, 7)**,**私钥 (n, d) = (55, 23)**。

几点说明:

- **φ(n) 为什么是 (p − 1)(q − 1)**:1 … n 中与 n 不互素的,只有 p 的倍数(q 个)和 q 的倍数(p 个),n 本身被数了两次,所以 φ(n) = n − p − q + 1 = (p − 1)(q − 1)。
- **e 的选择**:实际中几乎都用 e = 65537 = 2¹⁶ + 1。它是素数,二进制 `10000000000000001` 只有两个 1,加密和验签只需 17 次模乘。
- **d 的求法**:扩展欧几里得算法,见[数论基础 · 模逆元](../math/#2-最大公约数与模逆元)。

## 3. 加密与解密

```text
加密:c = mᵉ mod n        (用公钥)
解密:m = cᵈ mod n        (用私钥)
```

明文 m 必须是 0 ≤ m < n 的整数。以 m = 7 为例:

| | 计算 | 结果 |
|---|---|---|
| 加密 | 7⁷ mod 55 | c = 28 |
| 解密 | 28²³ mod 55 | m = 7 ✓ |

指数很大时不能先算幂再取模,而是用**平方-乘**:按指数的二进制位从高到低,每位先平方,是 1 再乘底数,每一步都取模。e = 7 = 111₂:

```text
位   平方            乘 m
1    1² = 1         × 7 → 7
1    7² = 49        × 7 → 343 mod 55 = 13
1    13² = 169 → 4  × 7 → 28
c = 28
```

## 4. 为什么能还原

e · d ≡ 1 (mod φ(n)),即 e · d = 1 + t · φ(n)。由**欧拉定理** m^φ(n) ≡ 1 (mod n)(gcd(m, n) = 1 时):

```text
cᵈ = (mᵉ)ᵈ = m^(e·d) = m^(1 + t·φ(n)) = m · (m^φ(n))ᵗ ≡ m · 1ᵗ = m   (mod n)
```

本例 e · d = 161 = 1 + 4 × 40,所以 7¹⁶¹ ≡ 7 (mod 55)。m 与 n 不互素时,分别在模 p 和模 q 下验证,再用中国剩余定理合起来,结论同样成立。

换个角度看:x ↦ xᵉ mod n 是 0 … n−1 的一个**置换**(一次"洗牌"),x ↦ xᵈ mod n 是它的逆置换。实验台第 9 步把这个洗牌画了出来。

## 5. 签名:反过来用

e 和 d 在公式里的地位是对称的,所以也可以先用私钥、再用公钥:

```text
签名:s = mᵈ mod n        (只有私钥持有者能算)
验证:sᵉ mod n == m ?     (任何人都能验证)
```

例:s = 7²³ mod 55 = 13,验证 13⁷ mod 55 = 7 ✓。

实际的签名不会直接对消息做这个运算,而是先哈希、再按固定格式填充,见 [SHA1_RSA_PKCS](../../algorithms/rsa-pkcs-sig/) 和 [SHA1_RSA_PKCS_PSS](../../algorithms/rsa-pss/)。

## 6. 安全性:分解 n 有多难

攻击者知道 (n, e)。如果能把 n 分解成 p × q,就能像密钥生成那样算出 φ(n) 和 d。所以 RSA 的安全性依赖于**大整数分解**的困难。

| 密钥长度(n 的位数) | 大约相当于对称密钥 | 现状 |
|---|---|---|
| 512 | — | 1999 年已被分解 |
| 1024 | 80 位 | 已不推荐 |
| 2048 | 112 位 | 当前最常用 |
| 3072 | 128 位 | 长期使用推荐 |
| 4096 | 介于 128 与 192 位之间 | |

目前公开记录中被分解的最大 RSA 数是 829 位的 RSA-250(2020 年)。量子计算机上的 Shor 算法能在多项式时间内分解,这是向后量子密码迁移的主要原因。

## 7. 实际使用时要注意

- **不能直接对消息做 mᵉ mod n**:这种"教科书 RSA"是确定性的,还能被篡改而不被发现,见 [RSA_X_509](../../algorithms/rsa-x509/)。实际加密要用 [RSA_PKCS](../../algorithms/rsa-pkcs/) 或 [RSA-PKCS-OAEP](../../algorithms/rsa-oaep/) 填充。
- **RSA 只加密短数据**:明文不能超过 n 的长度,而且很慢。实际做法是用 RSA 加密一把随机的 AES 密钥,再用 AES 加密数据(混合加密)。
- **私钥运算用 CRT 加速**:私钥里通常存了 p、q、dP、dQ、qInv,解密和签名约快 4 倍,见[数论基础 · 中国剩余定理](../math/#5-中国剩余定理crt)。
- **p、q 要足够随机且相距不能太近**,否则可以被特殊算法快速分解。

## 8. 交互实验台

下面的实验台用小素数把 RSA 的 12 个步骤逐一展开。左侧的图形展示这一步发生了什么,右侧和下方是具体的数字和计算过程。

可以试试:

- 第 3 步:把 1 … n 排成 p 行 q 列,数出 φ(n)
- 第 5 步:在模 φ(n) 的圆上每次跳 e 格,数一数跳几次落到 1,这就是 d
- 第 7、8 步:看平方-乘的中间值在模 n 的圆上怎么跳
- 第 9 步:所有 m → c 的散点图,每行每列只有一个点,说明加密可逆
- 换不同的 p、q、e 和 m,观察每一步怎么变化

<iframe id="crypto-lab" style="width:100%;height:1300px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/rsa-basics-lab.html" title="RSA 基础实验台" loading="lazy"></iframe>
<p><a href="/crypto/rsa-basics-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 9. 接下来读什么

- [RSA_X_509](../../algorithms/rsa-x509/):用真实的 2048 位密钥看原始 RSA 的问题
- [RSA_PKCS](../../algorithms/rsa-pkcs/)、[RSA-PKCS-OAEP](../../algorithms/rsa-oaep/):两种加密填充
- [SHA1_RSA_PKCS](../../algorithms/rsa-pkcs-sig/)、[SHA1_RSA_PKCS_PSS](../../algorithms/rsa-pss/):两种签名方案

## 参考

- R. Rivest, A. Shamir, L. Adleman, *A Method for Obtaining Digital Signatures and Public-Key Cryptosystems*, 1978
- [RFC 8017](https://www.rfc-editor.org/rfc/rfc8017):PKCS #1 v2.2,RSA 密码规范
- [NIST SP 800-57 Part 1](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final):密钥长度与安全强度对照
