---
title: "Huawei Option 43"
weight: 1
bookToC: false
# 首页 Network Tools 列表和左侧菜单里加粗显示
featured: true
---

# Huawei Option 43 Online Calculator

In WLAN deployment, APs typically obtain the WAC's IP address through the DHCP Option 43 field. This tool can be used to quickly calculate the Option 43 Hex configuration string.

<div style="margin-top: 2rem; padding: 2rem; border: 1px solid var(--gray-200); border-radius: 8px; background-color: var(--gray-100);">
  <div style="margin-bottom: 1rem;">
    <label style="display: block; font-weight: bold; margin-bottom: 0.5rem;">WAC IP Address 1:</label>
    <input type="text" id="ip1" placeholder="e.g. 192.168.1.1" style="width: 100%; padding: 0.5rem; border: 1px solid #ccc; border-radius: 4px;" />
  </div>
  <div style="margin-bottom: 1rem;">
    <label style="display: block; font-weight: bold; margin-bottom: 0.5rem;">WAC IP Address 2 (Optional, active/standby scenario):</label>
    <input type="text" id="ip2" placeholder="e.g. 192.168.1.2" style="width: 100%; padding: 0.5rem; border: 1px solid #ccc; border-radius: 4px;" />
  </div>
  <button onclick="calculateOption43()" style="background-color: #CF0A2C; color: white; border: none; padding: 0.5rem 1rem; border-radius: 4px; cursor: pointer; font-weight: bold;">
    Calculate Option 43
  </button>

  <div style="margin-top: 2rem;">
    <strong style="display: block; margin-bottom: 0.5rem;">Calculation Result (Hex):</strong>
    <div class="o43-row">
      <div id="result" class="o43-out"></div>
      <button type="button" class="o43-copy" data-target="result">Copy</button>
    </div>
  </div>

  <div style="margin-top: 1.25rem;">
    <strong style="display: block; margin-bottom: 0.25rem;">Calculation Result (<code>\x</code> separated):</strong>
    <small style="display: block; margin-bottom: 0.5rem; color: #64748b;">Each byte is prefixed with <code>\x</code>, ready to paste into the option 43 field of DHCP servers that take escaped bytes.</small>
    <div class="o43-row">
      <div id="result-x" class="o43-out"></div>
      <button type="button" class="o43-copy" data-target="result-x">Copy</button>
    </div>
  </div>

  <div style="margin-top: 1.25rem;">
    <strong style="display: block; margin-bottom: 0.25rem;">Calculation Result (colon separated):</strong>
    <small style="display: block; margin-bottom: 0.5rem; color: #64748b;">For ISC dhcpd / dnsmasq, e.g. <code>option vendor-encapsulated-options 03:0B:…;</code></small>
    <div class="o43-row">
      <div id="result-colon" class="o43-out"></div>
      <button type="button" class="o43-copy" data-target="result-colon">Copy</button>
    </div>
  </div>
</div>

<style>
  .o43-row { display: flex; gap: .5rem; align-items: stretch; }
  .o43-out { flex: 1; padding: 1rem; background-color: #fff; border: 1px dashed #ccc; border-radius: 4px; font-family: monospace; word-break: break-all; min-height: 1.5rem; }
  .o43-copy { flex: 0 0 auto; padding: 0 1rem; border: 1px solid #ccc; border-radius: 4px; background: #fff; cursor: pointer; font-weight: 600; }
  .o43-copy:hover { border-color: #CF0A2C; color: #CF0A2C; }
</style>

<script>
// 主结果 + 两种分隔格式:030B31… → \x03\x0B\x31… / 03:0B:31…
function setOption43(msg, hex) {
    document.getElementById('result').innerText = msg;
    const bytes = hex ? hex.match(/../g) : [];
    document.getElementById('result-x').innerText = bytes.map(b => '\\x' + b).join('');
    document.getElementById('result-colon').innerText = bytes.join(':');
}

document.querySelectorAll('.o43-copy').forEach(btn => {
    btn.addEventListener('click', () => {
        const text = document.getElementById(btn.dataset.target).innerText.trim();
        if (!text) return;
        const done = () => { btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = 'Copy'; }, 1500); };
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(done);
        } else {
            const ta = document.createElement('textarea');
            ta.value = text; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); done(); } finally { ta.remove(); }
        }
    });
});

function calculateOption43() {
    const ip1 = document.getElementById('ip1').value.trim();
    const ip2 = document.getElementById('ip2').value.trim();
    
    let ipStr = '';
    if (ip1 && ip2) {
        ipStr = ip1 + ',' + ip2;
    } else if (ip1) {
        ipStr = ip1;
    } else if (ip2) {
        ipStr = ip2;
    }

    if (!ipStr) {
        setOption43('Please enter at least one IP address');
        return;
    }

    // Simple Regex validation for IP
    const ipRegex = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/;
    if (ip1 && !ipRegex.test(ip1)) {
        setOption43('IP Address 1 format is incorrect');
        return;
    }
    if (ip2 && !ipRegex.test(ip2)) {
        setOption43('IP Address 2 format is incorrect');
        return;
    }

    let hexStr = '';
    for (let i = 0; i < ipStr.length; i++) {
        hexStr += ipStr.charCodeAt(i).toString(16).toUpperCase().padStart(2, '0');
    }
    
    // Length (Hexadecimal)
    let lengthHex = ipStr.length.toString(16).toUpperCase().padStart(2, '0');
    // Sub-option type 03 + length + Hex converted from string
    let result = '03' + lengthHex + hexStr;
    
    setOption43(result, result);
}
</script>

## Calculation Instructions

The format of Huawei Option 43 field is usually: `03` (sub-option type) + `Length` (hexadecimal, 1 byte) + `ASCII Hexadecimal of comma-separated IP string`.

* **Single IP Example**: Input `192.168.1.1` (length 11 bytes, hexadecimal is `0B`)
  Output: `030B3139322E3136382E312E31`
  `\x` separated: `\x03\x0B\x31\x39\x32\x2E\x31\x36\x38\x2E\x31\x2E\x31`

* **Dual IP Example**: Input `192.168.1.1` and `192.168.1.2`, concatenated as `192.168.1.1,192.168.1.2` (length 23 bytes, hexadecimal is `17`)
  Output: `03173139322E3136382E312E312C3139322E3136382E312E32`
*(Note: According to the standard, when configuring two IP addresses, the calculation length should be the total length of the two IPs and the comma, which is `17`.)*
