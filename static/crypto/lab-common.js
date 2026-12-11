/* 密码学实验台共享引擎:RSA 演示密钥与运算、256 字节数据块、播放控制、步骤条、可高亮的原理图。
   每个实验台页面只需提供 build(params) → steps,以及原理图的方框/连线和每一步的高亮映射。 */
(function(){
'use strict';
const K=256;
/* 界面语言:页面 <html lang="en"> 时用英文,否则中文。tr(中文, English) */
const EN=/^en/i.test(document.documentElement.lang||'');
const tr=(zh,en)=>EN?en:zh;
const TE=new TextEncoder();
const hex=u=>{let s='';for(let i=0;i<u.length;i++)s+=u[i].toString(16).padStart(2,'0');return s;};
const unhex=h=>{const o=new Uint8Array(h.length/2);for(let i=0;i<o.length;i++)o[i]=parseInt(h.substr(i*2,2),16);return o;};
const cat=(...a)=>{let n=0;for(const x of a)n+=x.length;const o=new Uint8Array(n);let p=0;for(const x of a){o.set(x,p);p+=x.length;}return o;};
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const b1=n=>Uint8Array.of(n);
const xor=(a,b)=>{const o=new Uint8Array(a.length);for(let i=0;i<a.length;i++)o[i]=a[i]^b[i];return o;};

/* ---------- 哈希与 MGF1 ---------- */
function sha1(data){
  const l=data.length,total=((l+9+63)>>6)<<6,p=new Uint8Array(total);p.set(data);p[l]=0x80;
  const dv=new DataView(p.buffer),bl=l*8;dv.setUint32(total-8,Math.floor(bl/4294967296));dv.setUint32(total-4,bl>>>0);
  const H=Uint32Array.of(0x67452301,0xEFCDAB89,0x98BADCFE,0x10325476,0xC3D2E1F0),w=new Uint32Array(80);
  for(let o=0;o<total;o+=64){
    for(let i=0;i<16;i++)w[i]=dv.getUint32(o+i*4);
    for(let i=16;i<80;i++){const x=w[i-3]^w[i-8]^w[i-14]^w[i-16];w[i]=(x<<1)|(x>>>31);}
    let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4];
    for(let i=0;i<80;i++){
      let f,k;
      if(i<20){f=(b&c)|(~b&d);k=0x5A827999;}
      else if(i<40){f=b^c^d;k=0x6ED9EBA1;}
      else if(i<60){f=(b&c)|(b&d)|(c&d);k=0x8F1BBCDC;}
      else{f=b^c^d;k=0xCA62C1D6;}
      const t=(((a<<5)|(a>>>27))+f+e+k+w[i])>>>0;
      e=d;d=c;c=((b<<30)|(b>>>2))>>>0;b=a;a=t;
    }
    H[0]+=a;H[1]+=b;H[2]+=c;H[3]+=d;H[4]+=e;
  }
  const out=new Uint8Array(20),ov=new DataView(out.buffer);for(let i=0;i<5;i++)ov.setUint32(i*4,H[i]);return out;
}
const K256=Uint32Array.of(
0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2);
function sha256(data){
  const l=data.length,total=((l+9+63)>>6)<<6,p=new Uint8Array(total);p.set(data);p[l]=0x80;
  const dv=new DataView(p.buffer),bl=l*8;dv.setUint32(total-8,Math.floor(bl/4294967296));dv.setUint32(total-4,bl>>>0);
  const H=Uint32Array.of(0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19),w=new Uint32Array(64);
  for(let o=0;o<total;o+=64){
    for(let i=0;i<16;i++)w[i]=dv.getUint32(o+i*4);
    for(let i=16;i<64;i++){
      const a=w[i-15],b=w[i-2];
      const s0=((a>>>7)|(a<<25))^((a>>>18)|(a<<14))^(a>>>3);
      const s1=((b>>>17)|(b<<15))^((b>>>19)|(b<<13))^(b>>>10);
      w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;
    }
    let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for(let i=0;i<64;i++){
      const S1=((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7));
      const ch=(e&f)^(~e&g);
      const t1=(h+S1+ch+K256[i]+w[i])>>>0;
      const S0=((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10));
      const mj=(a&b)^(a&c)^(b&c);
      const t2=(S0+mj)>>>0;
      h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
    }
    H[0]+=a;H[1]+=b;H[2]+=c;H[3]+=d;H[4]+=e;H[5]+=f;H[6]+=g;H[7]+=h;
  }
  const out=new Uint8Array(32),ov=new DataView(out.buffer);for(let i=0;i<8;i++)ov.setUint32(i*4,H[i]);return out;
}
const HASH={'SHA-1':{name:'SHA-1',fn:sha1,len:20},'SHA-256':{name:'SHA-256',fn:sha256,len:32}};
/* MGF1:Hash(seed ‖ 计数器) 拼接后截断;返回结果和每一块,供实验台逐块展示 */
function mgf1(h,seed,len){
  const blocks=[];let got=0;
  for(let ctr=0;got<len;ctr++){
    const d=h.fn(cat(seed,Uint8Array.of(ctr>>>24,(ctr>>>16)&255,(ctr>>>8)&255,ctr&255)));
    blocks.push({ctr,d});got+=d.length;
  }
  return{out:cat(...blocks.map(b=>b.d)).slice(0,len),blocks};
}

/* ---------- AES(FIPS-197)----------
   state 按列优先存放:state[r + 4c] 即输入的第 r + 4c 个字节。S-box 由 GF(2⁸) 求逆 + 仿射变换生成,避免手抄表格出错。 */
const AES=(()=>{
  const SB=new Uint8Array(256),ISB=new Uint8Array(256);
  const rotl8=(x,s)=>((x<<s)|(x>>>(8-s)))&255;
  let p=1,q=1;
  do{
    p=(p^((p<<1)&255)^(p&0x80?0x1b:0))&255;
    q^=q<<1;q^=q<<2;q^=q<<4;q&=255;if(q&0x80)q^=0x09;
    SB[p]=(q^rotl8(q,1)^rotl8(q,2)^rotl8(q,3)^rotl8(q,4)^0x63)&255;
  }while(p!==1);
  SB[0]=0x63;
  for(let i=0;i<256;i++)ISB[SB[i]]=i;
  const xt=b=>((b<<1)^(b&0x80?0x1b:0))&255;
  const mul=(a,b)=>{let r=0;while(b){if(b&1)r^=a;a=xt(a);b>>=1;}return r;};
  function expandKey(key){
    const Nk=key.length/4,Nr=Nk+6,W=new Uint8Array(16*(Nr+1));
    W.set(key);let rcon=1;
    for(let i=Nk;i<4*(Nr+1);i++){
      let t=W.slice(4*(i-1),4*i);
      if(i%Nk===0){t=Uint8Array.of(SB[t[1]]^rcon,SB[t[2]],SB[t[3]],SB[t[0]]);rcon=xt(rcon);}
      else if(Nk>6&&i%Nk===4)t=t.map(x=>SB[x]);
      for(let j=0;j<4;j++)W[4*i+j]=W[4*(i-Nk)+j]^t[j];
    }
    const rk=[];for(let r=0;r<=Nr;r++)rk.push(W.slice(16*r,16*r+16));
    return{Nr,rk};
  }
  const sub=s=>s.map(x=>SB[x]),isub=s=>s.map(x=>ISB[x]);
  const shift=s=>{const o=new Uint8Array(16);for(let r=0;r<4;r++)for(let c=0;c<4;c++)o[r+4*c]=s[r+4*((c+r)%4)];return o;};
  const ishift=s=>{const o=new Uint8Array(16);for(let r=0;r<4;r++)for(let c=0;c<4;c++)o[r+4*((c+r)%4)]=s[r+4*c];return o;};
  const mixWith=(s,m)=>{const o=new Uint8Array(16);
    for(let c=0;c<4;c++){const a=s.slice(4*c,4*c+4);
      for(let r=0;r<4;r++)o[4*c+r]=mul(a[0],m[r][0])^mul(a[1],m[r][1])^mul(a[2],m[r][2])^mul(a[3],m[r][3]);}
    return o;};
  const MIX=[[2,3,1,1],[1,2,3,1],[1,1,2,3],[3,1,1,2]],IMIX=[[14,11,13,9],[9,14,11,13],[13,9,14,11],[11,13,9,14]];
  const mix=s=>mixWith(s,MIX),imix=s=>mixWith(s,IMIX);
  const ark=(s,k)=>s.map((x,i)=>x^k[i]);
  /* 加密一个块;trace 记录每轮每一步之后的 state */
  function encryptBlock(ks,block){
    const tr=[];let s=ark(block,ks.rk[0]);tr.push({r:0,op:'ARK',s});
    for(let r=1;r<=ks.Nr;r++){
      s=sub(s);tr.push({r,op:'SB',s});
      s=shift(s);tr.push({r,op:'SR',s});
      if(r<ks.Nr){s=mix(s);tr.push({r,op:'MC',s});}
      s=ark(s,ks.rk[r]);tr.push({r,op:'ARK',s});
    }
    return{out:s,trace:tr};
  }
  function decryptBlock(ks,block){
    let s=ark(block,ks.rk[ks.Nr]);
    for(let r=ks.Nr-1;r>=0;r--){s=isub(ishift(s));s=ark(s,ks.rk[r]);if(r>0)s=imix(s);}
    return s;
  }
  return{SB,ISB,expandKey,encryptBlock,decryptBlock,sub,shift,mix,ark};
})();

/* ---------- GCM(NIST SP 800-38D,96 位 IV)----------
   GF(2¹²⁸) 乘法按规范的"位反射"约定:X 的最高位是 x⁰ 的系数,约简多项式对应 R = e1 ‖ 0¹²⁰。 */
const GCM=(()=>{
  const R=0xe1n<<120n,toB=u=>BigInt('0x'+hex(u)),fromB=n=>unhex(n.toString(16).padStart(32,'0'));
  function mul(Xu,Yu){
    const X=toB(Xu);let Z=0n,V=toB(Yu);
    for(let i=127;i>=0;i--){if((X>>BigInt(i))&1n)Z^=V;V=(V&1n)?(V>>1n)^R:V>>1n;}
    return fromB(Z);
  }
  const inc32=b=>{const o=b.slice();for(let i=15;i>=12;i--){o[i]=(o[i]+1)&255;if(o[i])break;}return o;};
  const pad16=u=>{const o=new Uint8Array(Math.ceil(u.length/16)*16);o.set(u);return o;};
  const lenBlock=(a,c)=>{const o=new Uint8Array(16);
    const w=(off,n)=>{const v=BigInt(n)*8n;for(let i=0;i<8;i++)o[off+7-i]=Number((v>>BigInt(8*i))&255n);};
    w(0,a);w(8,c);return o;};
  function ghash(H,data){
    let Xv=new Uint8Array(16);const blocks=[],xs=[];
    for(let i=0;i<data.length;i+=16){const b=data.slice(i,i+16);blocks.push(b);Xv=mul(xor(Xv,b),H);xs.push(Xv);}
    return{out:Xv,blocks,xs};
  }
  /* 计算密钥流、密文和标签;解密验证时用同样的函数对收到的数据重算 */
  function seal(ks,iv,P,A){
    const H=AES.encryptBlock(ks,new Uint8Array(16)).out,J0=cat(iv,Uint8Array.of(0,0,0,1));
    const nb=Math.ceil(P.length/16),ctrs=[],S=[];let ctr=J0;
    for(let i=0;i<nb;i++){ctr=inc32(ctr);ctrs.push(ctr);S.push(AES.encryptBlock(ks,ctr).out);}
    const KS=cat(...S).slice(0,P.length),C=xor(P,KS);
    const gin=cat(pad16(A),pad16(C),lenBlock(A.length,C.length)),g=ghash(H,gin);
    const EJ0=AES.encryptBlock(ks,J0).out,T=xor(EJ0,g.out);
    return{H,J0,ctrs,S,KS,C,gin,g,EJ0,T};
  }
  return{mul,inc32,pad16,lenBlock,ghash,seal};
})();

/* ---------- DES / 3DES(FIPS 46-3、NIST SP 800-67)----------
   内部用位数组(0/1)表示,下标 0 是最高位;置换表按标准写法从 1 开始编号。 */
const DES=(()=>{
  const IP=[58,50,42,34,26,18,10,2,60,52,44,36,28,20,12,4,62,54,46,38,30,22,14,6,64,56,48,40,32,24,16,8,
            57,49,41,33,25,17,9,1,59,51,43,35,27,19,11,3,61,53,45,37,29,21,13,5,63,55,47,39,31,23,15,7];
  const FP=new Array(64);IP.forEach((v,i)=>{FP[v-1]=i+1;});
  const E=[];for(let i=0;i<8;i++)E.push((4*i+31)%32+1,4*i+1,4*i+2,4*i+3,4*i+4,(4*i+4)%32+1);
  const P=[16,7,20,21,29,12,28,17,1,15,23,26,5,18,31,10,2,8,24,14,32,27,3,9,19,13,30,6,22,11,4,25];
  const PC1=[57,49,41,33,25,17,9,1,58,50,42,34,26,18,10,2,59,51,43,35,27,19,11,3,60,52,44,36,
             63,55,47,39,31,23,15,7,62,54,46,38,30,22,14,6,61,53,45,37,29,21,13,5,28,20,12,4];
  const PC2=[14,17,11,24,1,5,3,28,15,6,21,10,23,19,12,4,26,8,16,7,27,20,13,2,
             41,52,31,37,47,55,30,40,51,45,33,48,44,49,39,56,34,53,46,42,50,36,29,32];
  const SH=[1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1];
  const S=[
    [14,4,13,1,2,15,11,8,3,10,6,12,5,9,0,7, 0,15,7,4,14,2,13,1,10,6,12,11,9,5,3,8, 4,1,14,8,13,6,2,11,15,12,9,7,3,10,5,0, 15,12,8,2,4,9,1,7,5,11,3,14,10,0,6,13],
    [15,1,8,14,6,11,3,4,9,7,2,13,12,0,5,10, 3,13,4,7,15,2,8,14,12,0,1,10,6,9,11,5, 0,14,7,11,10,4,13,1,5,8,12,6,9,3,2,15, 13,8,10,1,3,15,4,2,11,6,7,12,0,5,14,9],
    [10,0,9,14,6,3,15,5,1,13,12,7,11,4,2,8, 13,7,0,9,3,4,6,10,2,8,5,14,12,11,15,1, 13,6,4,9,8,15,3,0,11,1,2,12,5,10,14,7, 1,10,13,0,6,9,8,7,4,15,14,3,11,5,2,12],
    [7,13,14,3,0,6,9,10,1,2,8,5,11,12,4,15, 13,8,11,5,6,15,0,3,4,7,2,12,1,10,14,9, 10,6,9,0,12,11,7,13,15,1,3,14,5,2,8,4, 3,15,0,6,10,1,13,8,9,4,5,11,12,7,2,14],
    [2,12,4,1,7,10,11,6,8,5,3,15,13,0,14,9, 14,11,2,12,4,7,13,1,5,0,15,10,3,9,8,6, 4,2,1,11,10,13,7,8,15,9,12,5,6,3,0,14, 11,8,12,7,1,14,2,13,6,15,0,9,10,4,5,3],
    [12,1,10,15,9,2,6,8,0,13,3,4,14,7,5,11, 10,15,4,2,7,12,9,5,6,1,13,14,0,11,3,8, 9,14,15,5,2,8,12,3,7,0,4,10,1,13,11,6, 4,3,2,12,9,5,15,10,11,14,1,7,6,0,8,13],
    [4,11,2,14,15,0,8,13,3,12,9,7,5,10,6,1, 13,0,11,7,4,9,1,10,14,3,5,12,2,15,8,6, 1,4,11,13,12,3,7,14,10,15,6,8,0,5,9,2, 6,11,13,8,1,4,10,7,9,5,0,15,14,2,3,12],
    [13,2,8,4,6,15,11,1,10,9,3,14,5,0,12,7, 1,15,13,8,10,3,7,4,12,5,6,11,0,14,9,2, 7,11,4,1,9,12,14,2,0,6,10,13,15,3,5,8, 2,1,14,7,4,10,8,13,15,12,9,0,3,5,6,11]
  ];
  const bits=u=>{const b=[];for(const x of u)for(let i=7;i>=0;i--)b.push((x>>i)&1);return b;};
  const bytes=b=>{const o=new Uint8Array(Math.ceil(b.length/8));for(let i=0;i<b.length;i++)o[i>>3]|=b[i]<<(7-(i&7));return o;};
  const perm=(b,t)=>t.map(i=>b[i-1]);
  const rol=(a,n)=>a.slice(n).concat(a.slice(0,n));
  const bh=b=>hex(bytes(b));                                   // 位数组 → 十六进制(长度是 8 的倍数时)
  const b6=b=>b.join('').match(/.{1,6}/g).join(' ');            // 48 位按 6 位分组
  /* 子密钥:PC-1 去掉 8 个校验位 → C、D 各 28 位 → 每轮循环左移 1 或 2 位 → PC-2 取 48 位 */
  function schedule(key){
    const cd=perm(bits(key),PC1);let C=cd.slice(0,28),D=cd.slice(28);const sub=[];
    for(let i=0;i<16;i++){C=rol(C,SH[i]);D=rol(D,SH[i]);sub.push(perm(C.concat(D),PC2));}
    return{sub,pc1:cd};
  }
  /* F(R, k) = P(S(E(R) ⊕ k)) */
  function f(R,k){
    const e=perm(R,E),x=e.map((v,i)=>v^k[i]),s=[],look=[];
    for(let j=0;j<8;j++){
      const g=x.slice(6*j,6*j+6),row=g[0]*2+g[5],col=g[1]*8+g[2]*4+g[3]*2+g[4],v=S[j][row*16+col];
      look.push({row,col,v});for(let i=3;i>=0;i--)s.push((v>>i)&1);
    }
    return{e,x,s,look,p:perm(s,P)};
  }
  /* 16 轮 Feistel;解密结构完全相同,只是子密钥倒序 */
  function crypt(ks,block,decrypt){
    const ip=perm(bits(block),IP);let L=ip.slice(0,32),R=ip.slice(32);const rounds=[];
    for(let i=0;i<16;i++){
      const k=ks.sub[decrypt?15-i:i],F=f(R,k),nR=L.map((v,j)=>v^F.p[j]);
      rounds.push({L,R,k,F,nL:R,nR});L=R;R=nR;
    }
    const pre=R.concat(L);   // 最后一轮之后左右交换
    return{out:bytes(perm(pre,FP)),ip,rounds,pre};
  }
  /* 3DES(EDE):8 / 16 / 24 字节密钥 → K1、K2、K3 */
  function tdesKeys(key){
    const k1=key.slice(0,8),k2=key.length>8?key.slice(8,16):k1,k3=key.length>16?key.slice(16,24):k1;
    return{k:[k1,k2,k3],s:[schedule(k1),schedule(k2),schedule(k3)]};
  }
  function tdesEnc(t,x){const a=crypt(t.s[0],x).out,b=crypt(t.s[1],a,true).out,c=crypt(t.s[2],b).out;return{a,b,out:c};}
  function tdesDec(t,x){const a=crypt(t.s[2],x,true).out,b=crypt(t.s[1],a).out,c=crypt(t.s[0],b,true).out;return{a,b,out:c};}
  return{IP,FP,E,P,PC1,PC2,SH,S,bits,bytes,bh,b6,schedule,f,crypt,tdesKeys,tdesEnc,tdesDec};
})();

/* ---------- RSA ---------- */
const b2n=u=>u.length?BigInt('0x'+hex(u)):0n;
const n2b=(n,len)=>unhex(n.toString(16).padStart(len*2,'0'));
function modPow(b,e,m){let r=1n;b%=m;while(e>0n){if(e&1n)r=r*b%m;e>>=1n;b=b*b%m;}return r;}
function modInv(a,m){let r0=((a%m)+m)%m,r1=m,s0=1n,s1=0n;while(r1){const q=r0/r1;[r0,r1]=[r1,r0-q*r1];[s0,s1]=[s1,s0-q*s1];}return((s0%m)+m)%m;}
const KEY=(()=>{
  const p=BigInt('0xe601602ccbf8d458d4e3c7d493f48415ed93f4b8ae415b26d05369b09cef49de00f3f85f86af11b295f3c40f515b2404c4b820aceb4b38dcf11b6f66c943c5fbc3e3a8faab310e4fc912f20c255c4b80f77519360d1940def6b86a284cd54a88f20a7e6af62b6d03da7d67e9d531f127e390f422ee069abdb1f13dd32611c43b'),q=BigInt('0xe23210af0f13930f2c8ba449d3a2e42e68b2f41f1bb8b1d57a9989b7b61ddea1cfbf7e89dee69df9c95aa665903953d3f2d67115e04a9998e7dd1e71717460bffab4f689e10009b84c05ab2f609427a641d6d7e998c95249a08ee8669bf6187d5ad41346fb7ae9682cc159b49ee5ed5ad19d5450faab9e713406b7fdce2feafb'),e=65537n,n=p*q;
  return{p,q,e,n,dP:modInv(e,p-1n),dQ:modInv(e,q-1n),qInv:modInv(q,p)};
})();
const nBytes=n2b(KEY.n,K);
const rsaPublic=bytes=>n2b(modPow(b2n(bytes),KEY.e,KEY.n),K);
function rsaPrivateCRT(c){
  const mP=modPow(c%KEY.p,KEY.dP,KEY.p),mQ=modPow(c%KEY.q,KEY.dQ,KEY.q);
  const h=(KEY.qInv*(((mP-mQ)%KEY.p+KEY.p)%KEY.p))%KEY.p;
  return{mP,mQ,h,m:mQ+KEY.q*h};
}
/* 传输中翻转最后一字节的最低位(保证结果仍 < n) */
function tamperLast(c){const sent=c.slice(),from=sent[K-1];sent[K-1]^=1;if(b2n(sent)>=KEY.n)sent[K-1]^=3;return{sent,from,to:sent[K-1]};}
/* 可延展性:c′ = c · sᵉ mod n,解密得到 s·m mod n */
const mulCipher=(c,s)=>n2b(b2n(c)*modPow(BigInt(s),KEY.e,KEY.n)%KEY.n,K);
/* 随机字节池:fixed 时用固定种子,方便复现 */
function randPool(len,fixed){
  const u=new Uint8Array(len);
  if(!fixed){crypto.getRandomValues(u);return u;}
  let a=0x5eed1234;
  for(let i=0;i<len;i++){a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;u[i]=((t^(t>>>14))>>>0)&255;}
  return u;
}

/* ---------- 步骤数据辅助 ---------- */
const X=u=>({t:'hex',h:hex(u)}),T=s=>({t:'txt',s}),OK=s=>({t:'ok',s}),BAD=s=>({t:'bad',s});
const blank=()=>Array.from({length:K},()=>({v:-1,r:'e'}));
const put=(st,at,bytes,r)=>{const o=st.slice();for(let j=0;j<bytes.length;j++)o[at+j]={v:bytes[j],r};return o;};
const fillAll=(bytes,r)=>Array.from(bytes,v=>({v,r}));
const eBits=KEY.e.toString(2).split('');
const rsaAux=()=>({type:'rsa',title:tr(`平方-乘法:e 的 ${eBits.length} 个二进制位`,`Square-and-multiply: the ${eBits.length} bits of e`),bits:eBits});
const crtAux=(crt,out)=>({type:'crt',title:tr('CRT:两次 1024 位模幂','CRT: two 1024-bit exponentiations'),
  note:tr(`dP 约 ${KEY.dP.toString(2).length} 位,dQ 约 ${KEY.dQ.toString(2).length} 位,代替一次 2048 位的指数。`,`dP is about ${KEY.dP.toString(2).length} bits and dQ about ${KEY.dQ.toString(2).length} bits, replacing one 2048-bit exponent.`),
  lines:[['mP','c^dP mod p',n2b(crt.mP,128)],['mQ','c^dQ mod q',n2b(crt.mQ,128)],['h','qInv·(mP − mQ) mod p',n2b(crt.h,128)],[tr('结果','result'),'mQ + q·h',out]]});
const CRT_FORMULA='mP = c^dP mod p\nmQ = c^dQ mod q\nh  = qInv·(mP − mQ) mod p\n'+tr('结果','result')+' = mQ + q·h';
const RSA_DESC=tr(`e = 65537,二进制只有 ${eBits.length} 位,用平方-乘法只需要 ${eBits.length-1} 次平方和 1 次乘法,所以公钥运算很快。`,`e = 65537 has only ${eBits.length} bits in binary, so square-and-multiply needs just ${eBits.length-1} squarings and 1 multiplication, which is why the public-key operation is fast.`);

/* ---------- 原理图 ---------- */
/* spec: {vb, boxes:{id:{x,y,w,h,t,f,hatch,rx,inv,opt}}, circles:{id:{x,y,r,t,xor,opt}},
          edges:{id:{p,n0,n1,rev,opt}}, ann:[[x,y,anchor,text]], jn:[[x,y]], map:[{i,o}], caption(dec)}
   t 可以是字符串,或 dec => 字符串。加密时连线按 p 的方向;解密时 rev 的连线反向。 */
function makeDiagram(spec){
  const txt=(t,dec)=>typeof t==='function'?t(dec):(t||'');
  function svg(dec,opt){
    const vis=(o,id)=>!o.opt||opt.has(id);
    let s=`<svg class="dg" viewBox="${spec.vb}" role="img" aria-label="${tr('原理图','Diagram')}, ${dec?tr('解密方向','decryption'):tr('加密方向','encryption')}"><defs>`+
      `<pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.5" height="6" style="fill:var(--fg);opacity:.18"/></pattern>`+
      [['n','--fg-2'],['o','--accent'],['b','--err']].map(([k,v])=>`<marker id="ar-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" style="fill:var(${v})"/></marker>`).join('')+`</defs>`;
    for(const[a,b,anc,t]of spec.ann||[])s+=`<text class="an" x="${a}" y="${b}" text-anchor="${anc}">${t}</text>`;
    for(const[id,e]of Object.entries(spec.edges||{})){
      if(!vis(e,id))continue;
      const r=dec&&e.rev,p=r?[...e.p].reverse():e.p,head=r?e.n0:e.n1;
      s+=`<g class="edge" data-id="${id}" data-arrow="${head?1:0}"><path d="M${p.map(q=>q.join(' ')).join('L')}"/></g>`;
    }
    for(const[x,y]of spec.jn||[])s+=`<circle class="jn" cx="${x}" cy="${y}" r="3"/>`;
    for(const[id,b]of Object.entries(spec.boxes||{})){
      if(!vis(b,id))continue;
      s+=`<g class="nd" data-id="${id}"><rect class="bx" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.rx||3}" style="fill:var(${b.f||'--surface'})"/>`+
        (b.hatch?`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="3" fill="url(#hatch)"/>`:'')+
        `<text x="${b.x+b.w/2}" y="${b.y+b.h/2+4}" text-anchor="middle"${b.inv?' style="fill:var(--bg)"':''}>${txt(b.t,dec)}</text></g>`;
    }
    for(const[id,c]of Object.entries(spec.circles||{})){
      if(!vis(c,id))continue;
      s+=`<g class="nd" data-id="${id}"><circle class="bx" cx="${c.x}" cy="${c.y}" r="${c.r}" style="fill:var(--surface)"/>`+
        (c.xor?`<path class="xorp" d="M${c.x-c.r} ${c.y}H${c.x+c.r}M${c.x} ${c.y-c.r}V${c.y+c.r}"/>`:`<text class="op" x="${c.x}" y="${c.y+5}" text-anchor="middle">${txt(c.t,dec)}</text>`)+`</g>`;
    }
    return s+'</svg>';
  }
  let key=null;
  function show(host,cap,built,i){
    const steps=built.steps,s=steps[i],dec=s.phase==='dec',opt=new Set(built.dgOpt||[]);
    const k=dec+'|'+[...opt].sort().join(',');
    if(key!==k){host.innerHTML=svg(dec,opt);key=k;}
    let from=i;while(from>0&&steps[from-1].phase===s.phase)from--;
    const past=new Set();
    for(let j=from;j<i;j++){const m=spec.map[j]||{o:[]};(m.i||[]).concat(m.o||[]).forEach(x=>past.add(x));}
    const cur=spec.map[i]||{o:[]},I=new Set(cur.i||[]),O=new Set(cur.o||[]);
    const bad=s.dgBad?new Set(s.dgBad):(s.fail?O:new Set());
    host.querySelectorAll('[data-id]').forEach(g=>{
      const id=g.dataset.id,o=O.has(id),inn=I.has(id)&&!o,b=(o||inn)&&bad.has(id);
      g.classList.toggle('o',o&&!b);g.classList.toggle('b',b);g.classList.toggle('in',inn&&!b);
      g.classList.toggle('fu',!o&&!inn&&!past.has(id));
      if(g.classList.contains('edge')){
        const p=g.firstChild;
        if(g.dataset.arrow==='1')p.setAttribute('marker-end',`url(#ar-${b?'b':o?'o':'n'})`);else p.removeAttribute('marker-end');
      }
    });
    cap.innerHTML=spec.caption?spec.caption(dec,built):'';
  }
  return{show};
}

/* ---------- 页面骨架 ---------- */
const SKELETON=`
<section class="strip" aria-label="${tr('播放控制','Playback controls')}">
  <div class="ctl">
    <div class="grp">
      <button type="button" class="btn" data-r="prev"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M12 2.5v11L5 8zM3 2.5h2v11H3z"/></svg>${tr('上一步','Previous')}</button>
      <button type="button" class="btn pri" data-r="play"></button>
      <button type="button" class="btn" data-r="next">${tr('下一步','Next')}<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4 2.5v11L11 8zM11 2.5h2v11h-2z"/></svg></button>
    </div>
    <div class="grp">
      <span class="pos" data-r="pos"></span>
      <label class="spd">${tr('速度','Speed')}
        <select data-r="spd"><option value="slow">${tr('慢','Slow')}</option><option value="mid" selected>${tr('中','Medium')}</option><option value="fast">${tr('快','Fast')}</option></select>
      </label>
    </div>
  </div>
  <div class="railwrap"><nav class="rail" data-r="rail" aria-label="${tr('步骤','Steps')}"></nav></div>
</section>
<main class="stage" data-r="stage">
  <div class="dgcol"><section class="panel">
    <h3>${tr('原理图 · 当前步骤','Diagram · current step')}</h3>
    <div class="dgwrap" data-r="dg"></div>
    <p class="dgcap" data-r="dgcap"></p>
  </section></div>
  <div class="left">
    <section class="panel">
      <h3>${tr('数据块 · 256 字节','Data block · 256 bytes')}</h3>
      <div class="lab-grid" data-r="grid" role="img" aria-label="${tr('256 字节数据块','256-byte data block')}"></div>
      <div class="readout" data-r="readout">${tr('悬停或点按任意字节查看详情','Hover over or tap any byte for details')}</div>
    </section>
    <div class="legend" data-r="legend"></div>
    <p class="hint" data-r="hint" hidden>${tr('实线框:本步读取的区域。虚线框:本步写入的区域。','Solid outline: area read in this step. Dashed outline: area written in this step.')}</p>
  </div>
  <div class="right" aria-live="polite">
    <section>
      <div class="pills"><span class="pill" data-r="pstep"></span><span class="pill" data-r="pact"></span></div>
      <h2 data-r="ttl"></h2>
      <p class="desc" data-r="desc"></p>
      <p class="note" data-r="note"></p>
      <pre class="formula" data-r="formula"></pre>
    </section>
    <section class="vals">
      <h3 data-r="auxt">${tr('数值','Values')}</h3>
      <div data-r="aux"></div>
      <dl class="rows" data-r="rows"></dl>
    </section>
  </div>
</main>
<footer>
  <details class="keybox">
    <summary>${tr('演示用密钥','Demo key')}</summary>
    <p>${tr('页面内置一把 RSA-2048 演示密钥,私钥因子写在页面脚本里,谁都能看到,只用于讲解,不要拿它保护任何真实数据。','The page has a built-in RSA-2048 demo key. Its private factors are in the page script for anyone to see; it is only for explanation, so never use it to protect real data.')}</p>
    <dl class="rows" data-r="keyrows"></dl>
  </details>
</footer>`;

const ICON={
  play:'<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4 2.5v11L13 8z"/></svg>',
  pause:'<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4 2.5h3v11H4zM9 2.5h3v11H9z"/></svg>'
};
const SPEED={slow:1.8,mid:1,fast:.5};

/* cfg: {root, names, order, lanes:[[title,from,to]], read(), build(p), diagram, watch:{change:[ids],input:[ids]}} */
function run(cfg){
  cfg.root.innerHTML=SKELETON;
  const R=k=>cfg.root.querySelector(`[data-r="${k}"]`);
  const NAMES=cfg.names,ORDER=cfg.order,BLANK=blank();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const diagram=makeDiagram(cfg.diagram);
  const PL=cfg.phaseLabels||[tr('加密方 · 只用公钥','Encryptor · public key only'),tr('解密方 · 使用私钥','Decryptor · uses the private key')];
  let built=null,idx=0,playing=false,anim=null,nextAt=0,raf=0,main=null,auxGrid=null,rv=[];

  function makeGrid(host){
    host.classList.add('gwrap');
    let lab='';for(let r=0;r<16;r++)lab+=`<span>${r*16}</span>`;
    host.innerHTML=`<div class="gl" aria-hidden="true">${lab}</div><div class="gc"></div>`;
    const gc=host.querySelector('.gc'),cells=[];
    for(let i=0;i<K;i++){const d=document.createElement('div');d.className='c k-e';d.dataset.i=i;gc.appendChild(d);cells.push(d);}
    const g={cache:new Array(K).fill(''),txt:new Array(K).fill(null),fl:new Array(K).fill(''),prev:BLANK,cur:BLANK,lo:-1,hi:-1};
    g.set=(prev,cur,hl,tg)=>{
      g.prev=prev;g.cur=cur;let lo=-1,hi=-1;
      for(let i=0;i<K;i++)if(prev[i].v!==cur[i].v||prev[i].r!==cur[i].r){if(lo<0)lo=i;hi=i;}
      g.lo=lo;g.hi=hi;g.fl.fill('');
      for(const[a,b]of hl||[])for(let i=a;i<b;i++)g.fl[i]+=' hl';
      for(const[a,b]of tg||[])for(let i=a;i<b;i++)g.fl[i]+=' tg';
    };
    g.paint=t=>{
      const front=t>=1?K:(g.lo<0?0:g.lo+Math.floor(t*(g.hi-g.lo+1)));
      for(let i=0;i<K;i++){
        const s=i<front?g.cur[i]:g.prev[i];
        const cn='c k-'+s.r+g.fl[i]+((t<1&&i<front&&i>=front-8)?' fr':'');
        if(g.cache[i]!==cn){cells[i].className=cn;g.cache[i]=cn;}
        const tx=s.v<0?'':(s.v<16?'0':'')+s.v.toString(16);
        if(g.txt[i]!==tx){cells[i].textContent=tx;g.txt[i]=tx;}
      }
    };
    const info=e=>{
      const c=e.target.closest('.c');if(!c)return;
      const i=+c.dataset.i,s=g.cur[i];
      R('readout').textContent=s.v<0?`#${i} · ${tr('空','empty')}`:`#${i} · ${NAMES[s.r]||''} · 0x${s.v.toString(16).padStart(2,'0')} · ${s.v} · ${s.v.toString(2).padStart(8,'0')}`;
    };
    gc.addEventListener('pointerover',info);gc.addEventListener('click',info);
    return g;
  }

  function valueNode(v){
    const f=document.createDocumentFragment();
    if(v.t==='hex'){
      const full=v.h;
      if(full===''){f.append(tr('(空)','(empty)'));return f;}
      const short=full.length>56?full.slice(0,36)+'…'+full.slice(-12):full;
      const b=document.createElement('button');b.type='button';b.className='hexv';b.textContent=short;
      b.title=tr('点击展开或收起','Click to expand or collapse');b.setAttribute('aria-expanded','false');
      b.addEventListener('click',()=>{const open=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',String(!open));b.textContent=open?short:full;});
      f.append(b);
      const c=document.createElement('span');c.className='bc';c.textContent=`${full.length/2} ${tr('字节','bytes')}`;f.append(c);
    }else{
      const s=document.createElement('span');
      if(v.t==='ok'){s.className='ok';s.textContent='✓ '+v.s;}else if(v.t==='bad'){s.className='bad';s.textContent='✗ '+v.s;}else s.textContent=v.s;
      f.append(s);
    }
    return f;
  }
  function fillRows(dl,rows){
    dl.textContent='';
    for(const[k,v]of rows){
      const r=document.createElement('div');r.className='row';
      const dt=document.createElement('dt');dt.textContent=k;
      const dd=document.createElement('dd');dd.append(valueNode(v));
      r.append(dt,dd);dl.append(r);
    }
  }
  function renderAux(s){
    const box=R('aux');box.textContent='';rv=[];auxGrid=null;
    const a=s.aux;R('auxt').textContent=a?a.title:tr('本步的数值','Values for this step');
    if(!a)return;
    if(a.type==='mask'){
      // 与左侧数据块逐字节对齐的小网格(掩码、M′ 等)
      const h=document.createElement('div');h.className='auxgrid';box.append(h);
      auxGrid=makeGrid(h);auxGrid.set(BLANK,a.cells,null,null);
    }else if(a.type==='mgf'){
      const ol=document.createElement('ol');ol.className='mgf';
      const hl=a.blocks[0].d.length,last=a.blocks.length-1,keep=a.need-last*hl;
      a.blocks.forEach((b,i)=>{
        const li=document.createElement('li');li.className='rv';
        const l=document.createElement('span');l.className='ctr';
        l.textContent=`${a.hname}(${a.tag} ‖ ${b.ctr.toString(16).padStart(8,'0')})`;
        const c=document.createElement('code');const h=hex(b.d);
        if(i===last&&keep<hl){c.append(h.slice(0,keep*2));const cut=document.createElement('span');cut.className='cut';cut.textContent=h.slice(keep*2);cut.title=tr('截断时丢弃','dropped by truncation');c.append(cut);}
        else c.textContent=h;
        li.append(l,c);ol.append(li);
      });
      box.append(ol);
    }else if(a.type==='list'){
      // 通用列表:[[标签, 值(Uint8Array 或字符串)]]
      const ol=document.createElement('ol');ol.className='mgf';
      for(const[k,v]of a.items){
        const li=document.createElement('li');li.className='rv';
        const l=document.createElement('span');l.className='ctr';l.textContent=k;
        const c=document.createElement('code');c.textContent=typeof v==='string'?v:hex(v);
        li.append(l,c);ol.append(li);
      }
      box.append(ol);
    }else if(a.type==='state'){
      // AES 4×4 状态矩阵(列优先):mats = [{label, b, hl:[下标]} 或 '→' 之类的运算符号]
      const w=document.createElement('div');w.className='states';
      for(const m of a.mats){
        if(typeof m==='string'){const o=document.createElement('span');o.className='opx';o.textContent=m;w.append(o);continue;}
        const f=document.createElement('figure');f.className='st rv';
        let h='<table>';
        for(let r=0;r<4;r++){h+='<tr>';for(let c=0;c<4;c++){const i=r+4*c;h+=`<td${m.hl&&m.hl.includes(i)?' class="hl"':''}>${m.b[i].toString(16).padStart(2,'0')}</td>`;}h+='</tr>';}
        f.innerHTML=h+'</table>';
        const cap=document.createElement('figcaption');cap.textContent=m.label;f.append(cap);
        w.append(f);
      }
      box.append(w);
      if(a.note){const p=document.createElement('p');p.className='auxnote';p.textContent=a.note;box.append(p);}
    }else if(a.type==='rsa'){
      const d=document.createElement('div');d.className='bits';
      a.bits.forEach((b,i)=>{const x=document.createElement('div');x.className='bit rv';x.innerHTML=`<b>${b}</b><i>${i===0?'= m':(b==='1'?'² × m':'²')}</i>`;d.append(x);});
      box.append(d);
      const p=document.createElement('p');p.className='auxnote';
      p.textContent=tr('从最高位开始:第一位直接取 m,之后每一位先平方,位是 1 时再乘一次 m,每步都对 n 取模。','Starting from the top bit: the first bit just takes m; each following bit squares first and multiplies by m once more when the bit is 1, reducing mod n at every step.');box.append(p);
    }else if(a.type==='crt'){
      const ol=document.createElement('ol');ol.className='crt';
      for(const[k,f,v]of a.lines){
        const li=document.createElement('li');li.className='rv';
        const h=hex(v),sh=h.length>64?h.slice(0,40)+'…'+h.slice(-12):h;
        li.innerHTML=`<span><b>${k}</b> <span class="f">= ${f}</span></span>`;
        const c=document.createElement('code');c.textContent=sh;li.append(c);ol.append(li);
      }
      box.append(ol);
      const p=document.createElement('p');p.className='auxnote';p.textContent=a.note;box.append(p);
    }
    rv=[...box.querySelectorAll('.rv')];
  }
  const reveal=t=>{const k=Math.floor(t*rv.length);rv.forEach((x,i)=>x.classList.toggle('on',t>=1||i<k));};
  const paint=t=>{main.paint(t);if(auxGrid)auxGrid.paint(t);reveal(t);};

  function show(i,animate){
    idx=i;const s=built.steps[i],dec=s.phase==='dec';
    R('pstep').textContent=`${tr('步骤','Step')} ${s.n} / ${built.steps.length}`;
    const pa=R('pact');pa.textContent=Array.isArray(PL)?(dec?PL[1]:PL[0]):(PL[s.phase]||'');pa.className='pill'+(dec?' dec':'');
    R('ttl').textContent=s.title;R('desc').textContent=s.desc;
    R('note').textContent=s.note||'';
    R('formula').textContent=s.formula;
    fillRows(R('rows'),s.rows);
    main.set(s.prev||(i>0?built.steps[i-1].cells:BLANK),s.cells,s.hi,s.tg);
    renderAux(s);
    diagram.show(R('dg'),R('dgcap'),built,i);
    const present=new Set(s.cells.map(c=>c.r));
    R('legend').innerHTML=ORDER.filter(r=>present.has(r)).map(r=>`<span class="lgi"><i class="sw k-${r}"></i>${NAMES[r]}</span>`).join('');
    R('hint').hidden=!(s.hi||s.tg);
    if(animate&&!reduce.matches){
      anim={t0:performance.now(),dur:(s.aux?1600:1100)*SPEED[R('spd').value]};paint(0);kick();
    }else{anim=null;paint(1);if(playing)nextAt=performance.now()+900*SPEED[R('spd').value];}
    sync();
  }
  function sync(){
    const last=built?built.steps.length-1:0;
    R('prev').disabled=!built||idx===0;R('next').disabled=!built||idx===last;R('play').disabled=!built;
    R('play').innerHTML=playing?ICON.pause+tr('暂停','Pause'):(idx===last&&built?ICON.play+tr('重播','Replay'):ICON.play+tr('播放','Play'));
    R('pos').textContent=built?`${tr('步骤','Step')} ${idx+1} / ${last+1}`:'';
    cfg.root.querySelectorAll('.node').forEach((n,i)=>{
      const st=built&&built.steps[i];
      n.classList.toggle('cur',i===idx);n.classList.toggle('done',i<idx);
      n.classList.toggle('fail',!!(st&&st.fail&&i<=idx));
      if(i===idx)n.setAttribute('aria-current','step');else n.removeAttribute('aria-current');
    });
  }
  function loop(now){
    raf=0;
    if(anim){
      const t=Math.min(1,(now-anim.t0)/anim.dur);paint(t<1?1-Math.pow(1-t,2):1);
      if(t>=1){anim=null;if(playing)nextAt=now+700*SPEED[R('spd').value];}
    }else if(playing&&now>=nextAt){
      if(idx<built.steps.length-1)show(idx+1,true);else{playing=false;sync();}
    }
    if(anim||playing)raf=requestAnimationFrame(loop);
  }
  const kick=()=>{if(!raf)raf=requestAnimationFrame(loop);};
  const go=i=>{playing=false;show(Math.max(0,Math.min(built.steps.length-1,i)),true);};
  function toggle(){
    if(!built)return;
    if(playing){playing=false;sync();return;}
    playing=true;
    if(idx>=built.steps.length-1)show(0,true);else if(!anim)nextAt=performance.now()+200;
    sync();kick();
  }

  function rebuild(){
    const r=cfg.build(cfg.read());
    const cap=document.getElementById('cap');
    if(cap&&r.cap!=null){cap.textContent=r.cap;cap.classList.toggle('over',!!r.error);}
    const w=document.getElementById('warn');
    if(r.error){
      if(w){w.hidden=false;w.className='warn err';w.textContent=r.error;}
      R('stage').classList.add('stale');built=null;playing=false;sync();return;
    }
    if(w){w.hidden=!r.warn;w.className='warn';w.textContent=r.warn||'';}
    R('stage').classList.remove('stale');
    built=r;show(Math.min(idx,r.steps.length-1),false);
  }

  // rail
  (function(){
    const rail=R('rail');
    rail.style.minWidth=Math.max(480,cfg.lanes.reduce((a,l)=>a+(l[2]-l[1]),0)*52)+'px';
    for(const[title,from,to]of cfg.lanes){
      const d=document.createElement('div');d.className='lane';d.style.flex=String(to-from);
      d.innerHTML=`<h4>${title}</h4><div class="nodes"></div>`;
      const nodes=d.querySelector('.nodes');
      for(let i=from;i<to;i++){
        const b=document.createElement('button');b.type='button';b.className='node';
        b.innerHTML=`<span class="num">${i+1}</span><span class="lb">${cfg.labels[i]}</span>`;
        b.addEventListener('click',()=>{if(built)go(i);});nodes.append(b);
      }
      rail.append(d);
    }
  })();

  main=makeGrid(R('grid'));
  R('prev').addEventListener('click',()=>go(idx-1));
  R('next').addEventListener('click',()=>go(idx+1));
  R('play').addEventListener('click',toggle);
  for(const id of(cfg.watch&&cfg.watch.change)||[])document.getElementById(id).addEventListener('change',rebuild);
  let deb=0;
  for(const id of(cfg.watch&&cfg.watch.input)||[])document.getElementById(id).addEventListener('input',()=>{clearTimeout(deb);deb=setTimeout(rebuild,140);});
  document.addEventListener('keydown',e=>{
    if(!built||e.target.closest('input,select,textarea'))return;
    if(e.key==='ArrowRight')go(idx+1);
    else if(e.key==='ArrowLeft')go(idx-1);
    else if(e.key===' '&&!e.target.closest('button')){e.preventDefault();toggle();}
  });
  fillRows(R('keyrows'),[[tr('n (2048 位)','n (2048 bits)'),X(nBytes)],['e',T('65537')],['p',X(n2b(KEY.p,128))],['q',X(n2b(KEY.q,128))]]);
  rebuild();

  // 嵌入站点页面时:隐藏自带标题,并把内容高度告诉父页面,让 iframe 自适应高度
  if(window.self!==window.top){
    document.documentElement.classList.add('embedded');
    let last=0;
    const post=()=>{const h=Math.ceil(document.body.getBoundingClientRect().height);if(h!==last){last=h;parent.postMessage({type:'crypto-lab:height',h},location.origin);}};
    new ResizeObserver(post).observe(document.body);post();
  }
  return{rebuild};
}

window.CryptoLab={EN,tr,K,TE,hex,unhex,cat,eq,b1,xor,sha1,sha256,HASH,mgf1,AES,GCM,DES,b2n,n2b,modPow,KEY,nBytes,rsaPublic,rsaPrivateCRT,tamperLast,mulCipher,randPool,
  X,T,OK,BAD,blank,put,fillAll,rsaAux,crtAux,CRT_FORMULA,RSA_DESC,run};
})();
