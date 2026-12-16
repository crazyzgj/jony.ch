/* 密码学基础实验台的通用引擎(RSA 基础 / 椭圆曲线基础)。
   与 lab-common.js 不同:这里不用 256 字节数据块,而是"左侧图形 + 右侧小数字"。
   用法:BasicsLab.run({ read(): params(出错时 throw Error(提示)), build(params): steps[] })
   step = { lane, lb, title, desc, formula, note, svg, cap, rows:[[名称, 值 html]] } */
(function(){
'use strict';
const EN=/^en/i.test(document.documentElement.lang||'');
const tr=(zh,en)=>EN?en:zh;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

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
    <h3>${tr('图示 · 当前步骤','Picture · current step')}</h3>
    <div class="bl-fig" data-r="fig"></div>
    <p class="dgcap" data-r="cap"></p>
  </section></div>
  <div class="left"><section class="panel">
    <h3>${tr('本步的数字','Numbers in this step')}</h3>
    <dl class="rows" data-r="rows"></dl>
  </section></div>
  <div class="right">
    <div>
      <div class="pills"><span class="pill dec" data-r="lane"></span><span class="pill" data-r="num"></span></div>
      <h2 data-r="title"></h2>
      <p class="desc" data-r="desc"></p>
      <p class="note" data-r="note"></p>
    </div>
    <div class="vals"><h3>${tr('公式与计算','Formula and working')}</h3><pre class="formula" data-r="formula"></pre></div>
  </div>
</main>`;

const ICON={
  play:'<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4 2.5v11L13 8z"/></svg>',
  pause:'<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M4 2.5h3v11H4zM9 2.5h3v11H9z"/></svg>'
};
const SPD={slow:4200,mid:2600,fast:1300};

function run(cfg){
  const host=document.getElementById('lab');
  host.innerHTML=SKELETON;
  const R=k=>host.querySelector(`[data-r="${k}"]`);
  const warn=document.getElementById('warn');
  let steps=[],idx=0,timer=0,sig='';

  function setPlay(on){R('play').innerHTML=on?ICON.pause+tr('暂停','Pause'):ICON.play+tr('播放','Play');}
  function stop(){clearInterval(timer);timer=0;setPlay(false);}
  function toggle(){
    if(timer){stop();return;}
    if(idx>=steps.length-1)go(0);
    setPlay(true);
    timer=setInterval(()=>{if(idx>=steps.length-1)stop();else go(idx+1);},SPD[R('spd').value]);
  }

  function buildRail(){
    const s=steps.map(x=>x.lane+'|'+x.lb).join(',');
    if(s===sig)return; sig=s;
    const rail=R('rail');rail.innerHTML='';
    rail.style.minWidth=Math.max(480,steps.length*58)+'px';
    let i=0;
    while(i<steps.length){
      let j=i;while(j<steps.length&&steps[j].lane===steps[i].lane)j++;
      const d=document.createElement('div');d.className='lane';d.style.flex=String(j-i);
      d.innerHTML=`<h4>${esc(steps[i].lane)}</h4><div class="nodes"></div>`;
      const nodes=d.querySelector('.nodes');
      for(let k=i;k<j;k++){
        const b=document.createElement('button');b.type='button';b.className='node';
        b.innerHTML=`<span class="num">${k+1}</span><span class="lb">${esc(steps[k].lb)}</span>`;
        b.addEventListener('click',()=>go(k));nodes.append(b);
      }
      rail.append(d);i=j;
    }
  }

  function go(i){
    if(!steps.length)return;
    idx=Math.max(0,Math.min(steps.length-1,i));
    const s=steps[idx];
    R('fig').innerHTML=s.svg||'';
    R('cap').innerHTML=s.cap||'';
    R('rows').innerHTML=(s.rows||[]).map(([k,v])=>`<div class="row"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    R('lane').textContent=s.lane;
    R('num').textContent=tr(`第 ${idx+1} / ${steps.length} 步`,`Step ${idx+1} / ${steps.length}`);
    R('title').textContent=s.title;
    R('desc').innerHTML=s.desc||'';
    R('note').innerHTML=s.note||'';R('note').hidden=!s.note;
    R('formula').textContent=s.formula||'';
    R('pos').textContent=`${idx+1} / ${steps.length}`;
    R('prev').disabled=idx===0;R('next').disabled=idx===steps.length-1;
    host.querySelectorAll('.node').forEach((b,k)=>{b.classList.toggle('cur',k===idx);b.classList.toggle('done',k<idx);});
  }

  function rebuild(){
    let p;
    try{p=cfg.read();}
    catch(e){warn.textContent=e.message;warn.hidden=false;warn.classList.add('err');R('stage').classList.add('stale');stop();return;}
    warn.hidden=true;warn.classList.remove('err');R('stage').classList.remove('stale');
    steps=cfg.build(p);
    buildRail();go(idx);
  }

  setPlay(false);
  R('prev').addEventListener('click',()=>{stop();go(idx-1);});
  R('next').addEventListener('click',()=>{stop();go(idx+1);});
  R('play').addEventListener('click',toggle);
  let deb=0;
  document.querySelectorAll('.params input,.params select').forEach(el=>{
    el.addEventListener(el.tagName==='SELECT'?'change':'input',()=>{
      if(cfg.onInput)cfg.onInput(el);
      clearTimeout(deb);deb=setTimeout(rebuild,160);
    });
  });
  document.addEventListener('keydown',e=>{
    if(e.target.closest('input,select,textarea'))return;
    if(e.key==='ArrowRight'){stop();go(idx+1);}
    else if(e.key==='ArrowLeft'){stop();go(idx-1);}
    else if(e.key===' '&&!e.target.closest('button')){e.preventDefault();toggle();}
  });
  rebuild();

  if(window.self!==window.top){
    document.documentElement.classList.add('embedded');
    let last=0;
    const post=()=>{const h=Math.ceil(document.body.getBoundingClientRect().height);if(h!==last){last=h;parent.postMessage({type:'crypto-lab:height',h},location.origin);}};
    new ResizeObserver(post).observe(document.body);post();
  }
  return{rebuild,go};
}

