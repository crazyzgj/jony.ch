---
title: "SHA1_RSA_PKCS"
aliases: ["/docs/crypto/rsa-pkcs-sig/"]
weight: 4
date: 2026-11-30
description: "PKCS#1 v1.5 签名:SHA-1 → DigestInfo → 00 01 FF…FF 00 填充 → 私钥签名;验证时重新编码并逐字节比较,以及宽松解析导致的签名伪造,附交互实验台。"
---

# SHA1_RSA_PKCS(PKCS#1 v1.5 签名)

> **SHA1_RSA_PKCS** 是使用 SHA-1 哈希的 PKCS#1 v1.5 签名。规范名称是 RSASSA-PKCS1-v1_5([RFC 8017 §8.2](https://www.rfc-editor.org/rfc/rfc8017#section-8.2)),编码方法是 EMSA-PKCS1-v1_5([§9.2](https://www.rfc-editor.org/rfc/rfc8017#section-9.2))。在 PKCS#11 里它对应机制 `CKM_SHA1_RSA_PKCS`(由机制内部先求 SHA-1 并包装 DigestInfo);如果调用方自己准备好 DigestInfo 再传入,对应的是 `CKM_RSA_PKCS`。证书里常见的 `sha1WithRSAEncryption`、`sha256WithRSAEncryption` 用的就是这种签名。

## 1. 签名的方向

前面的 [RSA_X_509](../rsa-x509/)、[RSA_PKCS](../rsa-pkcs/)、[RSA-PKCS-OAEP](../rsa-oaep/) 讲的都是**加密**。签名的方向正好相反:

| | 加密 | 签名 |
|---|---|---|
| 谁用私钥 | 接收方解密 | **发送方签名** |
| 谁用公钥 | 发送方加密 | **任何人验证** |
| 处理的对象 | 明文本身 | 消息的**哈希** |
| 接收方得到 | 明文 | 一个结论:有效 / 无效 |

```text
签名:s = EMᵈ mod n         EM = 00 ‖ 01 ‖ FF…FF ‖ 00 ‖ DigestInfo(Hash(M))
验证:EM′ = sᵉ mod n        与按收到的消息重新编码的 EM 比较
```

## 2. 编码结构

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 120" role="img" aria-label="EM = 00 01 FF…FF 00 DigestInfo 的字节布局" font-family="ui-monospace, Menlo, Consolas, monospace">
  <g stroke="#c3cfd1">
    <rect x="10" y="30" width="40" height="40" fill="#f8fafa"/>
    <rect x="50" y="30" width="40" height="40" fill="#b7d3f3"/>
    <rect x="90" y="30" width="230" height="40" fill="#dce3e5"/>
    <rect x="320" y="30" width="40" height="40" fill="#f4bed3"/>
    <rect x="360" y="30" width="120" height="40" fill="#d3c8f2"/>
    <rect x="480" y="30" width="110" height="40" fill="#b7d3f3"/>
  </g>
  <g fill="#10201f" font-size="14" text-anchor="middle">
    <text x="30" y="55">00</text><text x="70" y="55">01</text><text x="205" y="55">FF FF … FF</text>
    <text x="340" y="55">00</text><text x="420" y="55">OID 前缀</text><text x="535" y="55">H</text>
  </g>
  <g fill="#4a5b5c" font-size="11" text-anchor="middle">
    <text x="30" y="20">1 B</text><text x="70" y="20">1 B</text><text x="205" y="20">emLen − tLen − 3 字节(≥ 8)</text>
    <text x="340" y="20">1 B</text><text x="420" y="20">15 B</text><text x="535" y="20">20 B</text>
    <text x="30" y="90">保证 EM&lt;n</text><text x="70" y="90">块类型</text><text x="205" y="90">固定填充,无随机数</text>
    <text x="340" y="90">分隔符</text><text x="475" y="90">T = DigestInfo(35 字节)</text>
  </g>
  <text x="300" y="112" fill="#4a5b5c" font-size="11" text-anchor="middle">EM 共 emLen 字节(RSA-2048 为 256 字节,其中 PS = 218 个 FF)</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">PKCS#1 v1.5 签名块:EM = 00 ‖ 01 ‖ PS(FF) ‖ 00 ‖ T</figcaption>
