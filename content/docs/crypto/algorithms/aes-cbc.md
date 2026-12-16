---
title: "AES_CBC"
aliases: ["/docs/crypto/aes-cbc/"]
weight: 11
date: 2026-11-30
description: "AES 的 CBC 模式:IV 与密文块链接、加密串行解密并行、PKCS#7 填充(CKM_AES_CBC_PAD),以及位翻转攻击、IV 篡改和填充预言机攻击,附交互实验台。"
---

# AES_CBC

> **AES_CBC** 是以 CBC(Cipher Block Chaining,密码块链接)模式使用 AES,定义见 [NIST SP 800-38A §6.2](https://csrc.nist.gov/pubs/sp/800/38/a/final)。在 PKCS#11 里有两个机制:`CKM_AES_CBC`(不填充,输入必须是 16 字节的整数倍)和 `CKM_AES_CBC_PAD`(自动做 PKCS#7 填充);在 OpenSSL 里对应 `aes-128-cbc` 等(默认带 PKCS#7 填充)。

[AES_ECB](../aes-ecb/) 的问题是块与块完全独立,相同的明文块会得到相同的密文块。CBC 的改进很直接:**加密每个块之前,先把它和上一个密文块异或**,让所有块串成一条链。

## 1. 原理

<figure style="margin:1.5rem 0;text-align:center">
<svg style="width:100%;max-width:600px;height:auto" viewBox="0 0 600 220" role="img" aria-label="CBC 加密:每个明文块先与前一个密文块异或再加密" font-family="ui-monospace, Menlo, Consolas, monospace">
  <defs><marker id="ca" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4a5b5c"/></marker></defs>
  <g stroke="#c3cfd1">
    <rect x="130" y="10" width="90" height="30" rx="3" fill="#b9e5c6"/><rect x="300" y="10" width="90" height="30" rx="3" fill="#b9e5c6"/><rect x="470" y="10" width="90" height="30" rx="3" fill="#b9e5c6"/>
    <rect x="130" y="110" width="90" height="34" rx="17" fill="#e1e8ea"/><rect x="300" y="110" width="90" height="34" rx="17" fill="#e1e8ea"/><rect x="470" y="110" width="90" height="34" rx="17" fill="#e1e8ea"/>
    <rect x="130" y="180" width="90" height="30" rx="3" fill="#10201f"/><rect x="300" y="180" width="90" height="30" rx="3" fill="#10201f"/><rect x="470" y="180" width="90" height="30" rx="3" fill="#10201f"/>
    <rect x="20" y="55" width="60" height="30" rx="3" fill="#f5d17f"/>
  </g>
  <g font-size="13" text-anchor="middle">
    <g fill="#10201f"><text x="175" y="30">P₀</text><text x="345" y="30">P₁</text><text x="515" y="30">P₂</text><text x="50" y="75">IV</text>
    <text x="175" y="132">AES_K</text><text x="345" y="132">AES_K</text><text x="515" y="132">AES_K</text></g>
    <g fill="#edf1f2"><text x="175" y="200">C₀</text><text x="345" y="200">C₁</text><text x="515" y="200">C₂</text></g>
  </g>
  <g stroke="#4a5b5c" stroke-width="1.4" fill="none">
    <path d="M175 40V58" marker-end="url(#ca)"/><path d="M345 40V58" marker-end="url(#ca)"/><path d="M515 40V58" marker-end="url(#ca)"/>
    <path d="M175 82V108" marker-end="url(#ca)"/><path d="M345 82V108" marker-end="url(#ca)"/><path d="M515 82V108" marker-end="url(#ca)"/>
    <path d="M175 144V178" marker-end="url(#ca)"/><path d="M345 144V178" marker-end="url(#ca)"/><path d="M515 144V178" marker-end="url(#ca)"/>
    <path d="M80 70H161" marker-end="url(#ca)"/>
    <path d="M220 195H255V70H331" marker-end="url(#ca)"/><path d="M390 195H425V70H501" marker-end="url(#ca)"/>
  </g>
  <g fill="#f2b5b0" stroke="#b3261e"><circle cx="175" cy="70" r="11"/><circle cx="345" cy="70" r="11"/><circle cx="515" cy="70" r="11"/></g>
  <path d="M164 70h22M175 59v22M334 70h22M345 59v22M504 70h22M515 59v22" stroke="#b3261e"/>
</svg>
<figcaption style="font-size:.9rem;color:#64748b;margin-top:.5rem">CBC 加密:每个明文块先和前一个密文块(第一块和 IV)异或,再用 AES 加密</figcaption>
</figure>

```text
加密:C₋₁ = IV
      Cᵢ = AES_K(Pᵢ ⊕ Cᵢ₋₁)
解密:Pᵢ = AES⁻¹_K(Cᵢ) ⊕ Cᵢ₋₁
发送:IV ‖ C₀ ‖ C₁ ‖ …
```

- 每个密文块都依赖于它之前的**全部**明文块,所以相同的明文块不再得到相同的密文块。
- **加密只能串行**(Cᵢ 要等 Cᵢ₋₁ 算完),**解密可以并行**(每块只依赖两个相邻的密文块)。
- 单个密文块损坏,只影响解密出的两个块(本块整块乱码,下一块对应位翻转),不会一路传播下去。

## 2. IV 的要求

IV(初始向量)是 16 字节,作为"第 −1 个密文块"参与第一块的异或。

| 要求 | 原因 |
|---|---|
| 不需要保密 | 通常直接放在密文前面一起发送 |
| **必须不可预测** | 每次加密用新的随机值。CBC 本身是确定性的:同一密钥、同一 IV、同一明文,得到完全相同的密文 |
| 不能被攻击者提前知道 | 2011 年的 BEAST 攻击正是利用 TLS 1.0 把上一条记录的最后一个密文块当作下一条记录的 IV,IV 可预测 |

IV 重复使用时,两条消息只要开头相同,密文开头也相同,攻击者就能看出它们的公共前缀。

## 3. 填充

CBC 和 ECB 一样只能处理 16 字节的整数倍,所以需要填充:

- `CKM_AES_CBC`:不填充,由调用方保证长度;
- `CKM_AES_CBC_PAD`:自动做 **PKCS#7** 填充,补 `n = 16 − (len mod 16)` 个值为 `n` 的字节,长度刚好是 16 的倍数时补一整块。

解密方去填充时要检查最后 `n` 个字节是否都等于 `n`。这一步会带来下面的**填充预言机攻击**。

## 4. CBC 的弱点:只有保密,没有完整性

CBC 只防止别人**读**数据,不防止别人**改**数据。攻击者不需要密钥就能做到:

**IV 篡改**。P₀ = AES⁻¹_K(C₀) ⊕ IV,IV 只参与异或。把 IV 的某个字节异或 Δ,P₀ 的同一个字节也被异或 Δ,其余全部不变。实验台里把 IV 第 4 字节异或 `08`('1' ⊕ '9'),"pay **1**00 to alice" 就变成了 "pay **9**00 to alice"。

**位翻转攻击**。把密文块 Cᵢ 的某一位翻转:Pᵢ 整块变成乱码,而 Pᵢ₊₁ 的**同一位**精确地翻转。攻击者牺牲一块,就能精确改写下一块。

**填充预言机攻击(Vaudenay 2002)**。如果解密方对"填充错误"和"其他错误"有不同反应(不同的错误码、不同的响应时间),攻击者就可以:

1. 修改 Cᵢ₋₁ 的最后一个字节,提交 `Cᵢ₋₁′ ‖ Cᵢ`,观察是否报"填充错误";
2. 最多 256 次尝试,就能找到使解密结果以 `01` 结尾的值,从而推出 Pᵢ 的最后一个字节;
3. 逐字节重复,**不需要密钥就能解出全部明文**,平均每字节约 128 次询问。

这个攻击曾影响 ASP.NET、Java Server Faces、TLS(POODLE 2014、Lucky 13 2013)等大量系统。

**防御:**

- 加密后再计算 MAC(Encrypt-then-MAC),解密前先验证 MAC,验证失败直接拒绝,根本不去解密和检查填充;
- 更好的做法是直接使用**带认证的加密模式**,如 [AES-GCM](../aes-gcm/) 或 ChaCha20-Poly1305。TLS 1.3 已经完全移除了 CBC。

## 5. 交互实验台

下面的实验台把 CBC 拆成 10 步:前 7 步是加密(分块、IV、⊕ IV、AES、链接、其余块、与 ECB 对比),后 3 步是解密。右边 256 字节数据块的**每一行就是一个 AES 块**。AES 本身的轮变换见 [AES_ECB](../aes-ecb/)。

可以试试:

- 第 7 步:默认明文里有 3 个相同的 "YELLOW SUBMARINE" 块,ECB 密文重复,CBC 密文全都不同
- 「随机生成」IV:同样的明文,密文完全不同
- 「C₀ 被翻转 1 bit」:第 10 步 P₀ 整块乱码,P₁ 只有第 4 字节变了("YELLOW" → "YELLNW"),而且没有任何报错
- 「IV 被改动」:第 9 步 "pay 100 to alice" 变成 "pay 900 to alice",只有 1 个字节不同
- 「示例 → NIST SP 800-38A」:密文应以 `7649abac8119b246…` 开头

<iframe id="crypto-lab" style="width:100%;height:1500px;border:1px solid #c3cfd1;border-radius:12px;display:block" src="/crypto/aes-cbc-lab.html" title="AES_CBC 实验台" loading="lazy"></iframe>
<p><a href="/crypto/aes-cbc-lab.html" target="_blank" rel="noopener">在新窗口全屏打开实验台 ↗</a> · 支持键盘 ← → 切换步骤、空格播放</p>

<script>
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'crypto-lab:height') return;
    document.getElementById('crypto-lab').style.height = (e.data.h + 2) + 'px';
  });
