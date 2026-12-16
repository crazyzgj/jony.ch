---
title: "AES_CFB"
aliases: ["/docs/crypto/aes-cfb/"]
weight: 12
date: 2026-12-01
description: "AES 的 CFB 密文反馈模式:移位寄存器、段长 s(CFB-128 / CFB-8 / CFB-1)、加密串行解密并行、不需要填充;错误传播与 CFB-8 的自同步,以及 IV 重用的后果,附交互实验台。"
---

# AES_CFB

> **AES_CFB** 是以 CFB(Cipher Feedback,密文反馈)模式使用 AES,定义见 [NIST SP 800-38A §6.3](https://csrc.nist.gov/pubs/sp/800/38/a/final)。在 PKCS#11 里按段长有 `CKM_AES_CFB128`、`CKM_AES_CFB64`、`CKM_AES_CFB8`、`CKM_AES_CFB1` 四个机制,参数都是 16 字节的 IV;在 OpenSSL 里对应 `aes-128-cfb`(即 CFB-128)、`aes-128-cfb8`、`aes-128-cfb1`。

CFB 介于 [CBC](../aes-cbc/) 和 [CTR](../aes-ctr/) 之间:和 CTR 一样,AES 只用来生成密钥流,明文只参与异或;和 CBC 一样,下一段的输入取决于上一段的**密文**,所以块与块串成一条链。

## 1. 原理

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 220" role="img" aria-label="CFB-128 加密:上一块密文作为下一次 AES 的输入,结果与明文异或" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="fa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="60" y="10" width="110" height="30" rx="3" fill="#f5d17f"/><rect x="250" y="10" width="110" height="30" rx="3" fill="#e1e8ea"/><rect x="440" y="10" width="110" height="30" rx="3" fill="#e1e8ea"/>
    <rect x="60" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="250" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/><rect x="440" y="62" width="110" height="30" rx="15" fill="#e1e8ea"/>
    <rect x="136" y="116" width="44" height="28" rx="3" fill="#b9e5c6"/><rect x="326" y="116" width="44" height="28" rx="3" fill="#b9e5c6"/><rect x="516" y="116" width="44" height="28" rx="3" fill="#b9e5c6"/>
    <rect x="60" y="178" width="110" height="30" rx="3" fill="#10201f"/><rect x="250" y="178" width="110" height="30" rx="3" fill="#10201f"/><rect x="440" y="178" width="110" height="30" rx="3" fill="#10201f"/>
  </g>
  <g font-size="13" text-anchor="middle" fill="#10201f">
    <text x="115" y="30">IV</text><text x="305" y="30">I₁ = C₀</text><text x="495" y="30">I₂ = C₁</text>
    <text x="115" y="82">AES_K</text><text x="305" y="82">AES_K</text><text x="495" y="82">AES_K</text>
    <text x="158" y="135">P₀</text><text x="348" y="135">P₁</text><text x="538" y="135">P₂</text>
  </g>
  <g font-size="13" text-anchor="middle" fill="#edf1f2"><text x="115" y="198">C₀</text><text x="305" y="198">C₁</text><text x="495" y="198">C₂</text></g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M115 40V60" marker-end="url(#fa)"/><path d="M305 40V60" marker-end="url(#fa)"/><path d="M495 40V60" marker-end="url(#fa)"/>
    <path d="M115 92V117" marker-end="url(#fa)"/><path d="M305 92V117" marker-end="url(#fa)"/><path d="M495 92V117" marker-end="url(#fa)"/>
    <path d="M136 130H128" marker-end="url(#fa)"/><path d="M326 130H318" marker-end="url(#fa)"/><path d="M516 130H508" marker-end="url(#fa)"/>
    <path d="M115 141V176" marker-end="url(#fa)"/><path d="M305 141V176" marker-end="url(#fa)"/><path d="M495 141V176" marker-end="url(#fa)"/>
    <path d="M170 193H210V25H248" marker-end="url(#fa)"/><path d="M360 193H400V25H438" marker-end="url(#fa)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="115" cy="130" r="11"/><circle cx="305" cy="130" r="11"/><circle cx="495" cy="130" r="11"/></g>
  <path d="M104 130h22M115 119v22M294 130h22M305 119v22M484 130h22M495 119v22" stroke="#b3261e"/>
  <text x="216" y="110" font-size="11" fill="#4a5b5c">反馈</text><text x="406" y="110" font-size="11" fill="#4a5b5c">反馈</text>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">CFB-128 加密:IV 和之后每一块密文依次送进 AES,结果作为密钥流与明文异或</figcaption>
</figure>

一般形式(段长 s 位,寄存器 I 固定 128 位):

```text
I₀ = IV
Oⱼ = AES_K(Iⱼ)
Cⱼ = Pⱼ ⊕ MSB_s(Oⱼ)(取 AES 输出的前 s 位)
Iⱼ₊₁ = LSB₁₂₈₋ₛ(Iⱼ) ‖ Cⱼ(寄存器左移 s 位,补入刚得到的密文)
解密:Pⱼ = Cⱼ ⊕ MSB_s(AES_K(Iⱼ))
```

- **CFB-128**:s = 128,寄存器直接换成上一块密文,`Cⱼ = Pⱼ ⊕ AES_K(Cⱼ₋₁)`。
- **CFB-8**:s = 8,每处理 1 字节就要做一次完整的 AES,吞吐量只有 CFB-128 的 1/16。
- **CFB-1**:每处理 1 **位**做一次 AES,慢 128 倍,只在少数按位传输的场景出现。

几个性质:

- **不需要填充**:最后一段不足时只用密钥流的前几位,密文和明文一样长。
- **加密只能串行**:每一段要等上一段的密文出来。
- **解密可以并行**:所有寄存器的值都能直接从收到的密文得到。
- **只用 AES 的加密方向**:解密也是 `AES_K`,不需要 AES 逆运算。

## 2. 错误传播与自同步

一个出错的密文段从进入寄存器到被完全移出,会影响 ⌈128 / s⌉ 个后续段:

| 段长 | 某个密文字节被改了 1 位 | 丢了 1 个字节 |
|---|---|---|
| CFB-128 | 本块同一位精确翻转,**下一块**整块乱码,之后正常 | 块边界整体错位,之后**全部**无法恢复 |
| CFB-8 | 本字节同一位精确翻转,后面 16 字节乱码,之后正常 | 后面约 16 字节乱码,然后**自动恢复** |

注意 CFB-128 和 CBC 的错误模式正好相反:CBC 是"本块乱码 + 下一块精确翻转",CFB 是"本块精确翻转 + 下一块乱码"。

CFB-8 的**自同步**性质是它存在的主要理由:在串口、早期的终端加密这类按字符传输、可能丢字节的链路上,丢一个字节只会损坏一小段数据,不需要重新协商。实验台里在第 4 字节丢一个字节,第 4–19 字节是乱码,从第 20 字节起完全正确。

## 3. IV 的要求

CFB 的 IV 要求和 [CBC](../aes-cbc/) 相同:**不需要保密,但必须不可预测**,每次加密用新的随机值。

IV 重复时,两条消息在第一个不同的段之前密钥流完全相同:

- 相同的明文前缀得到相同的密文前缀;
- 第一个不同的段还会泄露 `P ⊕ P′`(CFB-128 下是一整块 16 字节,CFB-8 下是 1 字节);
- 之后寄存器里装进了不同的密文,密钥流就分开了。

这比 CTR 的计数器重用(整条消息全部泄露)要轻,但同样不能接受。

## 4. 只保密,不认证

和 ECB、CBC、CTR 一样,CFB 没有完整性保护。密文本段的位翻转会精确地翻转明文的同一位,攻击者只需要牺牲下一段(CFB-128 下是下一块)。实验台里把密文第 4 字节异或 `08`,"pay **1**00" 变成 "pay **9**00",解密方没有任何报错。

需要完整性时,应该使用 [AES-GCM](../aes-gcm/) 这样的认证加密模式,或者在 CFB 之后再加 MAC(Encrypt-then-MAC)。

## 5. 交互实验台

下面的实验台把 CFB 拆成 8 步:前 4 步是加密(输入、第一段、反馈、其余段),第 5–7 步是解密方(收到、解密、错误传播),第 8 步演示 IV 重用。右边 256 字节数据块的每一行是 16 字节。

可以试试:

- 「段长」在 CFB-128 和 CFB-8 之间切换:原理图上的寄存器左移箭头(≪ s)只在 CFB-8 下出现
- CFB-128 +「密文被改动」:第 6 步第 4 字节精确变成 "9",第 16–31 字节整块乱码
- CFB-8 +「传输中丢了 1 个字节」:乱码只持续 16 字节,然后自动恢复;同样的条件在 CFB-128 下,后面的数据全部无法恢复
- 第 8 步:同一个 IV、开头相同的两条消息,密文前缀完全一样
- 「示例 → NIST F.3.13」:CFB-128 密文应为 `3b3fd92eb72dad20…`;「示例 → NIST F.3.7」:CFB-8 密文应为 `3b79424c9c0dd436…`

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-cfb-lab.html" title="AES_CFB 实验台" loading="lazy"></iframe>
<p><a href="/crypto/aes-cfb-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. 与其他模式对比

| | [CBC](../aes-cbc/) | CFB-128 | CFB-8 | [CTR](../aes-ctr/) |
|---|---|---|---|---|
| 填充 | 需要 | 不需要 | 不需要 | 不需要 |
| IV | 不可预测 | 不可预测 | 不可预测 | 唯一 |
| 加密并行 | 不可以 | 不可以 | 不可以 | 可以 |
| 解密并行 | 可以 | 可以 | 可以 | 可以 |
| 用到 AES 逆运算 | 是 | 否 | 否 | 否 |
| 每字节 AES 次数 | 1/16 | 1/16 | 1 | 1/16 |
| 1 位密文错误 | 本块乱码 + 下一块同位翻转 | 本块同位翻转 + 下一块乱码 | 本字节翻转 + 后 16 字节乱码 | 只有同一位翻转 |
| 丢 1 字节后恢复 | 否 | 否 | 是(自同步) | 否 |
| PKCS#11 | `CKM_AES_CBC` | `CKM_AES_CFB128` | `CKM_AES_CFB8` | `CKM_AES_CTR` |

今天 CFB 主要出现在一些老协议和存量系统里(例如 OpenPGP 使用一种 CFB 变体)。新设计一般直接选择 CTR 或 GCM。

## 参考

- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final),§6.3 与附录 F.3(CFB 测试向量)
- [RFC 4880 §13.9 — OpenPGP CFB mode](https://www.rfc-editor.org/rfc/rfc4880#section-13.9)