</figure>

| 字段 | 长度 | 作用 |
|---|---|---|
| `00` | 1 字节 | 让 EM 的整数值小于 n |
| `01` | 1 字节 | 块类型 01 表示签名(加密用 02) |
| `PS` | emLen − tLen − 3 字节,至少 8 | 全部为 `FF` 的固定填充 |
| `00` | 1 字节 | 分隔符 |
| `T` | tLen 字节 | DigestInfo:哈希算法标识 + 哈希值 |

## 3. DigestInfo

DigestInfo 是一个 ASN.1 DER 结构,把"用了哪种哈希"和"哈希值"一起签进去,防止攻击者把签名挪用到更弱的哈希算法上:

```text
DigestInfo ::= SEQUENCE {
    digestAlgorithm  AlgorithmIdentifier,   -- 哈希算法 OID + NULL 参数
    digest           OCTET STRING           -- 哈希值
}
```

实际实现时不需要 ASN.1 编码器:每种哈希的前缀都是固定的,直接拼上哈希值即可(RFC 8017 §9.2 注 1):

| 哈希 | DigestInfo 前缀 | 前缀 + 哈希 = tLen |
|---|---|---|
| SHA-1 | `30 21 30 09 06 05 2b 0e 03 02 1a 05 00 04 14` | 15 + 20 = 35 |
| SHA-224 | `30 2d 30 0d 06 09 60 86 48 01 65 03 04 02 04 05 00 04 1c` | 19 + 28 = 47 |
| SHA-256 | `30 31 30 0d 06 09 60 86 48 01 65 03 04 02 01 05 00 04 20` | 19 + 32 = 51 |
| SHA-384 | `30 41 30 0d 06 09 60 86 48 01 65 03 04 02 02 05 00 04 30` | 19 + 48 = 67 |
| SHA-512 | `30 51 30 0d 06 09 60 86 48 01 65 03 04 02 03 05 00 04 40` | 19 + 64 = 83 |

## 4. 签名步骤(RFC 8017 §9.2 + §8.2.1)

以 RSA-2048、SHA-1 为例:

```text
1. H  = SHA-1(M)                            20 字节
2. T  = DigestInfo 前缀 ‖ H                 35 字节
3. PS = emLen − tLen − 3 个 FF              218 字节
4. EM = 00 ‖ 01 ‖ PS ‖ 00 ‖ T               256 字节
5. s  = EM^d mod n                          RSA 私钥运算
```

全程没有随机数:**同一条消息、同一把私钥,签名永远相同**。

## 5. 验证步骤(RFC 8017 §8.2.2)

规范推荐的做法是**重新编码后整体比较**,而不是解析:

```text
6. EM′ = s^e mod n                          RSA 公钥运算
7. H′  = SHA-1(收到的消息)
8. EM″ = 00 ‖ 01 ‖ FF…FF ‖ 00 ‖ DigestInfo 前缀 ‖ H′
9. EM′ == EM″ → 签名有效;否则无效          256 字节逐字节比较
```

另一种常见实现是**解析** EM′:检查 `00 01`、跳过 FF、找到 `00`、解析 ASN.1、取出哈希再比较。这种写法很容易因为"宽松"而出漏洞,见第 7 节。实验台里把第 6–7 步拆开展示只是为了讲解,最终判定用的是整体比较。

## 6. 与 v1.5 加密填充的区别

同一套 `00 ‖ BT ‖ PS ‖ 00 ‖ 数据` 格式,签名和加密的用法完全不同:

| | 签名(本篇) | 加密([RSA_PKCS](../rsa-pkcs/)) |
|---|---|---|
| 块类型 BT | `01` | `02` |
| PS | 全部 `FF` | 非零随机字节 |
| 数据 | DigestInfo(哈希) | 明文 |
| 私钥用于 | 生成签名 | 解密 |
| 确定性 | 是 | 否 |
| Bleichenbacher 1998 填充预言机 | 不适用(验证只用公钥,没有可询问的私钥操作) | 适用 |
| 现状 | 实现正确时仍被认为安全,广泛用于 X.509 证书 | 不推荐新系统使用 |

