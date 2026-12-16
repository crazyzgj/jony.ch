---
title: "RSA-PKCS-OAEP"
aliases: ["/docs/crypto/rsa-oaep/"]
weight: 3
date: 2026-11-27
description: "OAEP 最优非对称加密填充:两轮 Feistel 原理图、RFC 8017 编码与解码步骤,以及可逐步演示的交互实验台。"
---


# RSA-PKCS-OAEP

> **OAEP**(Optimal Asymmetric Encryption Padding,最优非对称加密填充)由 Bellare 和 Rogaway 在 1994 年提出,后来写入 PKCS#1 v2(现行版本是 [RFC 8017](https://www.rfc-editor.org/rfc/rfc8017#section-7.1))。在 PKCS#11 里它对应机制 `CKM_RSA_PKCS_OAEP`,在 OpenSSL 里对应 `rsa_padding_mode:oaep`。

## 1. 为什么 RSA 需要填充

直接计算 `c = mᵉ mod n` 的"教科书 RSA"有三个致命问题:

- **确定性**:同一个明文永远得到同一个密文。攻击者可以把猜测的明文自己加密一遍,与截获的密文比对。
- **可延展**:把密文乘以 `sᵉ`,解密结果就变成 `m·s`。攻击者能在不知道明文的情况下有意义地篡改它。
- **小明文**:如果 `m` 很小、`e = 3`,可能出现 `mᵉ < n`,直接开三次方就能还原明文。

OAEP 在加密前先对明文做一次**带随机数的可逆编码**:加入随机 seed 解决确定性问题,加入冗余结构(lHash、PS、01)让解密端能发现任何篡改。

## 2. 原理图

