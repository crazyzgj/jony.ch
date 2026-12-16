---
title: "MGF1"
aliases: ["/docs/crypto/mgf1/"]
weight: 6
date: 2026-11-30
description: "掩码生成函数 MGF1:用计数器模式把短 seed 扩展成任意长度掩码。定义、逐块计算示例、在 OAEP 与 PSS 中的用法、雪崩效应与常见的参数陷阱,附交互实验台。"
---

# MGF1(掩码生成函数)

> **MGF1** 是 PKCS#1 定义的掩码生成函数(Mask Generation Function),规范见 [RFC 8017 附录 B.2.1](https://www.rfc-editor.org/rfc/rfc8017#appendix-B.2.1)。它是 [RSA-PKCS-OAEP](../rsa-oaep/) 和 [SHA1_RSA_PKCS_PSS](../rsa-pss/) 的核心部件:OAEP 原理图里的 G 和 H、PSS 里的 MGF 方框,都是 MGF1。在 PKCS#11 里它用 `CKG_MGF1_SHA1`、`CKG_MGF1_SHA256` 等常量指定,在 OpenSSL 里对应参数 `rsa_mgf1_md`。

## 1. 为什么需要 MGF1

哈希函数的输出长度是固定的(SHA-1 是 20 字节,SHA-256 是 32 字节),但填充方案需要的掩码长度各不相同。例如 RSA-2048 的 OAEP 要遮住 235 字节的 DB。MGF1 解决的就是这个问题:

- **输入**:一个短的 seed、一个哈希函数、需要的长度 maskLen;
- **输出**:maskLen 字节看起来完全随机的掩码;
- **确定性**:同一个 seed 永远得到同一个掩码,所以接收方只要拿到 seed 就能重新算出掩码,异或两次即可还原数据。

## 2. 定义

```text
MGF1(mgfSeed, maskLen), 使用哈希函数 Hash(输出 hLen 字节)

1. 如果 maskLen > 2³² · hLen,报错 "mask too long"
2. T = 空串
3. 对 counter = 0, 1, …, ⌈maskLen / hLen⌉ − 1:
       C = I2OSP(counter, 4)          4 字节大端整数,如 00000000、00000001
       T = T ‖ Hash(mgfSeed ‖ C)
4. 输出 T 的前 maskLen 字节
```

