---
title: "AES_GCM"
aliases: ["/docs/crypto/aes-gcm/"]
weight: 15
date: 2026-11-30
description: "AES-GCM 认证加密:计数器模式加密 + GHASH 认证,AAD、标签与先验证再解密;以及 IV 重用为什么是致命错误,附交互实验台。"
---

# AES_GCM

> **AES_GCM** 是以 GCM(Galois/Counter Mode,伽罗瓦/计数器模式)使用 AES,定义见 [NIST SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final)。在 PKCS#11 里对应机制 `CKM_AES_GCM`,参数 `CK_GCM_PARAMS` 包含 IV、AAD 和标签长度;在 OpenSSL 里对应 `aes-128-gcm` 等。TLS 1.3、IPsec、SSH、WPA3 都以它为主力算法。

[AES_ECB](../aes-ecb/) 会暴露相同的明文块,[AES_CBC](../aes-cbc/) 解决了这个问题,但两者都**只能保密,不能发现篡改**。GCM 是一种**认证加密**(AEAD,Authenticated Encryption with Associated Data)模式:一次运算同时完成加密和认证。

## 1. 结构:CTR 加密 + GHASH 认证

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:620px;height:auto" viewBox="0 0 620 330" role="img" aria-label="GCM 结构:计数器模式加密与 GHASH 认证" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ga" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="20" y="10" width="90" height="28" rx="3" fill="#f5d17f"/><rect x="200" y="10" width="90" height="28" rx="3" fill="#f5d17f"/><rect x="380" y="10" width="90" height="28" rx="3" fill="#f5d17f"/>
    <rect x="20" y="58" width="90" height="28" rx="14" fill="#e1e8ea"/><rect x="200" y="58" width="90" height="28" rx="14" fill="#e1e8ea"/><rect x="380" y="58" width="90" height="28" rx="14" fill="#e1e8ea"/>
    <rect x="140" y="100" width="40" height="26" rx="3" fill="#b9e5c6"/><rect x="320" y="100" width="40" height="26" rx="3" fill="#b9e5c6"/>
    <rect x="200" y="146" width="90" height="28" rx="3" fill="#10201f"/><rect x="380" y="146" width="90" height="28" rx="3" fill="#10201f"/>
    <rect x="20" y="196" width="90" height="28" rx="3" fill="#b7d3f3"/>
    <rect x="490" y="240" width="110" height="28" rx="3" fill="#e1e8ea"/>
    <rect x="200" y="294" width="90" height="28" rx="3" fill="#f4bed3"/>
  </g>
  <g font-size="12" text-anchor="middle" fill="#10201f">
    <text x="65" y="29">J₀</text><text x="245" y="29">J₀+1</text><text x="425" y="29">J₀+2</text>
    <text x="65" y="77">AES_K</text><text x="245" y="77">AES_K</text><text x="425" y="77">AES_K</text>
    <text x="160" y="118">P₁</text><text x="340" y="118">P₂</text>
    <text x="65" y="215">AAD</text><text x="545" y="259">len(A)‖len(C)</text><text x="245" y="313">标签 T</text>
  </g>
  <g font-size="12" text-anchor="middle" fill="#edf1f2"><text x="245" y="165">C₁</text><text x="425" y="165">C₂</text></g>
  <g stroke="#4a5b5c" stroke-width="1.3" fill="none">
    <path d="M110 24H198" marker-end="url(#ga)"/><path d="M290 24H378" marker-end="url(#ga)"/>
    <path d="M65 38V56" marker-end="url(#ga)"/><path d="M245 38V56" marker-end="url(#ga)"/><path d="M425 38V56" marker-end="url(#ga)"/>
    <path d="M245 86V103" marker-end="url(#ga)"/><path d="M425 86V103" marker-end="url(#ga)"/>
    <path d="M180 113H234" marker-end="url(#ga)"/><path d="M360 113H414" marker-end="url(#ga)"/>
    <path d="M245 124V144" marker-end="url(#ga)"/><path d="M425 124V144" marker-end="url(#ga)"/>
    <path d="M65 224V242H234" marker-end="url(#ga)"/>
    <path d="M245 174V231" marker-end="url(#ga)"/><path d="M425 174V231" marker-end="url(#ga)"/>
    <path d="M256 242H414" marker-end="url(#ga)"/><path d="M436 242H488" marker-end="url(#ga)"/>
    <path d="M545 268V283H256" marker-end="url(#ga)"/>
    <path d="M20 72H8V283H234" marker-end="url(#ga)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="245" cy="113" r="10"/><circle cx="425" cy="113" r="10"/><circle cx="245" cy="283" r="10"/></g>
  <path d="M235 113h20M245 103v20M415 113h20M425 103v20M235 283h20M245 273v20" stroke="#b3261e"/>
  <g fill="#b5e3e8" stroke="#0a7a85"><circle cx="245" cy="242" r="11"/><circle cx="425" cy="242" r="11"/></g>
  <g font-size="9" text-anchor="middle" fill="#10201f"><text x="245" y="245">·H</text><text x="425" y="245">·H</text></g>
  <text x="255" y="212" font-size="11" fill="#4a5b5c">GHASH:逐块异或后乘以 H</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">GCM:上半部分是计数器模式加密,下半部分 GHASH 认证 AAD 与密文,结果再用 AES_K(J₀) 遮住得到标签</figcaption>