OAEP 的核心是一个**两轮 Feistel 网络**,G 和 H 是两个"把任意输入扩展/压缩到指定长度"的哈希函数:

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:360px;height:auto" viewBox="0 0 320 300" role="img" aria-label="OAEP 原理图:m 与 000 和随机数 r 经过 G、H 两轮异或得到 X 和 Y" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="oa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M85 54V72H186V54M118 72V99" marker-end="url(#oa)"/>
    <path d="M270 54V181" marker-end="url(#oa)"/>
    <path d="M270 110H217" marker-end="url(#oa)"/>
    <path d="M183 110H128" marker-end="url(#oa)"/>
    <path d="M118 120V249" marker-end="url(#oa)"/>
    <path d="M118 190H183" marker-end="url(#oa)"/>
    <path d="M217 190H260" marker-end="url(#oa)"/>
    <path d="M270 199V249" marker-end="url(#oa)"/>
    <path d="M112 90l12-8M264 86l12-8M112 232l12-8M264 232l12-8" stroke-width="1"/>
  </g>
  <circle cx="270" cy="110" r="3" fill="#4a5b5c"/><circle cx="118" cy="190" r="3" fill="#4a5b5c"/>
  <rect x="20" y="20" width="130" height="34" rx="3" fill="#b7d3f3" stroke="#c3cfd1"/>
  <rect x="156" y="20" width="60" height="34" rx="3" fill="#b9e5c6" stroke="#c3cfd1"/>
  <rect x="240" y="20" width="60" height="34" rx="3" fill="#f5d17f" stroke="#c3cfd1"/>
  <rect x="20" y="250" width="196" height="34" rx="3" fill="#b7d3f3" stroke="#c3cfd1"/>
  <rect x="240" y="250" width="60" height="34" rx="3" fill="#f5d17f" stroke="#c3cfd1"/>
  <g fill="#10201f" font-size="14" text-anchor="middle">
    <text x="85" y="42">m</text><text x="186" y="42">000</text><text x="270" y="42">r</text>
    <text x="118" y="272">X</text><text x="270" y="272">Y</text>
  </g>
  <g fill="#4a5b5c" font-size="10">
    <text x="20" y="67">n−k₀−k₁</text><text x="196" y="67">k₁</text><text x="281" y="88">k₀</text>
    <text x="78" y="234">n−k₀</text><text x="281" y="234">k₀</text>
  </g>
  <circle cx="118" cy="110" r="9" fill="#f2b5b0" stroke="#b3261e"/><path d="M109 110h18M118 101v18" stroke="#b3261e"/>
  <circle cx="270" cy="190" r="9" fill="#f2b5b0" stroke="#b3261e"/><path d="M261 190h18M270 181v18" stroke="#b3261e"/>
  <circle cx="200" cy="110" r="16" fill="#f8dcd8" stroke="#b3261e"/><text x="200" y="115" text-anchor="middle" font-size="14" fill="#10201f">G</text>
  <circle cx="200" cy="190" r="16" fill="#f8dcd8" stroke="#b3261e"/><text x="200" y="195" text-anchor="middle" font-size="14" fill="#10201f">H</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">经典 OAEP 原理图(维基百科记号):X = (m‖0^k₁) ⊕ G(r),Y = r ⊕ H(X)</figcaption>
</figure>

加密:

```text
X = (m ‖ 00…0) ⊕ G(r)      第一轮:用随机数 r 生成的掩码遮住消息
Y = r ⊕ H(X)                第二轮:用 X 生成的掩码遮住随机数
输出 X ‖ Y,再做 RSA 运算
```

解密时把两轮倒过来做:先 `r = Y ⊕ H(X)`,再 `m‖00…0 = X ⊕ G(r)`,最后检查末尾的 k₁ 个 0 是否还在。**只要 X 或 Y 有任何一位被改,r 就会算错,G(r) 整个跟着错,冗余的 0 几乎不可能还成立**。这就是 OAEP 能检测篡改的原因。

### 维基记号与 RFC 8017 的对应

真正实现时用的是 RFC 8017 的版本,结构相同,只是名字和细节不同:

| 维基百科原理图 | RFC 8017 / PKCS#1 v2.2 | 说明 |
|---|---|---|
| `m` | `M` | 明文 |
| `000…`(k₁ 个 0) | `lHash ‖ PS ‖ 01` | 冗余部分。lHash = Hash(label),PS 是若干个 00,01 是分隔符 |
| `m ‖ 000…` | `DB` | Data Block,长度 k − hLen − 1 |
| `r`(k₀ 位) | `seed`(hLen 字节) | 随机数,长度等于哈希输出长度 |
| `G` | `MGF1(seed, len(DB))` | 把 seed 扩展成和 DB 一样长的掩码 |
| `H` | `MGF1(maskedDB, hLen)` | 把 maskedDB 压缩成和 seed 一样长的掩码 |
| `X` | `maskedDB` | |
| `Y` | `maskedSeed` | |
| `X ‖ Y` | `EM = 00 ‖ maskedSeed ‖ maskedDB` | 注意顺序是 Y 在前;首字节 00 保证 EM < n |

## 3. 加密:EME-OAEP 编码(RFC 8017 §7.1.1)

以 RSA-2048(k = 256 字节)、SHA-1(hLen = 20)为例:

```text
1. lHash = Hash(L)                       L 是 label,默认为空
2. PS    = (k − mLen − 2·hLen − 2) 个 00
3. DB    = lHash ‖ PS ‖ 01 ‖ M           长度 k − hLen − 1 = 235
4. seed  = 随机 hLen 字节                 20 字节
5. dbMask     = MGF1(seed, k − hLen − 1)  → G
6. maskedDB   = DB ⊕ dbMask
7. seedMask   = MGF1(maskedDB, hLen)      → H
8. maskedSeed = seed ⊕ seedMask
9. EM = 00 ‖ maskedSeed ‖ maskedDB        256 字节
10. c = EM^e mod n                        RSA 公钥运算
```

**[MGF1](../mgf1/)** 本身很简单:`Hash(输入 ‖ 00000000) ‖ Hash(输入 ‖ 00000001) ‖ …`,拼够长度后截断。

## 4. 解密与校验(RFC 8017 §7.1.2)

```text
11. EM = c^d mod n                        私钥运算,通常用 CRT 加速
12. 拆开 EM = Y ‖ maskedSeed ‖ maskedDB
    seed = maskedSeed ⊕ MGF1(maskedDB, hLen)
13. DB   = maskedDB ⊕ MGF1(seed, k − hLen − 1)
14. 校验:Y == 00?  DB 开头 == Hash(L)?  PS 之后是 01?
15. 全部通过 → 输出 01 之后的 M;任何一项失败 → 只返回统一的"解密错误"
```

第 15 步的"统一错误"非常关键:如果实现对"首字节不是 00"和"lHash 不对"给出不同的错误或耗时,攻击者就能利用这个差异(Manger 攻击,2001)逐步解出明文。

## 5. 长度限制

明文最长 `k − 2·hLen − 2` 字节:

| 密钥 | OAEP 哈希 | 最长明文 |
|---|---|---|
| RSA-2048 | SHA-1 | 214 字节 |
| RSA-2048 | SHA-256 | 190 字节 |
| RSA-3072 | SHA-256 | 318 字节 |
| RSA-4096 | SHA-256 | 446 字节 |

所以 OAEP 只用来加密**短数据**,典型用法是加密一把对称密钥(混合加密),大量数据交给 AES-GCM。

## 6. 交互实验台

下面的实验台把上面 15 个步骤逐一展开。左侧原理图会**高亮当前步骤所在的位置**:加密时数据向下流,解密时竖线全部反向,而 G、H 两条横线方向不变,这正是 Feistel 结构可逆的原因。中间是 256 字节数据块的实时状态,右侧是本步的公式和真实数值。

可以试试:

- 切换 seed:同一明文,密文完全不同(随机性来自 seed)
- 「密文被改动 1 bit」:看一个比特的改动如何让 seed、DB 全部变成乱码,第 12 步就失败
- 「解密端 label 不同」:seed 和 DB 都能正确还原,却在第 14 步的 lHash 校验失败


<iframe id="oaep-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/oaep-lab.html" title="OAEP 实验台" loading="lazy"></iframe>
<p><a href="/crypto/oaep-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'oaep-lab:height') return;
    document.getElementById('oaep-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 7. 安全要点

- **新系统一律用 OAEP,不要用 PKCS#1 v1.5 加密填充**:后者在 1998 年就被 Bleichenbacher 的"百万消息攻击"攻破,至今仍不断出现变种(ROBOT 等)。
- **解密失败只能有一种错误、一种耗时**,否则会被 Manger 攻击利用。
- **两端参数必须完全一致**:OAEP 哈希、MGF1 哈希、label,任何一个不同都会解密失败。不同的库默认值并不相同(例如 OpenSSL 默认 SHA-1,不少其他实现默认 SHA-256),跨系统对接时最容易在这里出错。
- 用 SHA-1 做 OAEP 哈希目前仍是安全的(OAEP 不依赖抗碰撞性),但新设计建议直接用 SHA-256。
- 实验台里的 RSA 密钥是公开的演示密钥,只用于讲解。

## 参考

- [RFC 8017 — PKCS #1 v2.2, §7.1 RSAES-OAEP](https://www.rfc-editor.org/rfc/rfc8017#section-7.1)
- [维基百科:最优非对称加密填充](https://zh.wikipedia.org/wiki/%E6%9C%80%E4%BC%98%E9%9D%9E%E5%AF%B9%E7%A7%B0%E5%8A%A0%E5%AF%86%E5%A1%AB%E5%85%85)
- M. Bellare, P. Rogaway. *Optimal Asymmetric Encryption — How to Encrypt with RSA*. EUROCRYPT 1994
- J. Manger. *A Chosen Ciphertext Attack on RSA OAEP as Standardized in PKCS #1 v2.0*. CRYPTO 2001

