---
title: "SHA1_RSA_PKCS_PSS"
aliases: ["/docs/crypto/rsa-pss/"]
weight: 5
date: 2026-11-30
description: "RSA-PSS 概率签名:私钥签名、公钥验证的方向,EMSA-PSS 编码(mHash、salt、M′、MGF1 掩码、bc 尾字节)与验证步骤,以及 SHA-1 的安全提示,附交互实验台。"
---

# SHA1_RSA_PKCS_PSS(RSA-PSS 签名)

> **SHA1_RSA_PKCS_PSS** 是使用 SHA-1 哈希的 RSA-PSS 签名。规范名称是 RSASSA-PSS([RFC 8017 §8.1](https://www.rfc-editor.org/rfc/rfc8017#section-8.1)),编码方法是 EMSA-PSS([§9.1](https://www.rfc-editor.org/rfc/rfc8017#section-9.1))。在 PKCS#11 里它对应机制 `CKM_SHA1_RSA_PKCS_PSS`(由机制内部先对消息求 SHA-1);如果调用方自己算好哈希再传入,对应的是 `CKM_RSA_PKCS_PSS`。在 OpenSSL 里对应 `-sigopt rsa_padding_mode:pss`。

[RSA_X_509](../rsa-x509/)、[RSA_PKCS](../rsa-pkcs/)、[RSA-PKCS-OAEP](../rsa-oaep/) 讲的都是**加密**。PSS 和 [SHA1_RSA_PKCS](../rsa-pkcs-sig/) 一样是**签名**,方向正好相反,这是理解它的第一步。

## 1. 签名与加密的区别

| | 加密(X_509 / PKCS / OAEP) | 签名(PSS) |
|---|---|---|
| 目的 | 保密:只有私钥持有者能读 | 认证 + 完整性:证明消息来自私钥持有者,且没被改过 |
| 谁用私钥 | 接收方解密 | **发送方签名** |
| 谁用公钥 | 发送方加密 | **任何人验证** |
| 处理的对象 | 明文本身(长度受限) | 消息的**哈希**(消息长度不限) |
| 输出 | 密文,替代明文发送 | 签名 s,**和消息一起**发送 |
| 接收方得到 | 明文 | 只有一个结论:有效 / 无效 |

```text
签名:s = EMᵈ mod n         EM = EMSA-PSS-ENCODE(Hash(M), salt)
验证:EM′ = sᵉ mod n        检查 EM′ 的格式,并比较哈希
```

## 2. 为什么用 PSS

[PKCS#1 v1.5 签名](../rsa-pkcs-sig/)(`00 01 FF…FF 00 ‖ DigestInfo`)是确定性的,也没有安全证明,而且验证方要**解析**整个结构,实现稍有疏忽就可能被伪造(例如 2006 年 Bleichenbacher 针对 e = 3 的签名伪造)。

PSS(Probabilistic Signature Scheme,Bellare 与 Rogaway 1996 年提出)的改进:

- 加入随机 **salt**,同一消息每次签名结果不同;
- 在随机预言模型下有**紧的安全证明**:伪造 PSS 签名和攻破 RSA 本身一样难;
- 验证时不解析 ASN.1 结构,而是**重新计算哈希再比较**,不给"宽松解析"留空间。

## 3. 原理图

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:520px;height:auto" viewBox="0 0 520 410" role="img" aria-label="EMSA-PSS 编码原理图" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="pa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M230 44V58" marker-end="url(#pa)"/>
    <path d="M230 96V118" marker-end="url(#pa)"/>
    <path d="M230 150V170" marker-end="url(#pa)"/>
    <path d="M250 188H440V357" marker-end="url(#pa)"/>
    <path d="M440 310H352" marker-end="url(#pa)"/>
    <path d="M316 310H192" marker-end="url(#pa)"/>
    <path d="M180 280V298" marker-end="url(#pa)"/>
    <path d="M180 322V357" marker-end="url(#pa)"/>
    <path d="M350 150V232H275V248" stroke-dasharray="4 3" marker-end="url(#pa)"/>
  </g>
  <circle cx="440" cy="310" r="3" fill="#4a5b5c"/>
  <g stroke="#c3cfd1">
    <rect x="190" y="14" width="80" height="30" rx="3" fill="#b9e5c6"/>
    <rect x="60" y="120" width="100" height="30" rx="3" fill="#f8fafa"/>
    <rect x="160" y="120" width="140" height="30" rx="3" fill="#b9e5c6"/>
    <rect x="300" y="120" width="100" height="30" rx="3" fill="#f5d17f"/>
    <rect x="40" y="250" width="180" height="30" rx="3" fill="#dce3e5"/>
    <rect x="220" y="250" width="30" height="30" rx="3" fill="#f4bed3"/>
    <rect x="250" y="250" width="70" height="30" rx="3" fill="#f5d17f"/>
    <rect x="40" y="360" width="340" height="30" rx="3" fill="#d3c8f2"/>
    <rect x="380" y="360" width="100" height="30" rx="3" fill="#b7d3f3"/>
    <rect x="480" y="360" width="30" height="30" rx="3" fill="#b5e3e8"/>
  </g>
  <g fill="#10201f" font-size="13" text-anchor="middle">
    <text x="230" y="34">M</text>
    <text x="110" y="140">00×8</text><text x="230" y="140">mHash</text><text x="350" y="140">salt</text>
    <text x="130" y="270">PS 00…00</text><text x="235" y="270">01</text><text x="285" y="270">salt</text>
    <text x="210" y="380">maskedDB</text><text x="430" y="380">H</text><text x="495" y="380">bc</text>
  </g>
  <g fill="#4a5b5c" font-size="12" text-anchor="end">
    <text x="54" y="140">M′ =</text><text x="34" y="270">DB =</text><text x="34" y="380">EM =</text>
  </g>
  <circle cx="230" cy="77" r="19" fill="#f8dcd8" stroke="#b3261e"/><text x="230" y="81" text-anchor="middle" font-size="11" fill="#10201f">Hash</text>
  <circle cx="230" cy="188" r="19" fill="#f8dcd8" stroke="#b3261e"/><text x="230" y="192" text-anchor="middle" font-size="11" fill="#10201f">Hash</text>
  <circle cx="334" cy="310" r="18" fill="#f8dcd8" stroke="#b3261e"/><text x="334" y="314" text-anchor="middle" font-size="11" fill="#10201f">MGF</text>
  <circle cx="180" cy="310" r="10" fill="#f2b5b0" stroke="#b3261e"/><path d="M170 310h20M180 300v20" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">EMSA-PSS 编码(参照 RFC 8017 Figure 2):H 绑定了消息与 salt,再通过 MGF 掩码把 salt 藏进 maskedDB</figcaption>
</figure>

核心思路:

1. 消息先压缩成 **mHash**;
2. **H = Hash(00×8 ‖ mHash ‖ salt)** 同时绑定了消息和随机 salt;
3. salt 放进 DB,再用 **MGF(H)** 生成的掩码遮住,这样验证方只能先拿到 H,才能还原出 salt;
4. 验证方用还原的 salt 和自己收到的消息重算 H′,与 EM 里的 H 比较。

## 4. 签名:EMSA-PSS 编码(RFC 8017 §9.1.1)

以 RSA-2048、SHA-1(hLen = 20)、sLen = 20 为例。modBits = 2048,emBits = modBits − 1 = 2047,emLen = 256:

```text
1. mHash = SHA-1(M)                         20 字节
2. salt  = 随机 sLen 字节                    20 字节
3. M′    = 00×8 ‖ mHash ‖ salt              48 字节
4. H     = SHA-1(M′)                        20 字节
5. PS    = emLen − sLen − hLen − 2 个 00    214 字节
6. DB    = PS ‖ 01 ‖ salt                   235 字节
7. dbMask   = MGF1(H, emLen − hLen − 1)
8. maskedDB = DB ⊕ dbMask
9. maskedDB 最左边 8·emLen − emBits = 1 位清零
10. EM = maskedDB ‖ H ‖ bc                  256 字节
11. s  = EM^d mod n                         RSA 私钥运算
```

第 9 步取代了加密填充里的前导 `00`:最高位为 0,EM 就一定小于 n。

## 5. 验证:EMSA-PSS 验证(RFC 8017 §9.1.2)

```text
12. EM′ = s^e mod n                         RSA 公钥运算
13. 检查 EM′ 最后一个字节 == bc,且最高位 == 0
14. 拆出 maskedDB 和 H;DB = maskedDB ⊕ MGF1(H),再把最高位清零
15. 检查 DB 开头是 PS(全 00)‖ 01,取出最后 sLen 字节作为 salt
16. H′ = SHA-1(00×8 ‖ SHA-1(M) ‖ salt)
17. H′ == H → 签名有效;否则无效
```

## 6. 参数

| 参数 | SHA1_RSA_PKCS_PSS 中的取值 | 说明 |
|---|---|---|
| 消息哈希 | SHA-1(hLen = 20) | 机制名中的 "SHA1_" |
| MGF | [MGF1](../mgf1/)-SHA1 | PKCS#11 参数 `mgf = CKG_MGF1_SHA1` |
| sLen | 通常 20(= hLen) | 签名方与验证方必须一致;sLen = 0 时退化为确定性签名 |
| emBits | modBits − 1 | 保证 EM < n |
| 尾字节 | `0xbc` | trailer field |

在 PKCS#11 里,这三个参数通过 `CK_RSA_PKCS_PSS_PARAMS { hashAlg, mgf, sLen }` 传入。很多库在验证时支持"自动检测 salt 长度",但签名时 sLen 必须明确。

## 7. 安全要点

- **SHA-1 已不推荐用于签名**。2017 年 SHAttered 攻击给出了实际的 SHA-1 碰撞,2020 年出现了选择前缀碰撞。PSS 的随机 salt 能缓解一部分风险,但新系统应改用 `SHA256_RSA_PKCS_PSS` 或更强的哈希。SHA1_RSA_PKCS_PSS 主要用于兼容旧系统。
- **签名密钥和加密密钥分开**。同一把 RSA 密钥既签名又解密,会让一种用途的攻击影响另一种。
- **验证必须比较完整的 H**,不能只检查格式。
- 签名不提供保密性:消息本身是明文发送的。

## 8. 交互实验台

下面的实验台把 PSS 的 15 个步骤逐一展开:前 9 步是签名方用私钥签名,后 6 步是验证方用公钥验证。左侧原理图会**高亮当前步骤所在的位置**,右侧是 256 字节 EM 的实时状态,下方是本步的公式和真实数值。

可以试试:

- 「换一个」salt:同一消息,签名完全不同,但都能验证通过
- sLen 选 0:没有 salt,反复"换一个"签名也不变
- 「消息被改动」:签名本身完好,第 10–13 步的格式检查全部通过,只在第 15 步 H′ ≠ H 时失败
- 「签名被改动 1 bit」:EM′ 变成乱码,通常在第 11 步尾字节检查就失败

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/pss-lab.html" title="SHA1_RSA_PKCS_PSS 实验台" loading="lazy"></iframe>
<p><a href="/crypto/pss-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 9. PKCS#1 v1.5 签名与 PSS 对比

| | RSASSA-PKCS1-v1_5 | RSASSA-PSS |
|---|---|---|
| PKCS#11 机制 | `CKM_SHA1_RSA_PKCS` 等 | `CKM_SHA1_RSA_PKCS_PSS` 等 |
| 编码 | `00 01 FF…FF 00 ‖ DigestInfo` | `maskedDB ‖ H ‖ bc` |
| 随机性 | 无,确定性 | 随机 salt |
| 验证方式 | 解析结构或重新编码后比较 | 还原 salt,重算 H′ 后比较 |
| 安全证明 | 无 | 有(随机预言模型下紧归约) |
| 使用情况 | 仍广泛用于证书和 TLS 1.2 | TLS 1.3 中 RSA 签名必须使用 PSS |

## 参考

- [RFC 8017 — PKCS #1 v2.2, §8.1 RSASSA-PSS 与 §9.1 EMSA-PSS](https://www.rfc-editor.org/rfc/rfc8017#section-8.1)
- M. Bellare, P. Rogaway. *The Exact Security of Digital Signatures — How to Sign with RSA and Rabin*. EUROCRYPT 1996
- [RFC 8446 — TLS 1.3, §4.2.3 Signature Algorithms](https://www.rfc-editor.org/rfc/rfc8446#section-4.2.3)
- M. Stevens 等. *The first collision for full SHA-1*(SHAttered). CRYPTO 2017