</script>

## 6. 与 ECB 对比

| | ECB | CBC |
|---|---|---|
| 相同明文块 → 相同密文块 | 是 | 否 |
| IV | 不需要 | 16 字节,必须不可预测 |
| 加密并行 | 可以 | 不可以 |
| 解密并行 | 可以 | 可以 |
| 一个密文块出错的影响 | 只影响本块 | 本块乱码 + 下一块对应位翻转 |
| 完整性保护 | 无 | 无(需另加 MAC) |
| 典型攻击 | 剪切拼接、模式泄露 | 位翻转、填充预言机 |
| PKCS#11 | `CKM_AES_ECB` | `CKM_AES_CBC`、`CKM_AES_CBC_PAD` |

## 参考

- [NIST SP 800-38A — Recommendation for Block Cipher Modes of Operation](https://csrc.nist.gov/pubs/sp/800/38/a/final),§6.2 与附录 F.2(CBC 测试向量)
- S. Vaudenay. *Security Flaws Induced by CBC Padding*. EUROCRYPT 2002
- B. Möller, T. Duong, K. Kotowicz. *This POODLE Bites: Exploiting the SSL 3.0 Fallback*(2014)
- [RFC 5652 §6.3 — PKCS#7 / CMS 填充](https://www.rfc-editor.org/rfc/rfc5652#section-6.3)