/* ---------- 小整数数论工具 ---------- */
const mod=(a,n)=>((a%n)+n)%n;
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a;};
/* 扩展欧几里得,返回 {g,x,y,rows}:a·x + b·y = g;rows 是辗转相除的每一行 */
function egcd(a,b){
  const rows=[];let r0=a,r1=b,s0=1,s1=0,t0=0,t1=1;
  while(r1){const q=Math.floor(r0/r1);rows.push({a:r0,b:r1,q,r:r0-q*r1});
    [r0,r1]=[r1,r0-q*r1];[s0,s1]=[s1,s0-q*s1];[t0,t1]=[t1,t0-q*t1];}
  return{g:r0,x:s0,y:t0,rows};
}
const inv=(a,n)=>{const r=egcd(mod(a,n),n);return r.g===1?mod(r.x,n):null;};
/* 平方-乘,返回 {v, rows}:从高位到低位 */
function powSteps(b,e,n){
  const bits=e.toString(2);let v=1;const rows=[];
  for(const bit of bits){const sq=v*v%n;let nv=sq;if(bit==='1')nv=sq*b%n;rows.push({bit,prev:v,sq,v:nv});v=nv;}
  return{v,rows,bits};
}
const powmod=(b,e,n)=>{let r=1;b=mod(b,n);while(e>0){if(e&1)r=r*b%n;b=b*b%n;e=Math.floor(e/2);}return r;};
const isPrime=n=>{if(n<2)return false;for(let i=2;i*i<=n;i++)if(n%i===0)return false;return true;};
const SUP='⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup=n=>String(n).replace(/\d/g,d=>SUP[d]).replace('-','⁻');

window.BasicsLab={EN,tr,esc,run,mod,gcd,egcd,inv,powSteps,powmod,isPrime,sup};
})();
