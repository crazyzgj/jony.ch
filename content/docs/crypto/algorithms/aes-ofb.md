---
title: "AES_OFB"
aliases: ["/docs/crypto/aes-ofb/"]
weight: 13
date: 2026-12-01
description: "AES 的 OFB 输出反馈模式:反复加密 AES 的输出得到与数据无关的密钥流;可预计算、不需要填充、误码不扩散,但只能串行生成、不能随机访问;IV 重用与密钥流重叠的后果,附交互实验台。"
---

# AES_OFB

> **AES_OFB** 是以 OFB(Output Feedback,输出反馈)模式使用 AES,定义见 [NIST SP 800-38A §6.4](https://csrc.nist.gov/pubs/sp/800/38/a/final)。在 PKCS#11 里对应机制 `CKM_AES_OFB`,参数是 16 字节的 IV;在 OpenSSL 里对应 `aes-128-ofb` 等。

[CFB](../aes-cfb/) 把**密文**反馈回 AES,[CTR](../aes-ctr/) 加密一个**计数器**。OFB 反馈的是 AES 自己的**输出**:从 IV 开始,反复加密上一次的结果,得到一串密钥流。这串密钥流和明文、密文都没有关系。

## 1. 原理

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 220" role="img" aria-label="OFB 加密:AES 的输出既作为密钥流,又作为下一次 AES 的输入" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="oa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="60" y="10" width="110" height="30" rx="3" fill="#f5d17f"/>
    <rect x="60" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="250" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="440" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/>
    <rect x="136" y="122" width="44" height="28" rx="3" fill="#b9e5c6"/><rect x="326" y="122" width="44" height="28" rx="3" fill="#b9e5c6"/><rect x="516" y="122" width="44" height="28" rx="3" fill="#b9e5c6"/>
    <rect x="60" y="180" width="110" height="30" rx="3" fill="#10201f"/><rect x="250" y="180" width="110" height="30" rx="3" fill="#10201f"/><rect x="440" y="180" width="110" height="30" rx="3" fill="#10201f"/>
  </g>
  <g font-size="13" text-anchor="middle" fill="#10201f">
    <text x="115" y="30">IV</text>
    <text x="115" y="82">AES_K</text><text x="305" y="82">AES_K</text><text x="495" y="82">AES_K</text>
    <text x="158" y="141">P₀</text><text x="348" y="141">P₁</text><text x="538" y="141">P₂</text>
  </g>
  <g font-size="13" text-anchor="middle" fill="#edf1f2"><text x="115" y="200">C₀</text><text x="305" y="200">C₁</text><text x="495" y="200">C₂</text></g>
  <g font-size="11" text-anchor="middle" fill="#4a5b5c"><text x="210" y="38">O₀</text><text x="400" y="38">O₁</text></g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M115 40V60" marker-end="url(#oa)"/>
    <path d="M115 92V123" marker-end="url(#oa)"/><path d="M305 92V123" marker-end="url(#oa)"/><path d="M495 92V123" marker-end="url(#oa)"/>
    <path d="M115 106H210V46H305V60" marker-end="url(#oa)"/><path d="M305 106H400V46H495V60" marker-end="url(#oa)"/>
    <path d="M136 136H128" marker-end="url(#oa)"/><path d="M326 136H318" marker-end="url(#oa)"/><path d="M516 136H508" marker-end="url(#oa)"/>
    <path d="M115 147V178" marker-end="url(#oa)"/><path d="M305 147V178" marker-end="url(#oa)"/><path d="M495 147V178" marker-end="url(#oa)"/>
  </g>
  <g fill="#4a5b5c"><circle cx="115" cy="106" r="3"/><circle cx="305" cy="106" r="3"/></g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="115" cy="136" r="11"/><circle cx="305" cy="136" r="11"/><circle cx="495" cy="136" r="11"/></g>
  <path d="M104 136h22M115 125v22M294 136h22M305 125v22M484 136h22M495 125v22" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">OFB 加密:每次 AES 的输出 Oⱼ 一方面和明文异或,另一方面作为下一次 AES 的输入。明文和密文都不参与反馈</figcaption>
</figure>

```text
密钥流:O₀ = AES_K(IV),Oⱼ = AES_K(Oⱼ₋₁)
加密:Cⱼ = Pⱼ ⊕ Oⱼ
解密:Pⱼ = Cⱼ ⊕ Oⱼ(与加密完全相同的运算)
最后一块不足 16 字节时,只用 Oⱼ 的前几个字节
```

第一块和 CFB-128 完全相同(都是 `P₀ ⊕ AES_K(IV)`),从第二块开始才分开:CFB 加密的是 C₀,OFB 加密的是 O₀。

## 2. 性质

| 性质 | 说明 |
|---|---|
| 不需要填充 | 密文和明文一样长 |
| 密钥流可预计算 | 只依赖密钥和 IV,数据到来之前就能全部算好,之后只剩异或 |
| 密钥流只能串行生成 | Oⱼ 要等 Oⱼ₋₁ 算完,不能像 CTR 那样并行 |
| 不能随机访问 | 解密第 j 块需要先算出 O₀ … Oⱼ,共 j + 1 次 AES;CTR 只要 1 次 |
| 只用 AES 加密方向 | 解密也是 `AES_K` |
| 误码不扩散 | 密文的一位错误只影响明文的同一位,不会扩散到其他字节 |
| 不能自同步 | 丢失或多出一个字节,之后的数据全部错位,无法恢复 |

**误码不扩散**是 OFB 当年的主要卖点:在卫星链路这类有噪声的信道上,一位误码只损坏一位明文,纠错码可以照常工作。而 CBC / CFB 会把一位误码放大成一整块乱码。

但从安全角度看,这也意味着攻击者可以**精确地改写明文**:翻转密文的某一位,明文的同一位跟着翻转,其余完全不变,也没有任何报错。和 CTR 一样,OFB 必须配合 MAC 或者直接换成认证加密。

## 3. IV:必须唯一

OFB 的密钥流只取决于密钥和 IV,所以 IV 重复的后果和 [CTR 的计数器重用](../aes-ctr/)一样严重:

```text
C  = P  ⊕ KS
C′ = P′ ⊕ KS        → C ⊕ C′ = P ⊕ P′
```

整条消息都会泄露,而不只是公共前缀(对比 CBC、CFB)。

**密钥流重叠**是一个更隐蔽的问题。OFB 的密钥流是一条链 `IV → O₀ → O₁ → O₂ → …`。如果另一条消息的 IV′ 恰好等于这条链上的某个 Oₖ,它的密钥流就是 `Oₖ₊₁, Oₖ₊₂, …`,与第一条消息错开 k + 1 块,同样会泄露 `P ⊕ P′`。

- 用随机 IV 时,这种碰撞的概率极低;
- 但如果 IV 用可预测的方式生成(例如直接取上一条消息最后一块的 Oⱼ 作为下一条的 IV,看起来很"自然"),就会让两条消息的密钥流首尾相接甚至重叠;
- 实验台第 9 步演示了 IV′ = O₀ 的情况:把第二条密文和第一条错开一块对齐,已知第一条明文就能还原第二条。

此外,`Oⱼ = AES_K(Oⱼ₋₁)` 是在一个随机置换上反复迭代,理论上最终会进入一个循环;对于 128 位的分组,循环长度的期望值大约是 2¹²⁷ 块,实际不会遇到。早期 DES 时代的 OFB 曾允许只反馈 s < 64 位,那时循环可能很短,所以 SP 800-38A 只保留了整块反馈的 OFB。

## 4. 交互实验台

下面的实验台把 OFB 拆成 9 步:前 4 步是加密(输入、O₀、输出反馈、异或),第 5–7 步是解密方(收到、解密、预计算),第 8–9 步演示 IV 重用和密钥流重叠。右边 256 字节数据块的每一行就是一个 16 字节的块。

可以试试:

- 「密文被改动」:第 6 步只有第 4 字节出错,"pay 100" 变成 "pay 900",没有任何扩散,也没有报错
- 「传输中丢了 1 个字节」:从第 4 字节起全部是乱码,永远不会恢复(对比 CFB-8 的自同步)
- 第 7 步:不需要密文就能把密钥流全部算好,但不能直接跳到最后一块
- 第 8 步:同一个 IV 加密第二条消息,整条被还原
- 第 9 步:IV′ = O₀,密钥流错开一块,同样被还原
- 「示例 → NIST SP 800-38A F.4.1」:密文应为 `3b3fd92eb72dad20…`,第 1 块为 `7789508d16918f03f53c52dac54ed825`

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-ofb-lab.html" title="AES_OFB 实验台" loading="lazy"></iframe>
<p><a href="/crypto/aes-ofb-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 5. 三种"流式"模式对比

CFB、OFB、CTR 都把 AES 当作密钥流生成器,区别在于反馈什么:

| | [CFB](../aes-cfb/) | OFB | [CTR](../aes-ctr/) |
|---|---|---|---|
| AES 的输入 | 上一段密文 | 上一次 AES 输出 | 计数器 |
| 密钥流依赖数据 | 是 | 否 | 否 |
| 密钥流可预计算 | 否 | 是 | 是 |
| 加密并行 | 否 | 否 | 是 |
| 解密并行 | 是 | 否 | 是 |
| 随机访问 | 解密可以 | 否 | 是 |
| 1 位密文错误 | 本段翻转 + 后续乱码 | 只有同一位翻转 | 只有同一位翻转 |
| 丢字节后恢复 | CFB-8 可以 | 否 | 否 |
| IV 重用的后果 | 泄露公共前缀 | 整条泄露 | 整条泄露 |
| PKCS#11 | `CKM_AES_CFB*` | `CKM_AES_OFB` | `CKM_AES_CTR` |

OFB 的优点 CTR 基本都有,而且 CTR 还能并行和随机访问,所以新设计里几乎都选 CTR(或者带认证的 [GCM](../aes-gcm/))。OFB 今天主要出现在一些老标准和存量系统中。

## 参考

- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final),§6.4 与附录 F.4(OFB 测试向量)
- R. Davies, K. Parkin. *The Average Cycle Size of the Key Stream in Output Feedback Encipherment*. CRYPTO 1982
