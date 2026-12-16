---
title: "AES_ECB"
aliases: ["/docs/crypto/aes-ecb/"]
weight: 10
date: 2026-11-30
description: "AES 分组密码的内部结构(状态矩阵、SubBytes、ShiftRows、MixColumns、AddRoundKey、密钥扩展)与 ECB 模式:每块独立加密、PKCS#7 填充,以及相同明文块暴露的问题,附交互实验台。"
---

# AES_ECB

> **AES_ECB** 是以 ECB(Electronic Codebook,电子密码本)模式使用 AES。AES 标准见 [FIPS 197](https://csrc.nist.gov/pubs/fips/197/final),ECB 模式见 [NIST SP 800-38A](https://csrc.nist.gov/pubs/sp/800/38/a/final)。在 PKCS#11 里它对应机制 `CKM_AES_ECB`(不做填充,输入必须是 16 字节的整数倍),在 OpenSSL 里对应 `aes-128-ecb` 等。

前面的 RSA 都是**非对称**算法:公钥和私钥不同。AES 是**对称**算法:加密和解密用**同一把密钥**,速度比 RSA 快几个数量级,是实际加密大量数据的主力。

## 1. 分组密码与工作模式

AES 是**分组密码**:它只定义了如何用一把密钥把**一个 16 字节的块**变成另一个 16 字节的块。

```text
C = AES_K(P)       P、C 都是 16 字节;K 是 16 / 24 / 32 字节
P = AES⁻¹_K(C)
```

要加密任意长度的数据,还需要一个**工作模式**来规定"多个块怎么串起来"。ECB 是最简单的模式,后面的 CBC、CTR、GCM 都是在它的基础上解决它的问题。

| 版本 | 密钥长度 | 轮数 Nr | 轮密钥数 |
|---|---|---|---|
| AES-128 | 16 字节 | 10 | 11 |
| AES-192 | 24 字节 | 12 | 13 |
| AES-256 | 32 字节 | 14 | 15 |

## 2. AES 内部:一个块是怎么加密的

AES 把 16 字节按**列优先**排成 4×4 的**状态矩阵**(第 0–3 字节是第一列),然后做:

```text
state = P ⊕ K₀                                   初始轮
for r = 1 … Nr−1:                                 中间轮
    SubBytes → ShiftRows → MixColumns → AddRoundKey(K_r)
SubBytes → ShiftRows → AddRoundKey(K_Nr)          最后一轮(没有 MixColumns)
C = state
```

| 步骤 | 做什么 | 作用 |
|---|---|---|
| **SubBytes** | 每个字节查 S-box 替换 | 唯一的非线性部分(混淆)。S-box = GF(2⁸) 求逆 + 仿射变换 |
| **ShiftRows** | 第 r 行循环左移 r 个字节 | 把一列的字节分散到不同的列 |
| **MixColumns** | 每列左乘固定矩阵 `[2 3 1 1; 1 2 3 1; 1 1 2 3; 3 1 1 2]` | 一列中任一字节变化影响整列(扩散) |
| **AddRoundKey** | 和本轮的轮密钥逐字节异或 | 引入密钥;没有它前三步都是公开的固定变换 |

ShiftRows 和 MixColumns 配合,两轮之后输入的每一位就会影响到状态的每一个字节。最后一轮去掉 MixColumns,是为了让解密的结构与加密对称。

**密钥扩展**把原始密钥展开成 Nr + 1 个 16 字节的轮密钥。每 Nk 个字做一次 `SubWord(RotWord(w)) ⊕ Rcon`,让每个轮密钥都和原始密钥非线性相关。

**解密**按相反顺序使用逆运算:InvShiftRows、InvSubBytes、AddRoundKey、InvMixColumns,轮密钥倒序使用。

## 3. ECB 模式

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:520px;height:auto" viewBox="0 0 520 170" role="img" aria-label="ECB 模式:每个明文块用同一把密钥独立加密" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ea" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="30" y="10" width="100" height="30" rx="3" fill="#b9e5c6"/><rect x="210" y="10" width="100" height="30" rx="3" fill="#b9e5c6"/><rect x="390" y="10" width="100" height="30" rx="3" fill="#b9e5c6"/>
    <rect x="30" y="60" width="100" height="36" rx="18" fill="#e1e8ea"/><rect x="210" y="60" width="100" height="36" rx="18" fill="#e1e8ea"/><rect x="390" y="60" width="100" height="36" rx="18" fill="#e1e8ea"/>
    <rect x="30" y="120" width="100" height="30" rx="3" fill="#10201f"/><rect x="210" y="120" width="100" height="30" rx="3" fill="#10201f"/><rect x="390" y="120" width="100" height="30" rx="3" fill="#10201f"/>
  </g>
  <g font-size="13" text-anchor="middle">
    <g fill="#10201f"><text x="80" y="30">P₀</text><text x="260" y="30">P₁</text><text x="440" y="30">P₂</text>
    <text x="80" y="83">AES_K</text><text x="260" y="83">AES_K</text><text x="440" y="83">AES_K</text></g>
    <g fill="#edf1f2"><text x="80" y="140">C₀</text><text x="260" y="140">C₁</text><text x="440" y="140">C₂</text></g>
  </g>
  <g stroke="#4a5b5c" stroke-width="1.4">
    <path d="M80 40V58" marker-end="url(#ea)"/><path d="M260 40V58" marker-end="url(#ea)"/><path d="M440 40V58" marker-end="url(#ea)"/>
    <path d="M80 96V118" marker-end="url(#ea)"/><path d="M260 96V118" marker-end="url(#ea)"/><path d="M440 96V118" marker-end="url(#ea)"/>
  </g>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">ECB:每个块用同一把密钥独立加密,块与块之间没有任何联系</figcaption>
</figure>

```text
加密:Cᵢ = AES_K(Pᵢ)
解密:Pᵢ = AES⁻¹_K(Cᵢ)
```

优点是简单、可以并行、可以随机访问任意一块,单个密文块损坏只影响对应的一块。

## 4. 填充

ECB 和 CBC 只能处理 16 字节的整数倍。`CKM_AES_ECB` 本身**不填充**,由调用方保证长度;最常用的填充是 **PKCS#7**:

```text
补 n = 16 − (len mod 16) 个字节,每个字节的值都是 n     (n ∈ 1…16)
"YELLOW SUBMARINE!"(17 字节) → … ‖ 0f 0f … 0f(15 个 0f)
长度刚好是 16 的倍数时,补一整块 16 个 10
```

最后一种情况看起来浪费,但它保证了解密方总能读取最后一个字节来确定填充长度,而不会把真实数据误当成填充。

## 5. ECB 的致命问题

ECB 是**确定性**的,而且块与块独立,所以:**相同的明文块,永远得到相同的密文块**。

- **泄露结构**:攻击者不需要密钥,就能看出哪些块的内容相同。著名的"ECB 企鹅"把一张图片用 ECB 加密后,轮廓依然清晰可见;实验台里的"图案"示例在 16 行数据中复现了同样的效果。
- **可以剪切拼接**:攻击者可以调换、删除、重放密文块,解密方无法发现。例如把"pay 100 to alice"所在的块换成另一条消息里的同位置块。
- **没有完整性保护**:单块被改,只是那一块解出乱码,不会报错。

因此,**ECB 不应该用于加密超过一个块的数据**。它唯一合理的用途是加密单个随机块,例如密钥包装算法的内部步骤,或者作为实现其他模式的底层原语(CTR、GCM 内部都是"用 ECB 加密计数器块")。

## 6. 交互实验台

下面的实验台分三段:前 9 步拆开 AES 加密第 0 块的全过程(4×4 状态矩阵会在右侧逐步显示),第 10–11 步是 ECB 模式,第 12 步是解密。右边 256 字节数据块的**每一行就是一个 AES 块**。

可以试试:

- 默认明文里 "YELLOW SUBMARINE" 出现了 3 次,第 11 步中 C₀ = C₂ = C₃,同色显示
- 「示例 → 图案明文」:16 行 ASCII 图案,加密后相同的行依然相同,图形轮廓在密文里清晰可见
- 「示例 → FIPS-197 测试向量」:密文应为 `69c4e0d86a7b0430d8cdb78070b4c55a`
- 把密钥改成 48 或 64 个十六进制字符,切换到 AES-192 / AES-256,轮数变为 12 / 14
- 明文刚好 64 字节时,PKCS#7 仍会补一整块 16 个 `10`

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-ecb-lab.html" title="AES_ECB 实验台" loading="lazy"></iframe>
<p><a href="/crypto/aes-ecb-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 7. 与其他模式对比

| 模式 | 相同明文块 → 相同密文块 | 需要 IV / nonce | 可并行加密 | 完整性保护 | PKCS#11 机制 |
|---|---|---|---|---|---|
| **ECB** | **是** | 否 | 是 | 否 | `CKM_AES_ECB` |
| [CBC](../../algorithms/aes-cbc/) | 否 | 随机 IV | 否 | 否 | `CKM_AES_CBC`、`CKM_AES_CBC_PAD` |
| [CFB](../../algorithms/aes-cfb/) | 否 | 随机 IV | 否 | 否 | `CKM_AES_CFB128`、`CKM_AES_CFB8` |
| [OFB](../../algorithms/aes-ofb/) | 否 | 唯一 IV | 否 | 否 | `CKM_AES_OFB` |
| [CTR](../../algorithms/aes-ctr/) | 否 | 唯一 nonce | 是 | 否 | `CKM_AES_CTR` |
| [GCM](../../algorithms/aes-gcm/) | 否 | 唯一 nonce | 是 | **是** | `CKM_AES_GCM` |

新系统加密数据时,首选带认证的模式(GCM 或 ChaCha20-Poly1305)。

## 参考

- [FIPS 197 — Advanced Encryption Standard (AES)](https://csrc.nist.gov/pubs/fips/197/final),附录 C 为测试向量
- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final),附录 F.1 为 ECB 测试向量
- [RFC 5652 §6.3 — PKCS#7 / CMS 填充](https://www.rfc-editor.org/rfc/rfc5652#section-6.3)
- J. Daemen, V. Rijmen. *The Design of Rijndael*. Springer, 2002
