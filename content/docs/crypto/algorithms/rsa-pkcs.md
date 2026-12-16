---
title: "RSA_PKCS"
aliases: ["/docs/crypto/rsa-pkcs/"]
weight: 2
date: 2026-11-30
description: "PKCS#1 v1.5 加密填充:00 02 ‖ PS ‖ 00 ‖ M 的编码与校验、加密与签名两种块类型、Bleichenbacher 填充预言机攻击,附交互实验台。"
---

# RSA_PKCS(PKCS#1 v1.5)

> **RSA_PKCS** 指 PKCS#1 v1.5 填充,规范名称是 RSAES-PKCS1-v1_5([RFC 8017 §7.2](https://www.rfc-editor.org/rfc/rfc8017#section-7.2))。在 PKCS#11 里它对应机制 `CKM_RSA_PKCS`,在 OpenSSL 里对应 `RSA_PKCS1_PADDING`。它在 [原始 RSA](../rsa-x509/) 的基础上加入了随机数和固定格式,是 TLS 1.2 之前最常见的 RSA 加密方式。

## 1. 为什么要填充

[原始 RSA](../rsa-x509/) 是确定性的:同一明文永远得到同一密文,短明文还可能被直接开方。v1.5 的思路很直接:**把明文前面塞满随机字节**,让每次加密的输入都不同,并且让整数 m 足够大(最高字节之后紧跟非零的随机数)。

## 2. 编码结构

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:560px;height:auto" viewBox="0 0 560 120" role="img" aria-label="EM = 00 02 PS 00 M 的字节布局" font-family="ui-monospace, Menlo, Consolas, monospace">
  <g stroke="#c3cfd1">
    <rect x="10" y="30" width="40" height="40" fill="#f8fafa"/>
    <rect x="50" y="30" width="40" height="40" fill="#b7d3f3"/>
    <rect x="90" y="30" width="250" height="40" fill="#f5d17f"/>
    <rect x="340" y="30" width="40" height="40" fill="#f4bed3"/>
    <rect x="380" y="30" width="170" height="40" fill="#b9e5c6"/>
  </g>
  <g fill="#10201f" font-size="14" text-anchor="middle">
    <text x="30" y="55">00</text><text x="70" y="55">02</text>
    <text x="215" y="55">PS:非零随机字节</text><text x="360" y="55">00</text><text x="465" y="55">M</text>
  </g>
  <g fill="#4a5b5c" font-size="11" text-anchor="middle">
    <text x="30" y="20">1 B</text><text x="70" y="20">1 B</text><text x="215" y="20">k − mLen − 3 字节(≥ 8)</text>
    <text x="360" y="20">1 B</text><text x="465" y="20">mLen 字节</text>
    <text x="30" y="90">保证 EM&lt;n</text><text x="70" y="90">块类型</text><text x="215" y="90">唯一的随机性来源</text>
    <text x="360" y="90">分隔符</text><text x="465" y="90">明文</text>
  </g>
  <text x="280" y="112" fill="#4a5b5c" font-size="11" text-anchor="middle">EM 共 k 字节(RSA-2048 为 256 字节)</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">PKCS#1 v1.5 加密块:EM = 00 ‖ 02 ‖ PS ‖ 00 ‖ M</figcaption>
</figure>

| 字段 | 长度 | 作用 |
|---|---|---|
| `00` | 1 字节 | 让 EM 的整数值小于 n |
| `02` | 1 字节 | 块类型(Block Type),02 表示加密 |
| `PS` | k − mLen − 3 字节,至少 8 | 非零随机字节,提供随机性;非零是为了不和分隔符混淆 |
| `00` | 1 字节 | 分隔符,PS 之后的第一个 00 标志 M 的开始 |
| `M` | mLen 字节 | 明文 |

## 3. 加密步骤(RFC 8017 §7.2.1)

以 RSA-2048(k = 256 字节)为例:

```text
1. 检查 mLen ≤ k − 11                  最长 245 字节
2. PS = k − mLen − 3 个非零随机字节      遇到 00 就丢掉重新取
3. EM = 00 ‖ 02 ‖ PS ‖ 00 ‖ M           256 字节
4. c  = EM^e mod n                     RSA 公钥运算
```

## 4. 解密与校验(RFC 8017 §7.2.2)

```text
5. EM = c^d mod n                      私钥运算,通常用 CRT 加速
6. 检查 EM[0] == 00 且 EM[1] == 02
7. 从 EM[2] 起找第一个 00,它之前的 PS 必须 ≥ 8 字节
8. 全部通过 → 输出分隔符之后的 M;任何一项失败 → 只返回统一的"解密错误"
```

v1.5 的校验只看**格式**,没有哈希,也没有掩码。随机一个 256 字节的值,大约每 65536 个里就有一个以 `00 02` 开头,其中不少还能找到合规的分隔符。这一点正是下面攻击的基础。