</figure>

```text
H   = AES_K(0¹²⁸)                         哈希子密钥
J₀  = IV ‖ 00000001                       IV 为 96 位时
C   = P ⊕ (AES_K(J₀+1) ‖ AES_K(J₀+2) ‖ …)  计数器模式加密,不需要填充
S   = GHASH_H(pad(A) ‖ pad(C) ‖ [len(A)]₆₄ ‖ [len(C)]₆₄)
T   = AES_K(J₀) ⊕ S                       16 字节认证标签
发送:IV ‖ A ‖ C ‖ T
```

**加密部分([CTR 模式](../aes-ctr/))**:把计数器块逐个用 AES 加密,得到密钥流,再和明文异或。与 ECB、CBC 不同,AES 在这里只用来生成密钥流,所以:

- 不需要填充,密文和明文一样长;
- 加密和解密都可以完全并行,密钥流还可以预先计算;
- 解密时也只用 AES 的**加密**方向,不需要 AES 逆运算。

**认证部分(GHASH)**:在 GF(2¹²⁸) 上做多项式求值。X₀ = 0,每一块 `Xᵢ = (Xᵢ₋₁ ⊕ Bᵢ) · H`,最后结果等于 `Σ Bᵢ · Hⁿ⁻ⁱ⁺¹`。任何一位输入的变化都会改变结果,而不知道 H 的人无法预测结果。

## 2. AAD:只认证、不加密

AAD(Additional Authenticated Data,附加认证数据)不加密,原样发送,但**受标签保护**,改一位就会验证失败。典型用途:

- 协议报文头、序号、版本号(接收方需要明文读取,但不允许被篡改);
- TLS 1.3 的记录头、IPsec ESP 的 SPI 和序号;
- 把密文"绑定"到某个上下文,例如数据库里把行 ID 作为 AAD,防止密文被挪到另一行。

长度块 `[len(A)]₆₄ ‖ [len(C)]₆₄` 防止攻击者在 AAD 和密文之间挪动边界。

## 3. 解密:先验证,再解密

```text
1. 用收到的 A′、C′ 重算 T″ = AES_K(J₀) ⊕ GHASH_H(A′, C′)
2. 常数时间比较 T″ 与收到的 T′
3. 不一致 → 返回认证失败,不输出任何明文
4. 一致   → P = C′ ⊕ 密钥流
```

这正是 GCM 与 CBC 的根本区别。实验台里把密文第 4 字节异或 `08`:如果像 CBC 那样不验证就解密,"pay 100" 会被精确地改成 "pay 900";而 GCM 在第 2 步就发现标签不一致,整条消息被拒绝。PKCS#11 中验证失败返回 `CKR_ENCRYPTED_DATA_INVALID`。

## 4. IV 的要求:绝对不能重复

GCM 对 IV(nonce)的要求比 CBC 严格得多:**同一把密钥下,IV 永远不能重复**。它不需要随机,但必须唯一。

一旦重复,两条消息的密钥流完全相同:

```text
C  = P  ⊕ KS
C′ = P′ ⊕ KS        → C ⊕ C′ = P ⊕ P′
```

