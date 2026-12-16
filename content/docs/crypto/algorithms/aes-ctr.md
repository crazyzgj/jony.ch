---
title: "AES_CTR"
aliases: ["/docs/crypto/aes-ctr/"]
weight: 14
date: 2026-12-01
description: "AES 的 CTR 计数器模式:把分组密码变成流密码,不需要填充、加解密并行、可随机访问;计数器块的布局与位数、计数器重用与回绕的后果,以及为什么 CTR 无法发现篡改,附交互实验台。"
---

# AES_CTR

> **AES_CTR** 是以 CTR(Counter,计数器)模式使用 AES,定义见 [NIST SP 800-38A §6.5](https://csrc.nist.gov/pubs/sp/800/38/a/final)。在 PKCS#11 里对应机制 `CKM_AES_CTR`,参数 `CK_AES_CTR_PARAMS` 包含 16 字节的初始计数器块 `cb` 和计数器位数 `ulCounterBits`;在 OpenSSL 里对应 `aes-128-ctr` 等。

[AES_ECB](../aes-ecb/) 和 [AES_CBC](../aes-cbc/) 都是把**明文**送进 AES。CTR 换了一个思路:AES 不碰明文,只用来加密一串递增的计数器,得到一段**密钥流**,再和明文异或。这样分组密码就变成了流密码。

## 1. 原理

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 220" role="img" aria-label="CTR 加密:计数器块用 AES 加密得到密钥流,再与明文异或" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ra" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="60" y="10" width="110" height="30" rx="3" fill="#f5d17f"/><rect x="250" y="10" width="110" height="30" rx="3" fill="#f5d17f"/><rect x="440" y="10" width="110" height="30" rx="3" fill="#f5d17f"/>
    <rect x="60" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="250" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="440" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/>
    <rect x="20" y="116" width="48" height="28" rx="3" fill="#b9e5c6"/><rect x="210" y="116" width="48" height="28" rx="3" fill="#b9e5c6"/><rect x="400" y="116" width="48" height="28" rx="3" fill="#b9e5c6"/>
    <rect x="60" y="178" width="110" height="30" rx="3" fill="#10201f"/><rect x="250" y="178" width="110" height="30" rx="3" fill="#10201f"/><rect x="440" y="178" width="110" height="30" rx="3" fill="#10201f"/>
  </g>
  <g font-size="13" text-anchor="middle" fill="#10201f">
    <text x="115" y="30">CTR₀</text><text x="305" y="30">CTR₀+1</text><text x="495" y="30">CTR₀+2</text>
    <text x="115" y="82">AES_K</text><text x="305" y="82">AES_K</text><text x="495" y="82">AES_K</text>
    <text x="44" y="135">P₀</text><text x="234" y="135">P₁</text><text x="424" y="135">P₂</text>
  </g>
  <g font-size="13" text-anchor="middle" fill="#edf1f2"><text x="115" y="198">C₀</text><text x="305" y="198">C₁</text><text x="495" y="198">C₂</text></g>
  <g font-size="11" text-anchor="middle" fill="#4a5b5c"><text x="210" y="20">+1</text><text x="400" y="20">+1</text>
    <text x="140" y="112">S₀</text><text x="330" y="112">S₁</text><text x="520" y="112">S₂</text></g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M170 25H248" marker-end="url(#ra)"/><path d="M360 25H438" marker-end="url(#ra)"/>
    <path d="M115 40V60" marker-end="url(#ra)"/><path d="M305 40V60" marker-end="url(#ra)"/><path d="M495 40V60" marker-end="url(#ra)"/>
    <path d="M115 92V117" marker-end="url(#ra)"/><path d="M305 92V117" marker-end="url(#ra)"/><path d="M495 92V117" marker-end="url(#ra)"/>
    <path d="M68 130H102" marker-end="url(#ra)"/><path d="M258 130H292" marker-end="url(#ra)"/><path d="M448 130H482" marker-end="url(#ra)"/>
    <path d="M115 141V176" marker-end="url(#ra)"/><path d="M305 141V176" marker-end="url(#ra)"/><path d="M495 141V176" marker-end="url(#ra)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="115" cy="130" r="11"/><circle cx="305" cy="130" r="11"/><circle cx="495" cy="130" r="11"/></g>
  <path d="M104 130h22M115 119v22M294 130h22M305 119v22M484 130h22M495 119v22" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">CTR 加密:计数器块逐个加 1,用 AES 加密得到密钥流 Sᵢ,再和明文异或。解密时图完全一样,只是把 P 和 C 对调</figcaption>
</figure>

```text
计数器:CTRᵢ = CTR₀ + i(只递增计数器部分)
密钥流:Sᵢ = AES_K(CTRᵢ)
加密:Cᵢ = Pᵢ ⊕ Sᵢ
解密:Pᵢ = Cᵢ ⊕ Sᵢ(与加密完全相同的运算)
最后一块不足 16 字节时,只用 Sᵢ 的前几个字节
```

由此带来几个和 ECB / CBC 完全不同的性质:

- **不需要填充**:密文和明文一样长,最后一块截断即可。
- **加密、解密都能完全并行**:每块只依赖自己的计数器。
- **密钥流可以预先计算**:它和明文无关,数据到来之前就能算好。
- **随机访问**:要解密第 i 块,直接算 `AES_K(CTR₀ + i)`,不用处理前面的块。磁盘加密、大文件分段读取、视频拖动播放都依赖这一点。
- **只用 AES 的加密方向**:硬件或代码里不需要实现 AES 逆运算。

## 2. 计数器块:nonce + 计数器

16 字节的计数器块通常分成两部分:前面固定的 **nonce**(每条消息不同),后面逐块加 1 的**计数器**。

| 布局 | nonce | 计数器 | 单条消息最长 | 用在 |
|---|---|---|---|---|
| RFC 3686 | 4 字节 nonce + 8 字节 IV | 32 位,从 1 开始 | 2³² 块 = 64 GB | IPsec ESP |
| GCM 内部 | 12 字节 IV | 32 位 | 约 64 GB | [AES_GCM](../aes-gcm/) |
| 64 / 64 | 8 字节 | 64 位 | 实际上无限 | 很多文件 / 磁盘加密方案 |
| 整块计数 | 无 | 128 位 | 实际上无限 | NIST SP 800-38A 的测试向量 |

PKCS#11 的 `CK_AES_CTR_PARAMS` 用 `ulCounterBits` 说明最低多少位是计数器:只有这几位参与 "+1",高位(nonce 部分)保持不变。

**计数器回绕**。计数器部分只有 n 位,加到 2ⁿ − 1 之后会回绕到 0。回绕后的计数器块可能和本消息或别的消息已经用过的重复,于是密钥流重复(见下一节)。所以单条消息的长度不能超过 2ⁿ 块,超出时实现必须报错,不能悄悄回绕。实验台的「32 位计数器回绕」示例从 `…fffffffe` 开始,第 2 块就回绕到了 `…00000000`。

## 3. 唯一的要求:计数器块永远不能重复

CTR 本质上是一个流密码:同一把密钥、同一个计数器块,产生同一段密钥流。如果两条消息用了重叠的计数器区间:

```text
C  = P  ⊕ KS
C′ = P′ ⊕ KS        → C ⊕ C′ = P ⊕ P′
```

密钥流被完全抵消。知道一条明文就能直接算出另一条;即使两条都不知道,只要明文是自然语言或固定格式,往往也能从 P ⊕ P′ 把两条一起猜出来(和"一次一密的密钥用了两次"完全一样)。

与 CBC 的 IV 相比:

| | CBC 的 IV | CTR 的 nonce / 计数器 |
|---|---|---|
| 需要不可预测 | 是 | 否 |
| 需要唯一 | 最好唯一 | **必须唯一**,包括每一块的计数器值 |
| 重复的后果 | 泄露相同前缀 | 两条消息的异或直接泄露 |

常见做法:nonce 用一个持久化的消息计数器,或者用足够长的随机数;每条消息用完的计数器区间不能再用。

## 4. CTR 只保密,不认证

CTR 没有任何完整性保护,而且比 CBC 更容易被篡改:

- 密文和明文**逐位对应**。翻转密文的某一位,解出的明文同一位精确翻转,其余字节完全不受影响,也不会报错。
- CBC 的位翻转攻击至少要牺牲一块(那一块解出来是乱码),CTR 连这个代价都没有。

实验台里把密文第 4 字节异或 `08`('1' ⊕ '9'),"pay **1**00 to alice" 就变成了 "pay **9**00 to alice",解密方没有任何办法发现。

因此 CTR 几乎不单独使用,而是和认证配合:

- **[AES-GCM](../aes-gcm/)** = CTR + GHASH,最常用的 AEAD;
- **AES-CCM** = CTR + CBC-MAC(蓝牙、Wi-Fi WPA2 的 CCMP);
- 或者 CTR 后接 HMAC(Encrypt-then-MAC);
- ChaCha20-Poly1305 是同样思路的流密码方案。

## 5. 交互实验台

下面的实验台把 CTR 拆成 8 步:前 4 步是加密(输入、计数器、密钥流、异或),第 5–7 步是解密方(收到、解密、随机访问),第 8 步演示计数器重用。右边 256 字节数据块的每一行就是一个 16 字节的块。

可以试试:

- 「密文被改动」:第 6 步解出 "pay 900 to alice",只有 1 个字节不同,而且没有任何报错
- 「计数器不同步」:接收方从 CTR₀+1 开始,每一块都用错了密钥流,整条消息变成乱码
- 「计数器位数」改成 32 位,再选「32 位计数器回绕」示例:第 2 步显示计数器从第 2 块起回绕
- 第 7 步:不处理前面的块,直接解密最后一块
- 第 8 步:同一个 CTR₀ 加密第二条消息,已知第一条明文就能还原第二条
- 「示例 → NIST SP 800-38A F.5.1」:密文应为 `874d6191b620e326…`,第 3 块为 `1e031dda2fbe03d1792170a0f3009cee`

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-ctr-lab.html" title="AES_CTR 实验台" loading="lazy"></iframe>
<p><a href="/crypto/aes-ctr-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. 四种模式对比

| | [ECB](../aes-ecb/) | [CBC](../aes-cbc/) | CTR | [GCM](../aes-gcm/) |
|---|---|---|---|---|
| 相同明文块 → 相同密文块 | 是 | 否 | 否 | 否 |
| 填充 | 需要 | 需要 | 不需要 | 不需要 |
| IV / nonce | 不需要 | 不可预测 | 唯一 | 唯一 |
| 加密并行 | 可以 | 不可以 | 可以 | 可以 |
| 解密并行 | 可以 | 可以 | 可以 | 可以 |
| 随机访问 | 可以 | 只能解密 | 可以 | 需先验证整条消息的标签 |
| 用到 AES 逆运算 | 是 | 是 | 否 | 否 |
| 一位密文错误的影响 | 本块乱码 | 本块乱码 + 下一块同位翻转 | 只有同一位翻转 | 整条拒绝 |
| 完整性保护 | 无 | 无 | 无 | 有 |
| PKCS#11 | `CKM_AES_ECB` | `CKM_AES_CBC(_PAD)` | `CKM_AES_CTR` | `CKM_AES_GCM` |

## 参考

- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final),§6.5、附录 B(计数器块的生成)与附录 F.5(CTR 测试向量)
- [RFC 3686 — Using AES Counter Mode With IPsec ESP](https://www.rfc-editor.org/rfc/rfc3686)
- H. Lipmaa, P. Rogaway, D. Wagner. *Comments to NIST concerning AES Modes of Operation: CTR-Mode Encryption*(2000)