## 5. 两种块类型:加密与签名

PKCS#1 v1.5 同一套格式还用于签名,只是块类型和填充字节不同:

| | 加密(RSAES-PKCS1-v1_5) | 签名(RSASSA-PKCS1-v1_5) |
|---|---|---|
| 块类型 | `02` | `01` |
| PS | 随机非零字节 | 全部为 `FF` |
| 数据 | 明文 M | DigestInfo(哈希算法 OID + 哈希值) |
| 运算 | 公钥加密,私钥解密 | 私钥签名,公钥验证 |
| 现状 | 有 Bleichenbacher 攻击,不推荐新系统使用 | 仍被广泛使用,正确实现时安全 |

## 6. Bleichenbacher 攻击(1998)

v1.5 加密最大的问题是:**解密方是否报"格式错误"这一个比特,就足以让攻击者解出明文**。

1. 攻击者截获密文 c,想知道对应的 m。
2. 选一个数 s,发送 `c′ = c · sᵉ mod n`。根据乘法同态,接收方解出的是 `m·s mod n`。
3. 接收方回应"格式正确"还是"格式错误"。如果正确,攻击者就知道 `m·s mod n` 以 `00 02` 开头,也就是落在 `[2B, 3B)` 区间内(B = 2^(8(k−2)))。
4. 不断换 s、缩小 m 的可能区间,大约**几十万到上百万次询问**后就能精确算出 m。

这种能回答"格式对不对"的服务器,称为**填充预言机**(padding oracle)。它可以是不同的错误码、不同的 TLS 告警,甚至只是响应时间上的差异。2017 年的 ROBOT 研究发现,多家主流厂商的 TLS 实现仍然存在这个漏洞。

**防御:**

- **新系统使用 [RSA-PKCS-OAEP](../rsa-oaep/)**。
- 必须兼容 v1.5 时:解密失败只返回一种错误,耗时也必须相同;更稳妥的做法是**隐式拒绝**(implicit rejection),格式错误时返回一个由密文派生的伪随机明文,而不是报错。
- TLS 1.3 已经完全取消了 RSA 密钥传输。

## 7. 长度限制

明文最长 `k − 11` 字节:

| 密钥 | 最长明文 |
|---|---|
| RSA-2048 | 245 字节 |
| RSA-3072 | 373 字节 |
| RSA-4096 | 501 字节 |

## 8. 交互实验台

下面的实验台把 v1.5 的 8 个步骤逐一展开。左侧原理图会**高亮当前步骤所在的位置**,右侧是 256 字节数据块的实时状态,下方是本步的公式和真实数值。

可以试试:

- 第 2 步:PS 里每个字节都非零,"丢弃的 00"显示随机数生成器给出 00 时被丢掉的次数
- 「换一个」随机数:同一明文,密文完全不同
- 「攻击者把密文乘以 2ᵉ」:解出 2·EM,头部变成 00 04 或 00 05,在第 6 步被拒绝。这个"拒绝"本身就是攻击者需要的信息
- 「密文被改动 1 bit」:EM′ 变成乱码,几乎总在头部检查就失败

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/pkcs1-lab.html" title="RSA_PKCS 实验台" loading="lazy"></iframe>
<p><a href="/crypto/pkcs1-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 9. 与 OAEP 对比

| | RSA_PKCS(v1.5) | RSA-PKCS-OAEP |
|---|---|---|
| 随机性 | PS(≥ 8 个非零随机字节) | seed(hLen 字节) |
| 冗余校验 | 00 02 头部 + 分隔符 00 | lHash + 01 分隔符 |
| 掩码 | 无,M 以明文形式放在 EM 末尾 | 两轮 MGF1 掩码,M 与 seed 完全混合 |
| 随机密文通过校验的概率 | 约 2⁻¹⁶ 量级 | 可忽略 |
| 可证明安全 | 否 | 是(随机预言模型下 IND-CCA2) |
| RSA-2048 最长明文 | 245 字节 | 214(SHA-1)/ 190(SHA-256)字节 |

## 参考

- [RFC 8017 — PKCS #1 v2.2, §7.2 RSAES-PKCS1-v1_5](https://www.rfc-editor.org/rfc/rfc8017#section-7.2)
- D. Bleichenbacher. *Chosen Ciphertext Attacks Against Protocols Based on the RSA Encryption Standard PKCS #1*. CRYPTO 1998
- H. Böck, J. Somorovsky, C. Young. *Return Of Bleichenbacher's Oracle Threat (ROBOT)*. USENIX Security 2018
- [draft-irtf-cfrg-rsa-guidance — Implementation Guidance for the PKCS #1 RSA Cryptography Specification](https://datatracker.ietf.org/doc/draft-irtf-cfrg-rsa-guidance/)