- **保密性丧失**:知道其中一条明文,就能直接算出另一条(实验台第 12 步)。
- **认证完全失效**:攻击者可以由两组 (C, T) 列出关于 H 的多项式方程并解出 H(Joux 的"forbidden attack"),之后就能为任意消息伪造合法标签。

实践建议:

| 做法 | 说明 |
|---|---|
| 96 位 IV | 其他长度需要额外做一次 GHASH 来生成 J₀,不推荐 |
| 计数器 IV | 发送方维护一个单调递增的计数器,保证不重复,最可靠 |
| 随机 IV | 96 位随机数,同一密钥下的消息数量应远小于 2³²(NIST 要求) |
| 换密钥 | 消息量很大时定期更换密钥;或者使用抗 nonce 误用的 AES-GCM-SIV(RFC 8452) |

## 5. 参数与限制

| 参数 | 取值 |
|---|---|
| 密钥 | 128 / 192 / 256 位 |
| IV | 推荐 96 位 |
| 标签 | 推荐 128 位;最短 96 位,32 / 64 位只在特殊场景下允许 |
| 单条消息最长 | 2³⁹ − 256 位(约 64 GB),计数器是 32 位的 |
| AAD 最长 | 2⁶⁴ − 1 位 |

PKCS#11 的 `CK_GCM_PARAMS` 包括 `pIv / ulIvLen`、`pAAD / ulAADLen` 和 `ulTagBits`,`C_Encrypt` 输出的是密文后面直接接标签。

## 6. 交互实验台

下面的实验台把 GCM 拆成 12 步:前 8 步是加密方(输入、H、J₀、密钥流、异或、GHASH 输入、GHASH、标签),第 9–11 步是解密方(收到、验证、解密),第 12 步演示 IV 重用的后果。右边 256 字节数据块的每一行就是一个 16 字节的块。

可以试试:

- 「密文被改动」:第 10 步标签不一致,第 11 步不输出任何明文;作为对比会显示"如果不验证就解密"得到的 "pay 900 to alice"
- 「AAD 被改动」:AAD 没有加密,但同样会导致验证失败
- 「随机生成」IV:密文和标签全部改变
- 第 12 步:同一个 IV 加密第二条消息,已知第一条明文就能还原第二条
- 「示例 → GCM 规范 Test Case 4」:密文应以 `42831ec2…` 开头,标签为 `5bc94fbc3221a5db94fae95ae7121a47`

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-gcm-lab.html" title="AES_GCM 实验台" loading="lazy"></iframe>
<p><a href="/crypto/aes-gcm-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 7. 三种模式对比

| | [ECB](../aes-ecb/) | [CBC](../aes-cbc/) | GCM |
|---|---|---|---|
| 相同明文块 → 相同密文块 | 是 | 否 | 否 |
| 填充 | 需要 | 需要 | 不需要 |
| IV / nonce | 不需要 | 不可预测 | 唯一(绝不能重复) |
| 加密并行 | 可以 | 不可以 | 可以 |
| 解密并行 | 可以 | 可以 | 可以 |
| 用到 AES 逆运算 | 是 | 是 | 否 |
| 完整性保护 | 无 | 无 | 有(128 位标签) |
| 典型攻击 | 模式泄露、剪切拼接 | 位翻转、填充预言机 | IV 重用 |
| PKCS#11 | `CKM_AES_ECB` | `CKM_AES_CBC(_PAD)` | `CKM_AES_GCM` |

## 参考

- [NIST SP 800-38D — Recommendation for Block Cipher Modes of Operation: GCM and GMAC](https://csrc.nist.gov/pubs/sp/800/38/d/final)
- D. McGrew, J. Viega. *The Galois/Counter Mode of Operation (GCM)*,含 Test Case 1–18
- A. Joux. *Authentication Failures in NIST version of GCM*(forbidden attack),2006
- [RFC 5116 — An Interface and Algorithms for Authenticated Encryption](https://www.rfc-editor.org/rfc/rfc5116)
- [RFC 8452 — AES-GCM-SIV: Nonce Misuse-Resistant Authenticated Encryption](https://www.rfc-editor.org/rfc/rfc8452)
