---
title: "DES3_ECB"
aliases: ["/docs/crypto/des3-ecb/"]
weight: 20
date: 2026-12-01
description: "3DES(TDEA)的 ECB 模式:DES 的 Feistel 结构、F 函数与 S 盒、子密钥生成;3DES 为什么是加密-解密-加密、为什么不是 2DES(中间相遇攻击),双密钥与三密钥的区别,64 位分组带来的 Sweet32 问题与退役时间表,附交互实验台。"
---

# DES3_ECB

> **DES3_ECB** 是以 ECB 模式使用 3DES(Triple DES,标准名称 TDEA),定义见 [NIST SP 800-67](https://csrc.nist.gov/pubs/sp/800/67/r2/final);DES 本身定义在 FIPS 46-3。在 PKCS#11 里对应机制 `CKM_DES3_ECB`,密钥类型是 `CKK_DES3`(24 字节)或 `CKK_DES2`(16 字节),机制本身不做填充;在 OpenSSL 里对应 `des-ede3-ecb`(三密钥)和 `des-ede-ecb`(双密钥)。

DES 是 1977 年发布的数据加密标准,在 AES 出现之前统治了二十多年,至今仍大量存在于金融支付(PIN 加密、EMV 卡片)、老旧 HSM 和遗留系统中。它的 56 位密钥早已能被穷举,3DES 就是"把 DES 做三次"来延长它的寿命。

## 1. DES:16 轮 Feistel

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:620px;height:auto" viewBox="0 0 620 300" role="img" aria-label="DES 的一轮 Feistel 结构,以及 3DES 的加密-解密-加密" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="da" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="20" y="10" width="260" height="28" rx="3" fill="#e1e8ea"/>
    <rect x="20" y="60" width="100" height="28" rx="3" fill="#ffffff"/><rect x="180" y="60" width="100" height="28" rx="3" fill="#ffffff"/>
    <rect x="180" y="110" width="100" height="28" rx="3" fill="#b7d3f3"/>
    <rect x="20" y="190" width="100" height="28" rx="3" fill="#ffffff"/><rect x="180" y="190" width="100" height="28" rx="3" fill="#ffffff"/>
    <rect x="20" y="258" width="260" height="28" rx="3" fill="#e1e8ea"/>
    <rect x="430" y="10" width="140" height="28" rx="3" fill="#b9e5c6"/>
    <rect x="430" y="64" width="140" height="28" rx="14" fill="#e1e8ea"/><rect x="430" y="118" width="140" height="28" rx="14" fill="#e1e8ea"/><rect x="430" y="172" width="140" height="28" rx="14" fill="#e1e8ea"/>
    <rect x="430" y="226" width="140" height="28" rx="3" fill="#10201f"/>
  </g>
  <g font-size="12" text-anchor="middle" fill="#10201f">
    <text x="150" y="28">IP 初始置换</text>
    <text x="70" y="78">Lᵢ₋₁</text><text x="230" y="78">Rᵢ₋₁</text><text x="230" y="128">F(R, kᵢ)</text>
    <text x="70" y="208">Lᵢ</text><text x="230" y="208">Rᵢ</text><text x="150" y="276">交换 + IP⁻¹</text>
    <text x="500" y="28">明文块(8 字节)</text>
    <text x="500" y="82">E_K1 加密</text><text x="500" y="136">D_K2 解密</text><text x="500" y="190">E_K3 加密</text>
  </g>
  <text x="500" y="244" font-size="12" text-anchor="middle" fill="#edf1f2">密文块</text>
  <g font-size="11" fill="#4a5b5c"><text x="150" y="245" text-anchor="middle">× 16 轮</text><text x="500" y="290" text-anchor="middle">3DES:每个方框都是完整的 DES</text></g>
  <g stroke="#4a5b5c" stroke-width="1.3" fill="none">
    <path d="M70 38V58" marker-end="url(#da)"/><path d="M230 38V58" marker-end="url(#da)"/>
    <path d="M215 88V108" marker-end="url(#da)"/>
    <path d="M70 88V113" marker-end="url(#da)"/><path d="M180 124H82" marker-end="url(#da)"/>
    <path d="M70 136V150L230 172V188" marker-end="url(#da)"/>
    <path d="M260 88V96H292V156L70 172V188" marker-end="url(#da)"/>
    <path d="M70 218V256" marker-end="url(#da)"/><path d="M230 218V256" marker-end="url(#da)"/>
    <path d="M500 38V62" marker-end="url(#da)"/><path d="M500 92V116" marker-end="url(#da)"/><path d="M500 146V170" marker-end="url(#da)"/><path d="M500 200V224" marker-end="url(#da)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="70" cy="124" r="11"/></g>
  <path d="M59 124h22M70 113v22" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">左:DES 的一轮 Feistel,Lᵢ = Rᵢ₋₁,Rᵢ = Lᵢ₋₁ ⊕ F(Rᵢ₋₁, kᵢ)。右:3DES 把整个 DES 做三次</figcaption>
</figure>

DES 的分组是 **64 位(8 字节)**,密钥 64 位,其中每个字节的最低位是奇校验位,实际只有 **56 位**参与运算。

```text
L₀‖R₀ = IP(P)
第 i 轮:Lᵢ = Rᵢ₋₁,Rᵢ = Lᵢ₋₁ ⊕ F(Rᵢ₋₁, kᵢ)(i = 1 … 16)
C = IP⁻¹(R₁₆ ‖ L₁₆)
```

**F 函数**把 32 位的 R 和 48 位的子密钥混合,输出 32 位:

1. **E 扩展**:32 → 48 位。每 4 位一组,左右各借相邻组的 1 位,变成 6 位。
2. **与子密钥异或**:48 位。
3. **S 盒**:分成 8 组 6 位,分别查 S₁…S₈。每组的第 1、6 位选行(0–3),中间 4 位选列(0–15),输出 4 位,共 32 位。S 盒是 DES 唯一的非线性部分,当年设计时就考虑了抵抗差分密码分析(这一点直到 1990 年才被公开学界发现)。
4. **P 置换**:打乱 32 位的位置,让每个 S 盒的输出在下一轮进入不同的 S 盒。

**子密钥**:PC-1 从 64 位密钥中选出 56 位(丢掉校验位),分成 C、D 两半各 28 位;每轮各循环左移 1 或 2 位(16 轮共 28 位,正好转一圈),再用 PC-2 选出 48 位作为子密钥 kᵢ。

**Feistel 结构的好处**:F 函数不需要可逆。解密时用完全相同的结构,只把子密钥从 k₁₆ 倒着用到 k₁,就能逐轮还原。所以 DES 的加密和解密是同一套电路,这和 AES 需要单独的逆运算(InvSubBytes、InvMixColumns)不同。

## 2. 3DES:为什么是"加密-解密-加密"

```text
加密:C = E_K3( D_K2( E_K1(P) ) )
解密:P = D_K1( E_K2( D_K3(C) ) )
```

**为什么中间是解密?** 为了向下兼容。令 K1 = K2 = K3,前两步互相抵消,3DES 就退化成单 DES,支持 3DES 的设备可以和只支持 DES 的老设备互通。实验台的「K1 = K2 = K3」示例里,3DES 的输出和单 DES 完全相同。

**为什么不是做两次(2DES)?** 因为**中间相遇攻击**(meet-in-the-middle)。对 `C = E_K2(E_K1(P))`,攻击者拿到一组明文-密文对后:

1. 用所有 2⁵⁶ 个 K1 计算 E_K1(P),存进表;
2. 用所有 2⁵⁶ 个 K2 计算 D_K2(C),在表里查找;
3. 对上的 (K1, K2) 就是候选密钥。

总共约 2⁵⁷ 次运算,只比单 DES 多一位。同样的攻击用在三次 DES 上,至少要 2¹¹² 次,这就是三密钥 3DES 的有效强度是 **112 位**而不是 168 位的原因。

| 密钥选项 | 密钥长度 | 名义长度 | NIST 评估的安全强度 | PKCS#11 |
|---|---|---|---|---|
| 三密钥(K1、K2、K3 互不相同) | 24 字节 | 168 位 | 112 位 | `CKK_DES3` |
| 双密钥(K3 = K1) | 16 字节 | 112 位 | 80 位(已不允许使用) | `CKK_DES2` |
| 单密钥(K1 = K2 = K3) | 8 字节 | 56 位 | 等于单 DES | `CKK_DES` |

DES 还有 4 个**弱密钥**(如 `0101010101010101`),用它们加密两次会还原明文;以及 6 对半弱密钥。正规的密钥生成会排除它们。

## 3. ECB 模式

`CKM_DES3_ECB` 用同一把 3DES 密钥把每个 8 字节块独立加密,和 [AES_ECB](../aes-ecb/) 的问题完全一样:**相同的明文块得到相同的密文块**。而且 DES 的块只有 8 字节,重复更容易出现:一个 8 字节的字段、一串空格、全零的数据都会直接暴露。

ECB 在 DES 时代主要的合理用途是加密单个块的随机数据,例如:

- 用密钥加密密钥(KEK)包装另一把 DES 密钥;
- 金融行业的 PIN block(ISO 9564)本身就是一个 8 字节块;
- 计算密钥校验值 KCV:用密钥 ECB 加密 8 字节全零块,取前 3 字节。

加密多块数据时,应该使用 CBC 等其他模式,或者直接换成 AES。

## 4. 64 位分组的问题与退役

即使三密钥 3DES 的密钥足够长,**64 位的分组**本身也已经不够了。根据生日悖论,同一把密钥加密约 2³² 个块(32 GB)后,就很可能出现两个相同的密文块;在 CBC 模式下,这会泄露对应两个明文块的异或。2016 年的 **Sweet32** 攻击利用这一点,从长时间运行的 HTTPS(3DES-CBC)连接中恢复出了 cookie。

NIST 的时间表:

- SP 800-67 Rev.2(2017):同一把 3DES 密钥最多只能加密 **2²⁰ 个块**(8 MB);
- 双密钥 3DES 在 2015 年之后已不允许用于加密;
- SP 800-131A Rev.2:**2023 年底之后,3DES 不再允许用于加密**,只允许解密历史数据。

新系统应使用 [AES](../aes-ecb/)。

## 5. 交互实验台

下面的实验台把 DES3_ECB 拆成 12 步:前 8 步是 DES 加密一个块(分块、密钥、子密钥、IP、F 函数、Feistel、16 轮、IP⁻¹),即 3DES 的第一步 E_K1;第 9 步把 DES 做三次;第 10–11 步是 ECB 模式;第 12 步是解密。右边 256 字节数据块的每一行是 2 个 DES 块。

可以试试:

- 第 5 步:看 F 函数里 E 扩展、异或、8 个 S 盒查表和 P 置换的每一个中间值
- 第 11 步:默认明文里 "ATTACK!!" 出现了 3 次,密文 C₀ = C₂ = C₃
- 「示例 → NIST SP 800-67」:明文 "The qufck brown fox jump",密文应为 `a826fd8ce53b855f cce21c8112256fe6 68d5c05dd9b6b900`
- 「示例 → K1 = K2 = K3」:使用经典的 DES 教学例子(密钥 `133457799bbcdff1`,明文 `0123456789abcdef`),第 8 步 E_K1 的结果 `85e813540f0ab405`,第 9 步 3DES 的结果和它完全相同
- 「示例 → 双密钥」:16 字节密钥,K3 自动等于 K1

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/des3-ecb-lab.html" title="DES3_ECB 实验台" loading="lazy"></iframe>
<p><a href="/crypto/des3-ecb-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. 与 AES 对比

| | DES | 3DES | AES |
|---|---|---|---|
| 分组长度 | 64 位 | 64 位 | 128 位 |
| 密钥长度 | 56 位 | 112 / 168 位 | 128 / 192 / 256 位 |
| 有效安全强度 | 56 位(可穷举) | 80 / 112 位 | 128 位以上 |
| 结构 | 16 轮 Feistel | 3 × 16 轮 Feistel | 10–14 轮 SPN |
| 解密 | 同一结构,子密钥倒序 | 同左 | 需要逆运算 |
| 相对速度 | 慢 | 很慢(DES 的 3 倍) | 快(有 AES-NI 硬件指令) |
| 现状 | 已破解 | 2023 年后禁止用于加密 | 推荐 |
| PKCS#11 ECB 机制 | `CKM_DES_ECB` | `CKM_DES3_ECB` | `CKM_AES_ECB` |

## 参考

- [NIST SP 800-67 Rev.2 — Recommendation for the Triple Data Encryption Algorithm (TDEA) Block Cipher](https://csrc.nist.gov/pubs/sp/800/67/r2/final)(含三密钥示例)
- FIPS 46-3 — Data Encryption Standard (DES)(已撤销)
- [NIST SP 800-131A Rev.2 — Transitioning the Use of Cryptographic Algorithms and Key Lengths](https://csrc.nist.gov/pubs/sp/800/131/a/r2/final)
- K. Bhargavan, G. Leurent. *On the Practical (In-)Security of 64-bit Block Ciphers*(Sweet32),ACM CCS 2016
- W. Diffie, M. Hellman. *Exhaustive Cryptanalysis of the NBS Data Encryption Standard*,1977