## 7. 宽松解析导致的签名伪造(Bleichenbacher 2006)

2006 年 Bleichenbacher 指出:如果验证方采用"解析"写法,并且**不检查 DigestInfo 之后是否还有多余字节**,那么在 e = 3 时,攻击者**不需要私钥**就能伪造签名:

1. 构造 `EM = 00 01 FF 00 ‖ DigestInfo(H) ‖ 垃圾字节`,只保留很短的 FF 串,把剩下的空间都留给末尾的"垃圾";
2. 通过调整垃圾字节,让 EM 接近一个完全立方数,直接计算立方根得到 s;
3. 验证方计算 `s³`,解析出正确的 `00 01 FF 00 DigestInfo(H)`,忽略后面的垃圾,于是判定"签名有效"。

之后又出现了多种变体,例如 2014 年针对 NSS 的 BERserk(利用 ASN.1 长度字段的宽松解析)。

**防御:**按第 5 节**重新编码并逐字节比较整个 EM**。这样任何多余字节、长度字段花样或 FF 串长度不对都会导致比较失败,也不需要写 ASN.1 解析器。

## 8. 安全要点

- **SHA-1 已不推荐用于签名**。2017 年 SHAttered 攻击给出了实际的 SHA-1 碰撞,2020 年出现了选择前缀碰撞。v1.5 签名没有随机 salt,碰撞攻击可以直接转化为签名伪造。新系统应改用 `SHA256_RSA_PKCS` 或 `SHA256_RSA_PKCS_PSS`。
- 实现正确时,v1.5 签名目前没有已知的实际攻击,但它没有安全证明。新协议(例如 TLS 1.3 的握手签名)要求使用 [PSS](../rsa-pss/)。
- 签名密钥和加密密钥分开使用。
- 签名不提供保密性,消息本身是明文发送的。

## 9. 交互实验台

下面的实验台把 v1.5 签名的 9 个步骤逐一展开:前 4 步是签名方用私钥签名,后 5 步是验证方用公钥验证。左侧原理图会**高亮当前步骤所在的位置**,右侧是 256 字节 EM 的实时状态,下方是本步的公式和真实数值。

可以试试:

- 第 4 步:"再签一次"的签名与第一次完全相同,确定性签名
- 「消息被改动」:填充和 DigestInfo 检查全部通过,只在第 9 步整体比较时发现 H 所在的 20 个字节不同
- 「签名被改动 1 bit」:EM′ 变成乱码,在第 6 步填充检查就失败

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/pkcs1sig-lab.html" title="SHA1_RSA_PKCS 实验台" loading="lazy"></iframe>
<p><a href="/crypto/pkcs1sig-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 10. 与 PSS 对比

| | SHA1_RSA_PKCS(v1.5) | [SHA1_RSA_PKCS_PSS](../rsa-pss/) |
|---|---|---|
| 编码 | `00 01 FF…FF 00 ‖ DigestInfo` | `maskedDB ‖ H ‖ bc` |
| 随机性 | 无 | 随机 salt |
| 哈希算法标识 | 签进 DigestInfo | 不签入,由参数约定 |
| 验证方式 | 重新编码后整体比较 | 还原 salt,重算 H′ 后比较 |
| 安全证明 | 无 | 有 |
| 使用情况 | X.509 证书、TLS 1.2、代码签名等,非常普遍 | TLS 1.3 握手签名必须使用 |

## 参考

- [RFC 8017 — PKCS #1 v2.2, §8.2 RSASSA-PKCS1-v1_5 与 §9.2 EMSA-PKCS1-v1_5](https://www.rfc-editor.org/rfc/rfc8017#section-8.2)
- H. Finney. *Bleichenbacher's RSA signature forgery based on implementation error*(2006 年 CRYPTO rump session 的整理)
- Intel Security. *BERserk Vulnerability*(2014)
- M. Stevens 等. *The first collision for full SHA-1*(SHAttered). CRYPTO 2017