这就是**计数器模式**:每一块的输入只差在末尾的 4 字节计数器上,但由于哈希函数的雪崩效应,各块的输出互不相关。

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:620px;height:auto" viewBox="0 0 620 200" role="img" aria-label="MGF1 计数器模式示意图" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ma" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="10" y="10" width="130" height="30" rx="3" fill="#b9e5c6"/><rect x="140" y="10" width="40" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="220" y="10" width="130" height="30" rx="3" fill="#b9e5c6"/><rect x="350" y="10" width="40" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="450" y="10" width="120" height="30" rx="3" fill="#b9e5c6"/><rect x="570" y="10" width="40" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="30" y="130" width="160" height="30" rx="3" fill="#b7d3f3"/><rect x="190" y="130" width="160" height="30" rx="3" fill="#f5d17f"/>
    <rect x="350" y="130" width="60" height="30" rx="3" fill="#f8fafa"/><rect x="410" y="130" width="120" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="530" y="130" width="60" height="30" rx="3" fill="#e1e8ea"/>
  </g>
  <g fill="#10201f" font-size="12" text-anchor="middle">
    <text x="75" y="30">seed</text><text x="160" y="30">0</text>
    <text x="285" y="30">seed</text><text x="370" y="30">1</text>
    <text x="510" y="30">seed</text><text x="590" y="30">n−1</text>
    <text x="110" y="150">T₀</text><text x="270" y="150">T₁</text><text x="380" y="150">…</text><text x="470" y="150">Tₙ₋₁</text>
    <text x="560" y="150">截断</text>
  </g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M95 40V62" marker-end="url(#ma)"/><path d="M305 40V62" marker-end="url(#ma)"/><path d="M530 40V62" marker-end="url(#ma)"/>
    <path d="M95 98V128" marker-end="url(#ma)"/><path d="M305 98V112H270V128" marker-end="url(#ma)"/><path d="M530 98V112H470V128" marker-end="url(#ma)"/>
  </g>
  <g fill="#f8dcd8" stroke="#b3261e"><circle cx="95" cy="80" r="18"/><circle cx="305" cy="80" r="18"/><circle cx="530" cy="80" r="18"/></g>
  <g fill="#10201f" font-size="11" text-anchor="middle"><text x="95" y="84">Hash</text><text x="305" y="84">Hash</text><text x="530" y="84">Hash</text></g>
  <text x="420" y="84" fill="#4a5b5c" font-size="14" text-anchor="middle">…</text>
  <text x="310" y="188" fill="#4a5b5c" font-size="11" text-anchor="middle">mask = (T₀ ‖ T₁ ‖ … ‖ Tₙ₋₁) 的前 maskLen 字节</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">MGF1 的计数器模式:同一个 seed 依次拼接 4 字节计数器,逐块求哈希后拼接、截断</figcaption>
</figure>

## 3. 一个完整的例子

seed = `"hello"`(68 65 6c 6c 6f),Hash = SHA-1,maskLen = 50 字节。需要 ⌈50 / 20⌉ = 3 块:

| counter | 输入 | 输出(20 字节) |
|---|---|---|
| 0 | `68656c6c6f` ‖ `00000000` | `4c0af1f9eb7489fcd78f404698d3dd46b012cd92` |
| 1 | `68656c6c6f` ‖ `00000001` | `98cd87fb6e649ce26e333f73b33c8dc8d2534408` |
| 2 | `68656c6c6f` ‖ `00000002` | `25f12a88e9f2556292d8`~~`0a1528b71f09be04fd29`~~ |

拼接得到 60 字节,截掉最后 10 字节,得到 50 字节的掩码:

```text
4c0af1f9eb7489fcd78f404698d3dd46b012cd92
98cd87fb6e649ce26e333f73b33c8dc8d2534408
25f12a88e9f2556292d8
```

把 seed 改成 `"hellp"`(只改一个字母),50 个字节**全部**变化,400 位中有 194 位不同(约 49%)。

## 4. 在 OAEP 和 PSS 中的用法

| 方案 | 调用 | 作用 |
|---|---|---|
| [OAEP](../rsa-oaep/) 原理图中的 G | `dbMask = MGF1(seed, k − hLen − 1)` | 用随机 seed 遮住 DB(lHash ‖ PS ‖ 01 ‖ M) |
| [OAEP](../rsa-oaep/) 原理图中的 H | `seedMask = MGF1(maskedDB, hLen)` | 用 maskedDB 遮住 seed,方向相反:长输入、短输出 |
| [PSS](../rsa-pss/) 中的 MGF | `dbMask = MGF1(H, emLen − hLen − 1)` | 用 H 遮住 DB(PS ‖ 01 ‖ salt),把 salt 藏起来 |

以 RSA-2048 为例:OAEP 的 G 和 PSS 的 MGF 都要从 20 字节扩展到 235 字节(SHA-1 下 12 块);OAEP 的 H 则是把 235 字节压缩成 20 字节,只需 1 块。

## 5. 性质

- **确定性**:相同的 seed、哈希和长度,结果永远相同。这是双方能够还原数据的前提。
- **雪崩效应**:seed 改动 1 位,整个掩码大约一半的位都会翻转。在 OAEP 中,这意味着密文任何改动都会让解出的 seed、进而整个 DB 面目全非,lHash 校验必然失败。
- **长度上限**:计数器是 4 字节,最多 2³² 块,所以 maskLen ≤ 2³² · hLen。实际使用远远达不到。
- **安全性来自哈希函数**:安全证明把 MGF1 当作随机预言机,它的强度取决于所用哈希的强度。
- **不是加密算法**:MGF1 没有密钥,知道 seed 的人都能算出掩码。它只是填充方案内部的一个部件,不能单独当流密码使用。与它结构相似的 KDF1/KDF2(IEEE 1363、ANSI X9.63)用于密钥派生,区别只在计数器的起始值和用途。

## 6. 常见的参数陷阱

OAEP 和 PSS 都有**两个**哈希参数:方案本身的哈希(OAEP 的 lHash、PSS 的 mHash 和 H),以及 MGF1 内部的哈希。两者可以不同,而不同的库默认值并不一样:

- OpenSSL:`rsa_oaep_md` 和 `rsa_mgf1_md` 默认都是 SHA-1;只设置 `rsa_oaep_md:sha256` 时,MGF1 也会跟着用 SHA-256。
- Java(SunJCE)的 `RSA/ECB/OAEPWithSHA-256AndMGF1Padding`:OAEP 哈希是 SHA-256,但 **MGF1 默认仍是 SHA-1**,除非显式传入 `OAEPParameterSpec`。
- PKCS#11:`CK_RSA_PKCS_OAEP_PARAMS` 和 `CK_RSA_PKCS_PSS_PARAMS` 里分别有 `hashAlg` 和 `mgf` 两个字段,必须分别指定。

跨系统对接时,"OAEP 用 SHA-256,一边 MGF1 用 SHA-1、另一边用 SHA-256"是最常见的解密失败原因之一。

## 7. 交互实验台

下面的实验台把 MGF1 拆成 8 步:输入、拼接计数器、逐块求哈希、拼接、截断,以及作为掩码的用法和雪崩效应。左侧原理图会**高亮当前步骤所在的位置**,右侧的 256 字节数据块按块交替着色,截断部分变暗。

可以试试:

- maskLen 填 235(OAEP/PSS 中 SHA-1 的 dbMask 长度),再填 20(OAEP 的 seedMask 长度)
- 切换 SHA-256,块变成 32 字节,块数随之减少
- 第 8 步:seed 只改 1 位,掩码几乎每个字节都变了

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/mgf1-lab.html" title="MGF1 实验台" loading="lazy"></iframe>
<p><a href="/crypto/mgf1-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 参考

- [RFC 8017 — PKCS #1 v2.2, Appendix B.2.1 MGF1](https://www.rfc-editor.org/rfc/rfc8017#appendix-B.2.1)
- IEEE Std 1363a-2004, KDF1 / KDF2
- [Oracle Java 文档:OAEPParameterSpec](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/javax/crypto/spec/OAEPParameterSpec.html)
