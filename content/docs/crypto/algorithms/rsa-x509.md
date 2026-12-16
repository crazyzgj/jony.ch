---
title: "RSA_X_509"
aliases: ["/docs/crypto/rsa-x509/"]
weight: 1
date: 2026-11-30
description: "原始 RSA(教科书 RSA):密钥生成、c = mᵉ mod n 的原理,以及它为什么不能直接用来加密——确定性、可延展、无法发现篡改,附交互实验台。"
---

# RSA_X_509(原始 RSA)

> **RSA_X_509** 指不加任何填充的"原始 RSA",也叫教科书 RSA(textbook RSA)。在 PKCS#11 里它对应机制 `CKM_RSA_X_509`,在 OpenSSL 里对应 `RSA_NO_PADDING`。它是 [RSA_PKCS](../../algorithms/rsa-pkcs/) 和 [RSA-PKCS-OAEP](../../algorithms/rsa-oaep/) 的底层运算:那两种方案都是先填充,再做这里的模幂。

## 1. RSA 的数学原理

**密钥生成:**

1. 选两个大素数 `p`、`q`(RSA-2048 中各 1024 位)
2. 模数 `n = p · q`,公开
3. `φ(n) = (p − 1)(q − 1)`
4. 选公钥指数 `e`,通常 `e = 65537`,要求 `gcd(e, φ(n)) = 1`
5. 私钥指数 `d = e⁻¹ mod φ(n)`,保密

得到公钥 `(n, e)`,私钥 `(n, d)`。

**加密与解密:**

```text
加密:c = mᵉ mod n
解密:m = cᵈ mod n
```

之所以能还原,是因为 `e·d ≡ 1 (mod φ(n))`,由欧拉定理 `(mᵉ)ᵈ = m^(e·d) ≡ m (mod n)`。

**一个能手算的小例子:**

| 参数 | 值 |
|---|---|
| p, q | 61, 53 |
| n = p·q | 3233 |
| φ(n) = 60 × 52 | 3120 |
| e | 17 |
| d = 17⁻¹ mod 3120 | 2753(17 × 2753 = 46801 = 15 × 3120 + 1) |
| 明文 m | 65 |
| 密文 c = 65¹⁷ mod 3233 | 2790 |
| 解密 2790²⁷⁵³ mod 3233 | 65 |

## 2. 输入格式

原始 RSA 的输入就是一个 **k 字节的整数**(k 是模数长度,RSA-2048 为 256 字节):

- 明文不足 k 字节时,在**左边补 00**。前导 00 不改变整数的值。
- 整数值必须 **小于 n**,否则无法还原。
- 解密输出也是 k 字节,接收方必须事先知道明文长度才能去掉前导 00;如果明文本身以 00 开头,就无法与补齐的 00 区分。

```text
m = 00 00 … 00 ‖ M        共 k 字节,0 ≤ m < n
c = mᵉ mod n              共 k 字节
```

## 3. 为什么不能直接用来加密数据

| 问题 | 说明 | 实验台里怎么看 |
|---|---|---|
| **确定性** | 没有随机数,同一明文永远得到同一密文。攻击者可以猜测明文、自己加密后与截获的密文比对(例如"同意/拒绝"这类只有几种可能的消息)。 | 第 3 步的"再加密一次" |
| **可延展** | 乘法同态:`(m₁·m₂)ᵉ = m₁ᵉ·m₂ᵉ`。攻击者把 c 乘以 `sᵉ`,接收方就会解出 `s·m`,全程不需要私钥。 | 选择"攻击者把密文乘以 2ᵉ" |
| **无法发现篡改** | 没有任何格式或冗余可以校验,解出什么就输出什么。 | 选择"密文被改动 1 bit" |
| **小明文** | 如果 `mᵉ < n`(例如 e = 3、m 很短),模运算不起作用,直接开 e 次方根就能得到明文。 | — |
| **广播攻击** | 同一明文用 e = 3 发给三个人,攻击者可用中国剩余定理合并三个密文,再开立方根(Håstad 攻击)。 | — |

所有这些问题,都要靠**随机化的填充**来解决:[RSA_PKCS](../../algorithms/rsa-pkcs/) 加入随机 PS 和固定格式,[RSA-PKCS-OAEP](../../algorithms/rsa-oaep/) 进一步加入哈希校验和两轮 Feistel 掩码。

## 4. 正当用途

原始 RSA 并非毫无用处,它适合作为**底层原语**:

- 上层自己完成填充(OAEP、PSS 等)后,调用原始 RSA 做模幂运算。
- **RSA-KEM**:随机选一个与 n 一样长的整数 r,发送 `rᵉ mod n`,双方再用 KDF 从 r 派生对称密钥。因为 r 本身就是均匀随机的,不需要填充。

只要明文是"由应用拼好的、未经随机填充的数据",就不应该直接交给原始 RSA。

## 5. 交互实验台

下面的实验台把原始 RSA 的 5 个步骤逐一展开。左侧原理图会**高亮当前步骤所在的位置**,右侧是 256 字节数据块的实时状态,下方是本步的公式和真实数值。

可以试试:

- 第 3 步:"再加密一次"的密文和第一次完全相同,确定性加密
- 「攻击者把密文乘以 2ᵉ」:接收方解出的正好是 2·m,而且没有任何报错
- 「密文被改动 1 bit」:输出变成 256 字节乱码,同样没有任何报错

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/x509-lab.html" title="RSA_X_509 实验台" loading="lazy"></iframe>
<p><a href="/crypto/x509-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. 三种 RSA 加密方式对比

| | RSA_X_509 | RSA_PKCS(v1.5) | RSA-PKCS-OAEP |
|---|---|---|---|
| 随机性 | 无 | PS(≥ 8 个非零随机字节) | seed(hLen 字节) |
| 冗余校验 | 无 | 00 02 头部 + 分隔符 00 | lHash + 01 分隔符 + Feistel 掩码 |
| 能否发现篡改 | 不能 | 只能发现格式不合规 | 几乎任何改动都会失败 |
| RSA-2048 最长明文 | 256 字节(值 < n) | 245 字节 | 214(SHA-1)/ 190(SHA-256)字节 |
| 安全性 | 不能单独用于加密 | 存在 Bleichenbacher 攻击,仅用于兼容旧系统 | 推荐 |

## 参考

- [RFC 8017 — PKCS #1 v2.2, §5.1 RSAEP / RSADP](https://www.rfc-editor.org/rfc/rfc8017#section-5.1)
- R. Rivest, A. Shamir, L. Adleman. *A Method for Obtaining Digital Signatures and Public-Key Cryptosystems*. CACM 1978
- D. Boneh. *Twenty Years of Attacks on the RSA Cryptosystem*. Notices of the AMS, 1999
- [维基百科:RSA 加密算法](https://zh.wikipedia.org/wiki/RSA%E5%8A%A0%E5%AF%86%E6%BC%94%E7%AE%97%E6%B3%95)
