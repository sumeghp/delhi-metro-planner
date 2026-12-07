/* Delhi Metro Planner */
(function(){
const D=window.DM_NET;
document.getElementById('mapslot').outerHTML=window.DM_SVG;
const NAMES={red:['1','Red Line'],yellow:['2','Yellow Line'],blue:['3','Blue Line'],green:['5','Green Line'],violet:['6','Violet Line'],pink:['7','Pink Line'],magenta:['8','Magenta Line'],grey:['9','Grey Line'],orange:['A','Airport Express'],aqua:['Aq','Aqua Line (Noida)'],rapid:['R','Rapid Metro Gurugram']};
const ALIAS={'Supreme Court':'pragati maidan','Lok Kalyan Marg':'race course','Dilli Haat - INA':'ina','Millennium City Centre Gurugram':'huda city centre','Madhuban Chowk':'pitampura','Seva Teerth':'udyog bhawan','Shaheed Sthal (New Bus Adda)':'new bus adda ghaziabad','Durgabai Deshmukh South Campus':'south campus dhaula kuan','IGI Airport (T2/T3)':'airport terminal 3','Terminal 1 IGI Airport':'airport domestic','Raja Nahar Singh (Ballabhgarh)':'ballabhgarh','Major Mohit Sharma Rajendra Nagar':'rajendra nagar','Sarai Kale Khan - Nizamuddin':'hazrat nizamuddin railway','New Delhi':'railway station','Kashmere Gate':'isbt','Anand Vihar':'isbt railway'};
const $=id=>document.getElementById(id);
const DW=20;
const km=d=>d==null?'':(d<1000?d+' m':(d/1000).toFixed(1)+' km');
const dur=s=>s<60?s+' s':Math.floor(s/60)+' min'+(s%60?' '+String(s%60).padStart(2,'0')+' s':'');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=document.querySelector('#map');
const COL=D.col;COL.walk='#8a8f96';
const names=Object.keys(D.st).sort((a,b)=>a.localeCompare(b));
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

/* stripe + lines list */
const order=['red','yellow','blue','green','violet','pink','magenta','grey','orange','aqua','rapid'];
$('stripe').innerHTML=order.map(k=>`<i style="background:${COL[k]}"></i>`).join('');
const byKey={};D.lines.forEach((l,i)=>{(byKey[l.k]=byKey[l.k]||[]).push(i)});
const stCount=k=>names.filter(n=>D.st[n].l.includes(k)).length;
const ends=k=>{const L=D.lines[byKey[k][0]].s;return L[0]===L[L.length-1]?'Ring line via '+L[Math.floor(L.length/2)]:L[0]+' ↔ '+L[L.length-1]};
$('lines').innerHTML=order.map(k=>`<button class="lrow" data-line="${k}" aria-pressed="false" style="--c:${COL[k]}"><i></i><span><b>${esc(NAMES[k][1])}</b><small>${esc(ends(k))}</small></span><em>${stCount(k)} stations</em></button>`).join('');

/* graph */
const adj={};names.forEach(n=>adj[n]=[]);
D.edges.forEach((e,ei)=>{let li=-1;if(e.k!=='walk'){li=D.lines.findIndex(l=>{if(l.k!==e.k)return false;for(let j=0;j<l.s.length-1;j++){if((l.s[j]===e.a&&l.s[j+1]===e.b)||(l.s[j]===e.b&&l.s[j+1]===e.a))return true}return false})}e.li=li;
  let g='w';
  if(li>=0){const L=D.lines[li].s,tt=D.lines[li].t;g='L'+li;
    if(tt==='Blue Line')g=Math.max(L.indexOf(e.a),L.indexOf(e.b))<=L.indexOf('Yamuna Bank')?'bW':'bN';
    else if(tt==='Blue Line branch')g='bV';
    else if(tt==='Green Line')g=(e.a==='Inderlok'||e.b==='Inderlok')?'gI':'gW';
    else if(tt==='Green Line branch')g='gK';}
  e.g=g;adj[e.a].push({to:e.b,ei});adj[e.b].push({to:e.a,ei})});
/* through-running services: Dwarka trains run to both Noida and Vaishali; Brigadier Hoshiyar Singh trains run to both Inderlok and Kirti Nagar */
const FREE=new Set(['bW|bV','bV|bW','bW|bN','bN|bW','gI|gW','gW|gI','gK|gW','gW|gK']);
const same=(a,b)=>a===b||FREE.has(a+'|'+b);

function route(a,b,pref){
  const CH=pref==='few'?40:5,dist=new Map(),prev=new Map(),key=(s,l)=>s+'|'+l;
  const pq=[[0,a,'start']];dist.set(key(a,'start'),0);
  let best=null;
  while(pq.length){
    let mi=0;for(let i=1;i<pq.length;i++)if(pq[i][0]<pq[mi][0])mi=i;
    const [d,s,l]=pq.splice(mi,1)[0];
    if(d>dist.get(key(s,l)))continue;
    if(s===b){best=key(s,l);break}
    for(const {to,ei} of adj[s]){
      const e=D.edges[ei],nl=e.g;
      let c=e.k==='walk'?5:(e.t+DW)/60;
      if(l!=='start'&&!same(l,nl))c+=CH;
      const nk=key(to,nl),nd=d+c;
      if(nd<(dist.get(nk)??1e9)){dist.set(nk,nd);prev.set(nk,[key(s,l),ei]);pq.push([nd,to,nl])}
    }
  }
  if(!best)return null;
  const path=[];let k=best;while(prev.has(k)){const [pk,ei]=prev.get(k);path.unshift({ei,to:k.split('|')[0],from:pk.split('|')[0]});k=pk}
  const legs=[];
  for(const p of path){const e=D.edges[p.ei];const last=legs[legs.length-1];
    if(last&&same(last.g,e.g)){last.stops.push(p.to);last.eis.push(p.ei);last.g=e.g;last.gs.add(e.g)}
    else legs.push({li:e.li,k:e.k,g:e.g,gs:new Set([e.g]),stops:[p.from,p.to],eis:[p.ei]})}
  return legs;
}
/* which way to travel on a leg */
function dir(leg){
  const e0=D.edges[leg.eis[0]],Ln=D.lines[e0.li],L=Ln.s,tt=Ln.t,a=leg.stops[0],b=leg.stops[1];
  if(L[0]===L[L.length-1]){const U=L.slice(0,-1),n=U.length,ia=U.indexOf(a),fwd=U.indexOf(b)===(ia+1)%n;
    return {ring:true,fwd,other:U[(ia+(fwd?-1:1)+n)%n]}}
  const fwd=L.indexOf(b)>L.indexOf(a);let dest=fwd?L[L.length-1]:L[0];
  if(tt.startsWith('Blue')){dest=fwd?(leg.gs.has('bN')?'Noida Electronic City':leg.gs.has('bV')?'Vaishali':'Noida Electronic City or Vaishali'):'Dwarka Sector 21'}
  else if(tt.startsWith('Green')){const west=(tt==='Green Line')===fwd;dest=west?'Brigadier Hoshiyar Singh':(leg.gs.has('gI')?'Inderlok':leg.gs.has('gK')?'Kirti Nagar':'Inderlok or Kirti Nagar')}
  return {ring:false,dest,other:fwd?L[0]:L[L.length-1]};
}
function towards(leg){const d=dir(leg);return d.ring?(d.fwd?'anticlockwise':'clockwise'):'towards '+d.dest}

/* view box pan / zoom */
svg.querySelectorAll('circle.st[stroke="#1d1d1f"]').forEach(c=>{c.classList.add('xc');c.dataset.r0=20;c.dataset.w0=7});
const LBL=[...svg.querySelectorAll('text[data-st]')].map(el=>{const n=el.dataset.st,st=D.st[n],x=+el.getAttribute('x'),y=+el.getAttribute('y');let ux=x-(st?st.x:x),uy=y-(st?st.y:y);const L=Math.hypot(ux,uy)||1;return {el,x,y,ux:ux/L,uy:uy/L,ix:el.classList.contains('ix'),n:st?st.l.length:0}});
const W=D.W,H=D.H;svg.removeAttribute('width');svg.removeAttribute('height');
let vb={x:0,y:0,w:W,h:H};
/* station names keep a readable on-screen size at every zoom; when zoomed far out only interchange names show */
function sizeLabels(){const r=svg.getBoundingClientRect();if(!r.width)return;const k=Math.max(vb.w/r.width,vb.h/r.height);
  const sn=Math.max(28,13*k),ix=Math.max(30,14.5*k);svg.style.setProperty('--fsn',sn.toFixed(1)+'px');svg.style.setProperty('--fix',ix.toFixed(1)+'px');
  svg.classList.toggle('far',sn>46);svg.classList.toggle('vfar',ix>150);
  /* interchange rings and route markers grow when zoomed out so they stay visible */
  const f=Math.max(1,k/4.5);svg.querySelectorAll('[data-r0]').forEach(c=>{c.setAttribute('r',(c.dataset.r0*f).toFixed(1));c.setAttribute('stroke-width',(c.dataset.w0*f).toFixed(1))});
  /* push interchange names out past their grown rings */
  const push=20*(f-1)+(ix-30)*.15;
  LBL.forEach(t=>{if(!t.ix)return;t.el.setAttribute('x',(t.x+t.ux*push).toFixed(1));t.el.setAttribute('y',(t.y+t.uy*push).toFixed(1))});
  clearTimeout(cullT);cullT=setTimeout(cull,90)}
let cullT=0;
/* hide names that would overlap a more important one */
function cull(){LBL.forEach(t=>t.el.classList.remove('cull'));const keep=[];
  const pr=t=>(t.el.classList.contains('key')?1000:0)+(t.el.classList.contains('on')?100:0)+(t.ix?10:0)+t.n;
  const hit=(A,B)=>A.some(a=>B.some(b=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t));
  [...LBL].sort((a,b)=>pr(b)-pr(a)).forEach(t=>{if(getComputedStyle(t.el).display==='none')return;const r=t.el.getBoundingClientRect();if(!r.width)return;
    let boxes;const m=/rotate\(\s*(-?[\d.]+)/.exec(t.el.getAttribute('transform')||'');
    if(!m||Math.abs(+m[1])<8)boxes=[{l:r.left-2,t:r.top-1,r:r.right+2,b:r.bottom+1}];
    else{/* a turned name: cover its slanted line with small boxes */const ang=+m[1],down=(ang>0)!==(Math.abs(ang)>90),fs=parseFloat(getComputedStyle(t.el).fontSize)||12,
      h=Math.min(r.width,r.height,fs*t.el.getScreenCTM().a*.9),N=Math.max(2,Math.ceil(Math.hypot(r.width,r.height)/h));boxes=[];
      for(let i=0;i<=N;i++){const f=i/N,x=r.left+r.width*f,y=down?r.top+r.height*f:r.bottom-r.height*f;boxes.push({l:x-h/2,t:y-h/2,r:x+h/2,b:y+h/2})}}
    if(hit(boxes,keep))t.el.classList.add('cull');else keep.push(...boxes)})}
const setVB=()=>{svg.setAttribute('viewBox',`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);sizeLabels()};
function fitBox(x0,y0,x1,y1,pad){const r=svg.getBoundingClientRect(),ar=r.width/r.height||1;let w=x1-x0+pad*2,h=y1-y0+pad*2;if(w/h>ar)h=w/ar;else w=h*ar;vb={x:(x0+x1)/2-w/2,y:(y0+y1)/2-h/2,w,h};setVB()}
const fitAll=()=>fitBox(150,300,W-250,H-200,40);
const toSvg=(cx,cy)=>{const r=svg.getBoundingClientRect(),s=Math.max(vb.w/r.width,vb.h/r.height);const ox=(r.width*s-vb.w)/2,oy=(r.height*s-vb.h)/2;return {x:vb.x-ox+(cx-r.left)*s,y:vb.y-oy+(cy-r.top)*s,s}};
function zoomAt(cx,cy,f){const p=toSvg(cx,cy);const nw=Math.min(W*1.4,Math.max(500,vb.w*f));f=nw/vb.w;vb={x:p.x-(p.x-vb.x)*f,y:p.y-(p.y-vb.y)*f,w:vb.w*f,h:vb.h*f};setVB()}
const wrap=$('wrap');
wrap.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,Math.exp(e.deltaY*0.0015))},{passive:false});
const ptrs=new Map();let moved=0,pinch=null;
wrap.addEventListener('pointerdown',e=>{if(e.target.closest('.ctl,.card'))return;wrap.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;$('hint').style.display='none';if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)}}});
wrap.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId))return;const p=ptrs.get(e.pointerId);const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(ptrs.size===1){const s=toSvg(0,0).s;vb.x-=dx*s;vb.y-=dy*s;setVB();moved+=Math.abs(dx)+Math.abs(dy);wrap.classList.add('drag')}
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===2&&pinch){const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);zoomAt((a.x+b.x)/2,(a.y+b.y)/2,pinch.d/d);pinch.d=d;moved+=99}});
const up=e=>{if(!ptrs.has(e.pointerId))return;ptrs.delete(e.pointerId);wrap.classList.remove('drag');if(ptrs.size<2)pinch=null;
  if(moved<8&&ptrs.size===0){const el=document.elementFromPoint(e.clientX,e.clientY);const st=el&&el.closest&&el.closest('[data-st]');if(st)pick(st.dataset.st);else hideCard()}};
wrap.addEventListener('pointerup',up);wrap.addEventListener('pointercancel',up);
$('zin').onclick=()=>{const r=svg.getBoundingClientRect();zoomAt(r.left+r.width/2,r.top+r.height/2,.67)};
$('zout').onclick=()=>{const r=svg.getBoundingClientRect();zoomAt(r.left+r.width/2,r.top+r.height/2,1.5)};
$('zfit').onclick=()=>{if(current)showRoute(current);else fitAll()};

/* highlight */
const ov=document.createElementNS('http://www.w3.org/2000/svg','g');svg.appendChild(ov);
function clearHi(){svg.classList.remove('dim');svg.querySelectorAll('.on,.key').forEach(n=>n.classList.remove('on','key'));ov.innerHTML='';document.querySelectorAll('.lrow').forEach(b=>b.setAttribute('aria-pressed','false'))}
function mark(stations){svg.classList.add('dim');svg.querySelectorAll('[data-st]').forEach(n=>{if(stations.has(n.dataset.st))n.classList.add('on')})}
function drawEdges(eis){let u='',h='';for(const ei of eis){const e=D.edges[ei];const d='M'+e.p.map(p=>p.join(' ')).join(' L');
  if(e.k==='walk')h+=`<path d="${d}" fill="none" stroke="#15171a" stroke-width="8" stroke-dasharray="10 10" stroke-linecap="round"/>`;
  else{u+=`<path d="${d}" fill="none" stroke="#fff" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>`;h+=`<path d="${d}" fill="none" stroke="${COL[e.k]}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`}}
  ov.insertAdjacentHTML('beforeend',u+h)}
function dotsAt(list,big){ov.insertAdjacentHTML('beforeend',list.map((n,i)=>{const s=D.st[n];const r=big.has(n)?16:9,w=big.has(n)?6:4;return `<circle class="on" data-st="${esc(n)}" cx="${s.x}" cy="${s.y}" r="${r}" data-r0="${r}" data-w0="${w}" fill="#fff" stroke="#15171a" stroke-width="${w}"/>`}).join(''))}
function junctions(legs){let h='';legs.forEach((l,i)=>{if(!i)return;const p=legs[i-1];const n=l.stops[0],s=D.st[n];const a=COL[p.k],b=COL[l.k];
  h+=`<circle class="on halo" data-st="${esc(n)}" cx="${s.x}" cy="${s.y}" r="42" data-r0="42" data-w0="12" fill="#fff" stroke="${b}" stroke-width="12"/><circle class="on halo" data-st="${esc(n)}" cx="${s.x}" cy="${s.y}" r="27" data-r0="27" data-w0="10" fill="#fff" stroke="${a}" stroke-width="10"/><circle class="on" data-st="${esc(n)}" cx="${s.x}" cy="${s.y}" r="10" data-r0="10" data-w0="1" fill="#15171a" stroke="none" stroke-width="1"/>`});
  ov.insertAdjacentHTML('beforeend',h)}
document.querySelectorAll('.lrow').forEach(b=>b.onclick=()=>{const k=b.dataset.line,was=b.getAttribute('aria-pressed')==='true';clearHi();current=null;$('res').innerHTML='';if(was){return}
  b.setAttribute('aria-pressed','true');const eis=D.edges.map((e,i)=>e.k===k?i:-1).filter(i=>i>=0);drawEdges(eis);
  const st=new Set(names.filter(n=>D.st[n].l.includes(k)));mark(st);let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;st.forEach(n=>{const s=D.st[n];x0=Math.min(x0,s.x);y0=Math.min(y0,s.y);x1=Math.max(x1,s.x);y1=Math.max(y1,s.y)});fitBox(x0,y0,x1,y1,260);
  if(innerWidth<=820)wrap.scrollIntoView({behavior:'smooth'})});

/* station card */
let cardSt=null;
function showCard(n){cardSt=n;$('cname').textContent=n;$('cchips').innerHTML=D.st[n].l.map(k=>`<span style="--c:${COL[k]}"><i></i>${esc(NAMES[k][1])}</span>`).join('');
  $('cnb').innerHTML=adj[n].map(({to,ei})=>{const e=D.edges[ei];return `<li><i style="background:${COL[e.k]}"></i><span>${esc(to)}</span><em>${e.k==='walk'?'walkway':(e.est?'≈ ':'')+km(e.d)+' · '+(e.est?'≈ ':'')+dur(e.t)}</em></li>`}).join('');$('card').style.display='block'}
function hideCard(){$('card').style.display='none'}
$('cclose').onclick=hideCard;
$('cfrom').onclick=()=>{setField('from',cardSt);hideCard()};
$('cto').onclick=()=>{setField('to',cardSt);hideCard()};

/* tap to select: first tap = start, second tap = destination, next tap starts a new trip */
let noFit=false;
function pick(n){
  if(sel.from&&!sel.to&&n!==sel.from){setField('to',n);hideCard();return}
  if(!sel.from&&sel.to&&n!==sel.to){setField('from',n);hideCard();return}
  sel.to=null;$('to').value='';try{localStorage.setItem('dm-to','')}catch(e){}
  noFit=true;setField('from',n);noFit=false;showCard(n)}
/* inputs + suggestions */
const sel={from:null,to:null};let pref='fast',current=null;
function setField(f,n){sel[f]=n;$(f).value=n||'';try{localStorage.setItem('dm-'+f,n||'')}catch(e){}plan()}
function suggest(f){const q=norm($(f).value),box=$('sug-'+f);if(!q){box.style.display='none';return}
  const hits=names.map(n=>{const a=norm(n),al=ALIAS[n]?norm(ALIAS[n]):'';const i=a.indexOf(q);const j=al.indexOf(q);return {n,r:i===0?0:i>0?(a.includes(' '+q)?1:2):j>=0?3:9}}).filter(h=>h.r<9).sort((x,y)=>x.r-y.r||x.n.localeCompare(y.n)).slice(0,8);
  box.innerHTML=hits.length?hits.map((h,i)=>`<button type="button" data-n="${esc(h.n)}" class="${i?'':'on'}"><span>${esc(h.n)}${h.r===3?`<br><small>also known as ${esc(ALIAS[h.n])}</small>`:''}</span><span class="dots">${D.st[h.n].l.map(k=>`<i style="background:${COL[k]}"></i>`).join('')}</span></button>`).join(''):'<button type="button" disabled>No station found</button>';
  box.style.display='block';box.querySelectorAll('[data-n]').forEach(b=>b.onmousedown=b.ontouchstart=ev=>{ev.preventDefault();box.style.display='none';setField(f,b.dataset.n);$(f).blur()})}
['from','to'].forEach(f=>{const inp=$(f);inp.addEventListener('input',()=>{sel[f]=null;suggest(f)});inp.addEventListener('focus',()=>suggest(f));inp.addEventListener('blur',()=>setTimeout(()=>{$('sug-'+f).style.display='none';if(!sel[f])inp.value=''},150));
  inp.addEventListener('keydown',e=>{const box=$('sug-'+f),bs=[...box.querySelectorAll('[data-n]')];let i=bs.findIndex(b=>b.classList.contains('on'));
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!bs.length)return;bs[i]?.classList.remove('on');i=(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length;bs[i].classList.add('on');bs[i].scrollIntoView({block:'nearest'})}
    if(e.key==='Enter'){e.preventDefault();if(bs[i]){box.style.display='none';setField(f,bs[i].dataset.n);if(f==='from'&&!sel.to)$('to').focus();else inp.blur()}}})});
document.querySelectorAll('[data-clear]').forEach(b=>b.onclick=()=>setField(b.dataset.clear,null));
$('swap').onclick=()=>{const a=sel.from,b=sel.to;sel.from=b;sel.to=a;$('from').value=b||'';$('to').value=a||'';plan()};
document.querySelectorAll('[data-pref]').forEach(b=>b.onclick=()=>{pref=b.dataset.pref;document.querySelectorAll('[data-pref]').forEach(x=>x.setAttribute('aria-pressed',x===b));plan()});
$('plan').addEventListener('submit',e=>e.preventDefault());

function plan(){clearHi();current=null;const res=$('res');
  if(!sel.from||!sel.to){res.innerHTML=`<p class="empty">${sel.from||sel.to?(sel.from?'Now tap your destination on the map, or type it.':'Now tap your starting station on the map, or type it.'):'Tap a station on the map to start, then tap another for your destination. Or type a station name.'}</p>`;
    const one=sel.from||sel.to;if(one){mark(new Set([one]));dotsAt([one],new Set([one]));const s=D.st[one];if(!noFit)fitBox(s.x,s.y,s.x,s.y,700)}return}
  if(sel.from===sel.to){res.innerHTML='<p class="empty">Start and destination are the same station.</p>';return}
  const legs=route(sel.from,sel.to,pref);if(!legs){res.innerHTML='<p class="empty">No route found.</p>';return}
  current=legs;showRoute(legs);
  const stops=legs.filter(l=>l.k!=='walk').reduce((a,l)=>a+l.stops.length-1,0);const changes=legs.length-1;
  legs.forEach(l=>{const es=l.eis.map(i=>D.edges[i]);l.d=es.reduce((a,e)=>a+(e.d||0),0);l.t=es.reduce((a,e)=>a+e.t,0)+(l.k==='walk'?0:DW*(es.length-1));l.est=es.some(e=>e.est)});
  const anyEst=legs.some(l=>l.est);
  const ride=legs.reduce((a,l)=>a+l.t,0),nr=legs.filter(l=>l.k!=='walk').length,secs=ride+Math.max(0,nr-1)*300;
  const totD=legs.reduce((a,l)=>a+l.d,0),mins=Math.round(secs/60);
  let h=`<div class="sum"><span class="big">${anyEst?'≈ ':''}${mins} min</span><span>${km(totD)} · ${stops} stops · ${changes===0?'no changes':changes+(changes===1?' change':' changes')}</span></div>${changes?`<p class="note" style="margin:-4px 0 12px">Includes about 5 min for each change of line.</p>`:''}<ol class="legs">`;
  legs.forEach((l,i)=>{const a=l.stops[0],b=l.stops[l.stops.length-1];
    if(l.k==='walk'){h+=`<li class="leg walk"><span class="dot"></span><h3>${esc(a)}</h3><p>Walk to ${esc(b)} (connected by walkway)</p></li>`;return}
    const n=l.stops.length-1;
    const rows=l.eis.map((ei,j)=>{const e=D.edges[ei];return `<tr><td>${esc(l.stops[j+1])}</td><td>${e.est?'≈ ':''}${km(e.d)}</td><td>${e.est?'≈ ':''}${dur(e.t)}</td></tr>`}).join('');
    h+=`<li class="leg${i?' chg':''}" style="--c:${COL[l.k]};--p:${i?COL[legs[i-1].k]:COL[l.k]}"><span class="dot"></span><h3>${i===0?'Board at ':'Change at '}${esc(a)}${i?'<span class="tag">Change platform</span>':''}</h3><span class="ln"><i>${esc(NAMES[l.k][0])}</i>${esc(NAMES[l.k][1])}</span>${dirBox(l)}<p>Ride ${n} stop${n>1?'s':''} to ${esc(b)} · ${l.est?'≈ ':''}${km(l.d)} · ${l.est?'≈ ':''}${Math.max(1,Math.round(l.t/60))} min</p><details${n<=3?' open':''}><summary>Time and distance between stations</summary><table class="hop"><thead><tr><th>Next station</th><th>Distance</th><th>Time</th></tr></thead><tbody>${rows}</tbody></table></details></li>`});
  h+=`</ol><div class="end"><span class="dot"></span><h3>Arrive at ${esc(sel.to)}</h3></div>`;res.innerHTML=h}
function dirBox(l){const d=dir(l),n1=l.stops[1],n2=l.stops[2];
  const next=`Next stop ${esc(n1)}${n2?`, then ${esc(n2)}`:''}`;
  if(d.ring)return `<div class="dir"><span class="arr">${d.fwd?'↺':'↻'}</span><div><b>${d.fwd?'Anticlockwise':'Clockwise'} round the ring</b><small>${next}. Not the train to ${esc(d.other)}: the Pink Line runs both ways round the loop, so check the next stop shown on the train.</small></div></div>`;
  const any=d.dest.includes(' or ');
  return `<div class="dir"><span class="arr">→</span><div><b>${any?'Any train towards ':'Train towards '}${esc(d.dest)}</b><small>${next}.${d.other!==l.stops[0]?` Not the platform for ${esc(d.other)}.`:''}</small></div></div>`}
function arrows(legs){let h='';for(const l of legs){if(l.k==='walk')continue;l.eis.forEach((ei,j)=>{const e=D.edges[ei];let p=e.p;if(e.a!==l.stops[j])p=[...p].reverse();
    let tot=0;const seg=[];for(let i=1;i<p.length;i++){const s=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);seg.push(s);tot+=s}
    if(tot<60)return;let half=tot/2,i=0;while(i<seg.length-1&&half>seg[i]){half-=seg[i];i++}
    const f=seg[i]?half/seg[i]:0,x=p[i][0]+(p[i+1][0]-p[i][0])*f,y=p[i][1]+(p[i+1][1]-p[i][1])*f,ang=Math.atan2(p[i+1][1]-p[i][1],p[i+1][0]-p[i][0])*180/Math.PI;
    h+=`<path d="M-10 -12 L5 0 L-10 12" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`})}
  ov.insertAdjacentHTML('beforeend',h)}
function showRoute(legs){clearHi();const eis=legs.flatMap(l=>l.eis);drawEdges(eis);arrows(legs);const all=new Set(legs.flatMap(l=>l.stops));mark(all);
  const big=new Set([sel.from,sel.to,...legs.slice(1).map(l=>l.stops[0])]);dotsAt([...all],big);junctions(legs);svg.querySelectorAll('text[data-st]').forEach(t=>{if(big.has(t.dataset.st))t.classList.add('key')});
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;all.forEach(n=>{const s=D.st[n];x0=Math.min(x0,s.x);y0=Math.min(y0,s.y);x1=Math.max(x1,s.x);y1=Math.max(y1,s.y)});fitBox(x0,y0,x1,y1,innerWidth<=820?420:300);sizeLabels()}

/* light / dark toggle (same 'theme' key as sumegh.in) */
const root=document.documentElement,mq=matchMedia('(prefers-color-scheme: dark)');
const isDark=()=>root.dataset.theme?root.dataset.theme==='dark':mq.matches;
function paintTheme(){const d=isDark(),b=$('theme');b.setAttribute('aria-pressed',d);b.setAttribute('aria-label',d?'Switch to light mode':'Switch to dark mode');b.title=b.getAttribute('aria-label');
  document.querySelector('meta[name=theme-color]').content=d?'#121416':'#ffffff'}
$('theme').onclick=()=>{const t=isDark()?'light':'dark';root.dataset.theme=t;try{localStorage.setItem('theme',t)}catch(e){}paintTheme()};
mq.addEventListener('change',paintTheme);paintTheme();
/* OpenDyslexic font switch */
const dysBtn=$('dys');const paintDys=()=>dysBtn.setAttribute('aria-checked',root.dataset.dys==='on');
dysBtn.onclick=()=>{const on=root.dataset.dys!=='on';if(on)root.dataset.dys='on';else delete root.dataset.dys;try{localStorage.setItem('dys',on?'on':'off')}catch(e){}paintDys();
  (document.fonts?document.fonts.ready:Promise.resolve()).then(()=>{clearTimeout(cullT);cullT=setTimeout(cull,60)})};paintDys();
/* start */
fitAll();
try{const f=localStorage.getItem('dm-from'),t=localStorage.getItem('dm-to');if(f&&D.st[f]){sel.from=f;$('from').value=f}if(t&&D.st[t]){sel.to=t;$('to').value=t}}catch(e){}
if(!sel.from&&!sel.to){sel.from='Rajiv Chowk';sel.to='IGI Airport (T2/T3)';$('from').value=sel.from;$('to').value=sel.to}
plan();
new ResizeObserver(()=>{if(current)showRoute(current);else if(!sel.from&&!sel.to)fitAll()}).observe(wrap);
})();
