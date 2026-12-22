(async()=>{
const RAW={};
await Promise.all(["members","people","tracks","highlights","papers","weekly","weeks","updates"].map(async n=>{
  const r=await fetch(`data/${n}.csv?v=${Date.now()}`);
  if(!r.ok){if(["weekly","weeks","updates"].includes(n)){RAW[n]="";return}throw new Error(`Could not load data/${n}.csv`)}
  RAW[n]=(await r.text()).replace(/^\uFEFF/,"");
}));
/* INet Lab Pulse. Reads the CSV files in data/ and draws every view.
   To update the dashboard, edit the CSV files and push them to GitHub. */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pct=(a,b)=>b?Math.round(100*a/b):0;
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
const dt=m=>new Date(m+"-01T00:00:00");
const MS=m=>dt(m).toLocaleString("en-US",{month:"short"});
const ML=m=>dt(m).toLocaleString("en-US",{month:"long",year:"numeric"});
const MY=m=>dt(m).toLocaleString("en-US",{month:"short",year:"numeric"});
const CSSV=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const COL={ok:CSSV("--ok"),warn:CSSV("--warn"),bad:CSSV("--bad"),info:CSSV("--info"),accent:CSSV("--accent"),text:CSSV("--text"),deep:CSSV("--deep")};
const PALETTE=["#4cc9f0","#ff7eb6","#a78bfa","#ffa94d","#2dd4bf","#f6e05e","#94a3ff","#c4f082","#ff9e80","#e0aaff","#7ee0c0"];
const SHORT={"Agentic AI on Edge Devices":"Agentic AI · Edge","Quantization / Distribution Shift":"Quantization","Foundations (TinyML / SLM)":"Foundations","Predictive Maintenance":"Predictive Maint.","Vision-LSTM Captioning":"Vision-LSTM","VLM and Decision Models":"VLM · Decision"};
const short=t=>SHORT[t]||t;
const STAGES=[{n:"Published / accepted",c:"#6fe3ff"},{n:"Written, awaiting submission",c:"#62b0f7"},{n:"In implementation",c:"#8d8ff0"},{n:"Proposal / literature / planned",c:"#8088a6"}];
const REPORT_CLS={"Uploaded":"ok","Excused":"warn","Not uploaded":"bad"};
const MEET_CLS={"Attended":"ok","Attended (by proxy)":"ok","Slot booked":"info","Did not attend":"bad","Not tracked":"gr"};
const PAPER_CLS={"Yes":"ok","Planned":"info","Not yet":"warn","No":"gr"};

function parseCSV(text){
  const rows=[];let row=[],f="",q=false;
  for(let i=0;i<text.length;i++){const ch=text[i];
    if(q){if(ch==='"'&&text[i+1]==='"'){f+='"';i++}else if(ch==='"')q=false;else f+=ch}
    else if(ch==='"')q=true;
    else if(ch===","){row.push(f);f=""}
    else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&text[i+1]==="\n")i++;row.push(f);f="";if(row.some(x=>x!==""))rows.push(row);row=[]}
    else f+=ch}
  if(f!==""||row.length){row.push(f);if(row.some(x=>x!==""))rows.push(row)}
  const head=rows.shift().map(h=>h.trim());
  return rows.map(r=>Object.fromEntries(head.map((h,i)=>[h,(r[i]??"").trim()])));
}
const load=id=>RAW[id].trim()?parseCSV(RAW[id].trim()):[];

/* ---------- model ---------- */
const D={};
(function model(){
  D.members=load("members");D.tracks=load("tracks");D.highlights=load("highlights");D.papers=load("papers");
  D.people=load("people").filter(p=>p.report in REPORT_CLS);
  D.weekly=load("weekly").filter(w=>w.month&&w.person);
  D.weeks=load("weeks");D.updates=load("updates").filter(u=>u.month&&u.track);
  D.weekRange=(m,i)=>{const w=D.weeks.find(x=>x.month===m&&+x.week===i+1);if(!w)return"";const[a,am]=w.from.split(" "),bm=w.to.split(" ")[1];return(am===bm?a:w.from)+"–"+w.to};
  D.weekCols=D.weekly.length?Object.keys(D.weekly[0]).filter(k=>/^w\d+$/i.test(k)):[];
  D.weekly.forEach(w=>{w.cells=D.weekCols.map(k=>w[k] in REPORT_CLS?w[k]:"");w.up=w.cells.filter(c=>c==="Uploaded").length});
  D.monthsM=[...new Set(D.people.map(p=>p.month))].sort();              /* months with a monthly report */
  D.months=[...new Set([...D.monthsM,...D.weekly.map(w=>w.month)])].sort(); /* every month shown in the rail */
  D.trackList=[...new Set([...D.members.map(m=>m.track),...D.tracks.map(t=>t.track),...D.people.map(p=>p.track)])];
  D.color=Object.fromEntries(D.trackList.map((t,i)=>[t,PALETTE[i%PALETTE.length]]));
  D.people.forEach(p=>{p.tracked=p.meeting!=="Not tracked"&&p.meeting!=="";p.attended=p.meeting.startsWith("Attended")});
  D.stats={};
  D.months.forEach(m=>{
    const c=D.people.filter(p=>p.month===m),ct=c.filter(p=>p.tracked);
    const up=c.filter(p=>p.report==="Uploaded").length,att=ct.filter(p=>p.attended).length;
    const joined=D.members.filter(x=>x.start_month===m&&c.some(p=>p.person===x.person)).map(x=>x.person);
    D.stats[m]={m,n:c.length,up,ex:c.filter(p=>p.report==="Excused").length,miss:c.filter(p=>p.report==="Not uploaded").length,upPct:pct(up,c.length),
      attN:ct.length,att,attPct:pct(att,ct.length),booked:ct.filter(p=>p.meeting==="Slot booked").length,absent:ct.filter(p=>p.meeting==="Did not attend").length,
      joined,new:joined.length,cont:c.length-joined.length,tracks:new Set(D.tracks.filter(t=>t.month===m).map(t=>t.track)).size,rows:c};
    const wk=D.weekly.filter(w=>w.month===m),wkN=D.weekCols.filter((k,i)=>i<4||wk.some(w=>w.cells[i])).length;
    Object.assign(D.stats[m],{wk,wkN,wkTotal:wk.length*wkN,wkUp:wk.reduce((a,w)=>a+w.up,0),wkPct:pct(wk.reduce((a,w)=>a+w.up,0),wk.length*wkN)});
  });
  D.person={};
  D.people.forEach(p=>(D.person[p.person]??={list:[]}).list.push(p));
  D.members.forEach(x=>{if(!D.person[x.person]&&D.weekly.some(w=>w.person===x.person))D.person[x.person]={list:[]}}); /* joined, no monthly report due yet */
  Object.entries(D.person).forEach(([name,s])=>{
    const mem=D.members.find(x=>x.person===name)||{};
    s.name=name;s.role=mem.role||"";s.track=mem.track||s.list.at(-1)?.track||"";s.since=mem.start_month||s.list[0]?.month||"";
    s.status=["Left","On hold"].includes(mem.status)?mem.status:"";s.leftMonth=mem.left_month||"";s.memNote=mem.note||"";
    s.due=s.list.length;s.up=s.list.filter(p=>p.report==="Uploaded").length;s.rate=pct(s.up,s.due);
    s.meet=[...s.list].reverse().find(p=>p.tracked)||null;
  });
  D.gone=Object.values(D.person).filter(s=>s.status);
  D.active=Object.values(D.person).filter(s=>!s.status);
})();

/* ---------- tooltip + spotlight ---------- */
const tipEl=$("#tip");
function showTip(html,x,y){tipEl.innerHTML=html;tipEl.classList.add("show");
  const w=tipEl.offsetWidth,h=tipEl.offsetHeight;
  tipEl.style.left=Math.max(8,Math.min(x+14,innerWidth-w-8))+"px";
  tipEl.style.top=(y+18+h>innerHeight?Math.max(8,y-h-12):y+18)+"px"}
const hideTip=()=>tipEl.classList.remove("show");
document.addEventListener("pointermove",e=>{
  const g=e.target.closest?.(".glow");
  if(g){const r=g.getBoundingClientRect();g.style.setProperty("--mx",e.clientX-r.left+"px");g.style.setProperty("--my",e.clientY-r.top+"px")}
  if(e.target.id==="net")return;
  const t=e.target.closest?.("[data-tip]");
  t?showTip(t.dataset.tip,e.clientX,e.clientY):hideTip();
});
document.addEventListener("pointerdown",e=>{const t=e.target.closest?.("[data-tip]");if(t)showTip(t.dataset.tip,e.clientX,e.clientY);else if(e.target.id!=="net")hideTip()});

/* ---------- the network ---------- */
const Net=(()=>{
  const cv=$("#net"),ctx=cv.getContext("2d");
  let W=0,H=0,dpr=1,k=1,view=null,last=0,hov=null,tapped=null,on=true,first=true,cx=0,cy=0,pulse=0;
  const hubs=[],mems=[],pk=[],rip=[],rgbc={};
  const rgba=(hex,a)=>{const c=rgbc[hex]??=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(",");return`rgba(${c},${Math.max(0,Math.min(1,a))})`};
  const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
  const back=t=>{const c=1.9;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
  const circle=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,6.2832)};
  const line=(a,b,c,d)=>{ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()};

  function init(){
    D.trackList.forEach((t,i)=>hubs.push({kind:"hub",track:t,i,c:D.color[t],p:0,tg:0,at:0,x:0,y:0,r:0,or:0,kids:[]}));
    D.members.forEach(m=>{const h=hubs.find(h=>h.track===m.track);if(!h)return;
      const n={kind:"mem",m,hub:h,c:h.c,p:0,tg:0,at:0,x:0,y:0,r:0,st:"",isNew:false,next:0,rate:0,row:null,lead:m.role==="Track lead"};h.kids.push(n);mems.push(n)});
    hubs.forEach(h=>h.kids.forEach((n,j)=>n.ph=j/h.kids.length*6.2832+h.i*.9));
    size();new ResizeObserver(size).observe(cv);
    new IntersectionObserver(e=>{on=e[0].isIntersecting}).observe(cv);
    cv.addEventListener("pointermove",move);cv.addEventListener("pointerdown",move);
    cv.addEventListener("pointerleave",()=>{hov=null;hideTip();if(RM)draw(0)});
    cv.addEventListener("click",click);
    if(!RM)requestAnimationFrame(loop);
  }
  function size(){W=cv.clientWidth;H=cv.clientHeight;dpr=Math.min(2,devicePixelRatio||1);cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);k=Math.max(.55,Math.min(1,W/1100));if(RM){layout(0);draw(0)}}
  function reset(){[...mems,...hubs].forEach(n=>{n.p=0;n.tg=0});pk.length=0;rip.length=0;first=false}
  function setView(v){
    const now=performance.now();view=v;
    mems.forEach(n=>{let act,st,isNew=false;
      if(v==="overview"){const s=D.person[n.m.person];act=!!s;st=s&&s.status?"gone":"all";n.rate=s&&!s.status?s.rate/100:0;n.row=null}
      else{const r=D.people.find(p=>p.month===v&&p.person===n.m.person),w=D.weekly.find(x=>x.month===v&&x.person===n.m.person);
        act=!!(r||w);st=r?r.report:w?"pending":"";isNew=act&&n.m.start_month===v;n.row=r||null;n.wk=w||null;n.rate=w?w.up/Math.max(1,D.stats[v].wkN):0}
      if(act&&n.tg===0){n.at=now+(first?Math.max(0,D.months.indexOf(n.m.start_month))*700+Math.random()*500+350:Math.random()*420);n.pop=true}
      n.tg=act?1:0;n.st=st;n.isNew=isNew;n.next=now+(first?3200:500)+Math.random()*2600});
    hubs.forEach(h=>{const act=h.kids.some(n=>n.tg)||(v!=="overview"&&D.tracks.some(t=>t.month===v&&t.track===h.track));
      if(act&&h.tg===0)h.at=h.kids.length?Math.min(...h.kids.filter(n=>n.tg).map(n=>n.at),now+400)-220:now;
      h.tg=act?1:0});
    first=false;
    if(RM){[...mems,...hubs].forEach(n=>n.p=n.tg);layout(0);draw(0)}
  }
  function layout(now){
    cx=W/2;cy=H/2;const narrow=W<640,rx=Math.min(W*(narrow?.33:.38),450),ry=Math.min(H*.335,W*.5),N=hubs.length;
    hubs.forEach(h=>{const a=-Math.PI/2+h.i/N*6.2832+Math.sin(now/5200+h.i*1.7)*.035;
      h.x=cx+Math.cos(a)*rx;h.y=cy+Math.sin(a)*ry;h.up=Math.sin(a)<0;h.r=(8+h.kids.length*1.5)*k;h.or=(24+h.kids.length*5)*k;
      h.kids.forEach(n=>{const b=n.ph+now/9500*(h.i%2?1:-1);n.x=h.x+Math.cos(b)*h.or;n.y=h.y+Math.sin(b)*h.or;n.r=(n.lead?6.6:5.2)*k+1})});
  }
  function pkPos(q,t){const n=q.n,h=n.hub;if(t<=0)return[n.x,n.y];
    if(t<.42){const e=ease(t/.42);return[n.x+(h.x-n.x)*e,n.y+(h.y-n.y)*e]}
    const e=ease((t-.42)/.58);return[h.x+(cx-h.x)*e,h.y+(cy-h.y)*e]}
  function update(d,now){
    [...hubs,...mems].forEach(n=>{if(now<n.at&&n.tg)return;n.p+=(n.tg-n.p)*Math.min(1,d*.0055);
      if(n.pop&&n.tg){n.pop=false;rip.push({n,t:0})}});
    mems.forEach(n=>{const sends=n.st==="Uploaded"||((n.st==="all"||n.st==="pending")&&n.rate>0);
      if(n.tg&&n.p>.9&&sends&&now>n.next&&pk.length<70){pk.push({n,t:0});n.next=now+1500+Math.random()*4300/(n.st==="all"?Math.max(.35,n.rate):1)}});
    for(let i=pk.length-1;i>=0;i--){pk[i].t+=d/2300;if(pk[i].t>=1||!pk[i].n.tg){if(pk[i].t>=1)pulse=1;pk.splice(i,1)}}
    for(let i=rip.length-1;i>=0;i--){rip[i].t+=d/950;if(rip[i].t>=1)rip.splice(i,1)}
    pulse*=Math.pow(.93,d/16);
  }
  function draw(now){
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
    const dimT=hov?(hov.kind==="hub"?hov.track:hov.hub.track):null,fade=h=>h.p*(dimT&&dimT!==h.track?.2:1);
    /* links */
    hubs.forEach(h=>{if(h.p<.02)return;const al=fade(h);
      const g=ctx.createLinearGradient(cx,cy,h.x,h.y);g.addColorStop(0,rgba(h.c,.06*al));g.addColorStop(1,rgba(h.c,.6*al));
      ctx.strokeStyle=g;ctx.lineWidth=1.4;line(cx,cy,h.x,h.y);
      ctx.strokeStyle=rgba(h.c,.13*al);ctx.lineWidth=1;circle(h.x,h.y,h.or*h.p);ctx.stroke();
      h.kids.forEach(n=>{if(n.p<.02)return;const off=n.st==="Not uploaded",ex=n.st==="Excused";
        ctx.strokeStyle=off?rgba(COL.bad,.75*al*n.p):ex?rgba(COL.warn,.6*al*n.p):rgba(h.c,.4*al*n.p);
        ctx.setLineDash(off||ex?[3,4]:[]);line(h.x,h.y,n.x,n.y);ctx.setLineDash([])})});
    /* packets */
    ctx.globalCompositeOperation="lighter";
    pk.forEach(q=>{const al=dimT&&dimT!==q.n.hub.track?.15:1;
      for(let j=0;j<4;j++){const[x,y]=pkPos(q,q.t-j*.022);ctx.fillStyle=rgba(q.n.c,(.95-j*.24)*al);circle(x,y,(2.7-j*.5)*(k*.4+.6));ctx.fill()}
      const[x,y]=pkPos(q,q.t);ctx.fillStyle=rgba(q.n.c,.16*al);circle(x,y,8);ctx.fill()});
    ctx.globalCompositeOperation="source-over";
    /* core */
    const cr=26*k;
    let g=ctx.createRadialGradient(cx,cy,0,cx,cy,cr*4.2);g.addColorStop(0,rgba(COL.accent,.26+.3*pulse));g.addColorStop(1,rgba(COL.accent,0));
    ctx.fillStyle=g;circle(cx,cy,cr*4.2);ctx.fill();
    for(let i=0;i<2;i++){const f=((now/2600)+i*.5)%1;ctx.strokeStyle=rgba(COL.accent,.35*(1-f));ctx.lineWidth=1.2;circle(cx,cy,cr+f*cr*2.1);ctx.stroke()}
    ctx.fillStyle=COL.deep;circle(cx,cy,cr+pulse*3);ctx.fill();ctx.strokeStyle=COL.accent;ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle=COL.text;ctx.font=`800 ${Math.round(14*k+1)}px "Bricolage Grotesque",sans-serif`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("INet",cx,cy+1);
    /* ripples */
    rip.forEach(r=>{ctx.strokeStyle=rgba(r.n.c,.8*(1-r.t));ctx.lineWidth=1.6;circle(r.n.x,r.n.y,r.n.r+r.t*38*k);ctx.stroke()});
    /* hubs */
    hubs.forEach(h=>{if(h.p<.02)return;const al=fade(h),s=back(Math.min(1,h.p));
      g=ctx.createRadialGradient(h.x,h.y,0,h.x,h.y,h.r*3.4);g.addColorStop(0,rgba(h.c,.3*al));g.addColorStop(1,rgba(h.c,0));
      ctx.fillStyle=g;circle(h.x,h.y,h.r*3.4);ctx.fill();
      ctx.fillStyle=COL.deep;circle(h.x,h.y,h.r*s);ctx.fill();ctx.strokeStyle=rgba(h.c,al);ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle=rgba(h.c,al);circle(h.x,h.y,h.r*s*.42);ctx.fill();
      if(hov===h){ctx.strokeStyle=rgba("#ffffff",.9);ctx.lineWidth=1.4;circle(h.x,h.y,h.r+5);ctx.stroke()}
      ctx.font=`600 ${Math.max(10.5,12.5*k).toFixed(1)}px "Hanken Grotesk",sans-serif`;ctx.textAlign="center";ctx.textBaseline="middle";
      const txt=short(h.track),tw=ctx.measureText(txt).width/2,tx=Math.max(tw+4,Math.min(W-tw-4,h.x)),ty=h.up?h.y-h.or-12:h.y+h.or+13;
      ctx.fillStyle=rgba("#eef1fb",.95*al);ctx.fillText(txt,tx,ty)});
    /* members */
    mems.forEach(n=>{if(n.p<.02)return;const al=n.p*(dimT&&dimT!==n.hub.track?.2:1),r=n.r*back(Math.min(1,n.p));
      ctx.setLineDash([]);
      if(n.st==="Excused"){ctx.fillStyle=COL.deep;circle(n.x,n.y,r);ctx.fill();ctx.strokeStyle=rgba(COL.warn,al);ctx.lineWidth=1.9;ctx.setLineDash([2.6,2.6]);ctx.stroke();ctx.setLineDash([])}
      else if(n.st==="Not uploaded"){ctx.fillStyle=COL.deep;circle(n.x,n.y,r);ctx.fill();ctx.strokeStyle=rgba(COL.bad,al);ctx.lineWidth=1.9;ctx.stroke();
        const q=r*.42;ctx.lineWidth=1.5;line(n.x-q,n.y-q,n.x+q,n.y+q);line(n.x+q,n.y-q,n.x-q,n.y+q)}
      else if(n.st==="gone"){ctx.fillStyle=COL.deep;circle(n.x,n.y,r*.8);ctx.fill();ctx.strokeStyle=rgba("#959ebe",.7*al);ctx.lineWidth=1.2;ctx.setLineDash([2,2.5]);ctx.stroke();ctx.setLineDash([])}
      else if(n.st==="pending"){ctx.fillStyle=rgba(n.c,(.3+.7*n.rate)*al);circle(n.x,n.y,r);ctx.fill();ctx.strokeStyle=rgba(n.c,.9*al);ctx.lineWidth=1.3;ctx.stroke()}
      else{ctx.fillStyle=rgba(n.c,.2*al);circle(n.x,n.y,r*2.3);ctx.fill();ctx.fillStyle=rgba(n.c,al);circle(n.x,n.y,r);ctx.fill();
        if(n.st==="all"){const a0=-Math.PI/2,a1=a0+6.2832*n.rate;ctx.lineWidth=1.7;
          ctx.strokeStyle=rgba("#ffffff",.9*al);ctx.beginPath();ctx.arc(n.x,n.y,r+3.2,a0,a1);ctx.stroke();
          if(n.rate<1){ctx.strokeStyle=rgba(COL.bad,.95*al);ctx.beginPath();ctx.arc(n.x,n.y,r+3.2,a1,a0+6.2832);ctx.stroke()}}}
      if(n.isNew){const f=(now/1300+n.ph)%1;ctx.strokeStyle=rgba(n.c,(1-f)*.9*al);ctx.lineWidth=1.5;circle(n.x,n.y,r+3+f*13*k);ctx.stroke()}
      if(hov===n){ctx.strokeStyle=rgba("#ffffff",.95);ctx.lineWidth=1.5;circle(n.x,n.y,r+6);ctx.stroke()}});
  }
  function loop(now){const d=Math.min(50,now-last||16);last=now;if(on){layout(now);update(d,now);draw(now)}requestAnimationFrame(loop)}
  function tipFor(n){
    if(n.kind==="hub"){const m=view==="overview"?D.months.at(-1):view,t=D.tracks.find(x=>x.month===m&&x.track===n.track),act=n.kids.filter(x=>x.tg).length;
      return`<b style="color:${n.c}">${esc(n.track)}</b><br>${act} member${act===1?"":"s"}${t?`<br><span>${esc(t.stage)}</span>`:""}${t&&t.paper_note?`<br><span>${esc(t.paper_note)}</span>`:""}`}
    const s=D.person[n.m.person],head=`<b>${esc(n.m.person)}</b>${n.lead?" · track lead":""}<br><span style="color:${n.c}">${esc(n.m.track)}</span><br>`;
    if(view==="overview")return head+`${s.up} of ${s.due} reports uploaded (${s.rate}%)<br><span>In the lab since ${MY(s.since)}</span>`+(s.status?`<br><b>${s.status}</b>${s.leftMonth?` since ${MY(s.leftMonth)}`:""}`:"");
    const r=n.row,wl=n.wk?`<br>Weekly reports: <b>${n.wk.up} of ${D.stats[view].wkN}</b>`:"";
    if(!r)return head+`<span>Monthly report not due yet</span>`+wl;
    return head+wl.replace(/^<br>/,"")+(wl?"<br>":"")+`Report: <b>${esc(r.report)}</b>${r.tracked?`<br>Meeting: <b>${esc(r.meeting)}</b>`:""}${n.isNew?"<br><span>Joined this month</span>":""}${r.note?`<br><span>${esc(r.note)}</span>`:""}`}
  function move(e){
    const b=cv.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;let hit=null,best=1e9;
    mems.forEach(n=>{if(n.p<.5)return;const d=Math.hypot(n.x-x,n.y-y);if(d<n.r+9&&d<best){best=d;hit=n}});
    if(!hit)hubs.forEach(h=>{if(h.p<.5)return;const d=Math.hypot(h.x-x,h.y-y);if(d<h.r+11&&d<best){best=d;hit=h}});
    hov=hit;cv.style.cursor=hit?"pointer":"default";
    hit?showTip(tipFor(hit),e.clientX,e.clientY):hideTip();if(RM)draw(0);
  }
  function click(e){
    if(!hov)return;if(e.pointerType==="touch"&&tapped!==hov){tapped=hov;return}
    const t=hov.kind==="hub"?hov.track:hov.hub.track,el=$$("[data-track]",$("#app")).find(x=>x.dataset.track===t);
    if(!el)return;hideTip();el.scrollIntoView({behavior:RM?"auto":"smooth",block:"center"});
    el.classList.remove("flash");void el.offsetWidth;el.classList.add("flash");
  }
  return{init,setView,reset};
})();

/* ---------- small components ---------- */
const pill=(txt,cls)=>`<span class="pill ${cls||"gr"}">${esc(txt)}</span>`;
const chipT=t=>`<span class="chip" style="--c:${D.color[t]}"><i></i>${esc(short(t))}</span>`;
const ring=(p,c)=>`<svg class="ring" viewBox="0 0 84 84" width="84" height="84" aria-hidden="true"><circle class="bgc" cx="42" cy="42" r="35"/><circle class="fg" cx="42" cy="42" r="35" pathLength="1" style="--p:${p/100};stroke:${c}"/><text x="42" y="47" text-anchor="middle">${p}%</text></svg>`;
const dot=(p,c,extra="")=>!p?`<i class="d na"></i>`:`<i class="d ${p.report==="Excused"?"ex":p.report==="Not uploaded"?"no":""} ${extra}" style="--c:${c}"></i>`;
const cellTip=(p,m)=>`<b>${esc(p.person)}</b> · ${MY(m)}<br>Report: ${esc(p.report)}${p.tracked?`<br>Meeting: ${esc(p.meeting)}`:""}${p.note?`<br><span>${esc(p.note)}</span>`:""}`;
const stageOf=n=>STAGES.find(s=>s.n===n)||STAGES[3];

/* ---------- charts ---------- */
function growthChart(S){
  const Wd=520,Ht=270,x0=40,x1=506,y0=22,y1=222,max=Math.ceil(Math.max(...S.map(s=>s.n))/5)*5+(Math.max(...S.map(s=>s.n))%5===0?5:0),bw=Math.min(64,(x1-x0)/S.length*.5);
  const y=v=>y1-(v/max)*(y1-y0);let h="";
  for(let t=0;t<=max;t+=5)h+=`<line class="grid" x1="${x0}" x2="${x1}" y1="${y(t)}" y2="${y(t)}"/><text x="${x0-8}" y="${y(t)+4}" text-anchor="end">${t}</text>`;
  S.forEach((s,i)=>{const cxx=x0+(i+.5)*(x1-x0)/S.length,yc=y(s.cont),yt=y(s.n);
    h+=`<a href="#${s.m}" data-tip="<b>${MY(s.m)}</b><br>${s.n} members reporting<br><span>${s.cont} continuing · ${s.new} joined</span>"><g class="gb" style="--i:${i}">
      ${s.cont?`<rect x="${cxx-bw/2}" y="${yc}" width="${bw}" height="${y1-yc}" rx="6" fill="rgba(122,167,255,.5)"/>`:""}
      ${s.new?`<rect x="${cxx-bw/2}" y="${yt}" width="${bw}" height="${Math.max(0,yc-yt-(s.cont?3:0))}" rx="6" fill="${COL.accent}"/>`:""}</g>
      <text class="v pop" style="--i:${i}" x="${cxx}" y="${yt-8}" text-anchor="middle">${s.n}</text>
      ${s.new&&yc-yt>18?`<text class="pop" style="--i:${i};fill:#041018;font-weight:700" x="${cxx}" y="${(yt+yc)/2+3}" text-anchor="middle">+${s.new}</text>`:""}
      <text x="${cxx}" y="${y1+22}" text-anchor="middle">${MS(s.m)}</text></a>`});
  return`<svg class="chart" viewBox="0 0 ${Wd} ${Ht}" role="img" aria-label="Members reporting each month: ${S.map(s=>`${MS(s.m)} ${s.n}`).join(", ")}">${h}</svg>`;
}
function uploadChart(S){
  const Wd=520,Ht=270,x0=48,x1=506,y0=30,y1=222,y=v=>y1-(v/100)*(y1-y0),x=i=>x0+(i+.5)*(x1-x0)/S.length;
  let h=`<defs><linearGradient id="ua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COL.ok}" stop-opacity=".38"/><stop offset="1" stop-color="${COL.ok}" stop-opacity="0"/></linearGradient></defs>`;
  [0,25,50,75,100].forEach(t=>h+=`<line class="grid" x1="${x0}" x2="${x1}" y1="${y(t)}" y2="${y(t)}"/><text x="${x0-8}" y="${y(t)+4}" text-anchor="end">${t}%</text>`);
  const pts=S.map((s,i)=>[x(i),y(s.upPct)]),ln="M"+pts.map(p=>p.join(" ")).join(" L");
  h+=`<path class="pop" d="${ln} L${pts.at(-1)[0]} ${y1} L${pts[0][0]} ${y1} Z" fill="url(#ua)"/><path class="draw" d="${ln}" pathLength="1" fill="none" stroke="${COL.ok}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  S.forEach((s,i)=>{const[px,py]=pts[i],end=i===S.length-1;
    h+=`<a href="#${s.m}" data-tip="<b>${MY(s.m)}</b><br>${s.up} of ${s.n} reports uploaded${s.ex?`<br><span>${s.ex} excused</span>`:""}${s.miss?`<br><span>${s.miss} not uploaded</span>`:""}"><g class="pop" style="--i:${i}">
      <circle cx="${px}" cy="${py}" r="14" fill="transparent"/><circle cx="${px}" cy="${py}" r="${end?7:5}" fill="${end?COL.ok:COL.deep}" stroke="${COL.ok}" stroke-width="2.5"/>
      <text class="v" x="${px}" y="${py-13}" text-anchor="middle">${s.upPct}%</text></g>
      <text x="${px}" y="${y1+22}" text-anchor="middle">${MS(s.m)}</text><text x="${px}" y="${y1+38}" text-anchor="middle" style="font-size:11px">${s.up}/${s.n}</text></a>`;
    if(s.attN){const ay=y(s.attPct);h+=`<g class="pop" style="--i:${i+1}" data-tip="<b>${MY(s.m)} meeting</b><br>${s.att} of ${s.attN} attended<br><span>${s.booked} booked a slot · ${s.absent} did not attend</span>">
      <rect x="${px-6}" y="${ay-6}" width="12" height="12" rx="2" transform="rotate(45 ${px} ${ay})" fill="${COL.info}"/><text class="v" x="${px-14}" y="${ay+4}" text-anchor="end" style="fill:${COL.info}">${s.attPct}%</text></g>`}});
  return`<svg class="chart" viewBox="0 0 ${Wd} ${Ht+18}" role="img" aria-label="Share of reports uploaded each month: ${S.map(s=>`${MS(s.m)} ${s.upPct}%`).join(", ")}">${h}</svg>`;
}
function trajectories(){
  const X0=258,DX=D.monthsM.length>1?Math.min(170,470/(D.monthsM.length-1)):0,TOP=46,GAP=21;
  const lanes=STAGES.map(st=>Math.max(1,...D.monthsM.map(m=>D.tracks.filter(r=>r.month===m&&r.stage===st.n).length)));
  const lh=lanes.map(n=>n*GAP+26),ly=lh.map((_,i)=>TOP+lh.slice(0,i).reduce((a,b)=>a+b+6,0));
  const Wd=X0+DX*(D.monthsM.length-1)+250,Ht=ly.at(-1)+lh.at(-1)+8,x=i=>X0+i*DX,pos={};
  D.monthsM.forEach((m,mi)=>STAGES.forEach((st,si)=>{
    const ts=D.trackList.filter(t=>D.tracks.some(r=>r.month===m&&r.track===t&&r.stage===st.n));
    ts.forEach((t,j)=>(pos[t]??=[]).push({mi,m,y:ly[si]+lh[si]/2+(j-(ts.length-1)/2)*GAP,row:D.tracks.find(r=>r.month===m&&r.track===t)}))}));
  let h="";
  STAGES.forEach((st,i)=>h+=`<rect class="lane" x="0" y="${ly[i]}" width="${Wd}" height="${lh[i]}" rx="12"/><rect x="0" y="${ly[i]}" width="4" height="${lh[i]}" rx="2" fill="${st.c}"/><text class="ll" x="16" y="${ly[i]+lh[i]/2+4}">${esc(st.n)}</text>`);
  D.monthsM.forEach((m,i)=>h+=`<line class="grid" x1="${x(i)}" x2="${x(i)}" y1="${TOP-6}" y2="${Ht-8}" stroke-dasharray="3 5"/><a href="#${m}"><text class="v" x="${x(i)}" y="24" text-anchor="middle">${MY(m)}</text></a>`);
  Object.entries(pos).forEach(([t,ps],ti)=>{
    let d=`M${x(ps[0].mi)} ${ps[0].y}`;
    for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i],xa=x(a.mi),xb=x(b.mi),c=(xb-xa)/2;d+=` C${xa+c} ${a.y} ${xb-c} ${b.y} ${xb} ${b.y}`}
    const e=ps.at(-1);
    h+=`<g class="tj" style="--c:${D.color[t]}"><path d="${d}" fill="none" stroke="transparent" stroke-width="16"/><path class="l draw" style="--i:${ti}" d="${d}" pathLength="1"/>
      ${ps.map((p,i)=>`<circle class="${i===ps.length-1?"end":""}" cx="${x(p.mi)}" cy="${p.y}" r="${i===ps.length-1?6:4.5}" data-tip="<b style='color:${D.color[t]}'>${esc(t)}</b> · ${MY(p.m)}<br>${esc(p.row.stage)}${p.row.paper_note?`<br><span>${esc(p.row.paper_note)}</span>`:""}"/>`).join("")}
      <text x="${x(e.mi)+15}" y="${e.y+4}">${esc(short(t))}</text></g>`});
  return`<div class="scroll"><svg class="chart traj" viewBox="0 0 ${Wd} ${Ht}" role="img" aria-label="Each research track's stage, month by month">${h}</svg></div>`;
}

/* ---------- views ---------- */
let sortKey="track";
function memberRows(){
  const rows=Object.values(D.person),ti=t=>D.trackList.indexOf(t);
  rows.sort((a,b)=>sortKey==="name"?a.name.localeCompare(b.name):sortKey==="rate"?(a.rate-b.rate)||a.name.localeCompare(b.name):(ti(a.track)-ti(b.track))||((b.role==="Track lead")-(a.role==="Track lead"))||a.since.localeCompare(b.since)||a.name.localeCompare(b.name));
  return rows.map(s=>`<tr data-track="${esc(s.track)}"><td><b>${esc(s.name)}</b>${s.role==="Track lead"?`<span class="lead">lead</span>`:""}${s.status?`<span class="lead" style="color:var(--mute);border-color:var(--line)">${s.status.toLowerCase()}</span>`:""}</td>
    <td><span class="tk" style="--c:${D.color[s.track]}"><i></i>${esc(short(s.track))}</span></td><td>${MY(s.since)}</td>
    ${D.monthsM.map(m=>{const p=s.list.find(x=>x.month===m);return`<td class="mc"${p?` data-tip="${esc(cellTip(p,m))}"`:` data-tip="${MY(m)}<br><span>Not in the lab yet</span>"`}>${dot(p,COL.ok)}</td>`}).join("")}
    <td><div class="rate"><div class="bar"><i style="--w:${s.rate}%;--c:${s.rate===100?COL.ok:s.rate>=75?COL.warn:COL.bad}"></i></div>${s.up}/${s.due} · ${s.rate}%</div></td>
    <td>${s.meet?pill(s.meet.meeting,MEET_CLS[s.meet.meeting]):`<span class="cap">—</span>`}</td></tr>`).join("");
}
function goneSec(i,upTo){
  const xs=D.gone.filter(s=>!upTo||!s.leftMonth||s.leftMonth<=upTo);if(!xs.length)return"";
  return`<section class="panel rise" style="--i:${i}"><div class="sec-h"><div><h2>No longer active</h2><p class="cap">Members who left their track or whose membership is on hold. Their earlier reports stay in the history above.</p></div></div>
    <div class="scroll"><table><thead><tr><th>Member</th><th>Track</th><th>Status</th><th>Since</th><th>Was in the lab from</th><th>Monthly reports</th><th>Note</th></tr></thead><tbody>
    ${xs.map(s=>`<tr><td><b>${esc(s.name)}</b></td><td><span class="tk" style="--c:${D.color[s.track]}"><i></i>${esc(short(s.track))}</span></td><td>${pill(s.status,s.status==="On hold"?"warn":"gr")}</td><td>${s.leftMonth?MY(s.leftMonth):"—"}</td><td>${MY(s.since)}</td><td>${s.up} of ${s.due} uploaded</td><td class="cap">${esc(s.memNote)}</td></tr>`).join("")}
    </tbody></table></div></section>`;
}
function overview(){
  const S=D.monthsM.map(m=>D.stats[m]),SA=D.months.map(m=>D.stats[m]),last=S.at(-1),due=S.reduce((a,s)=>a+s.n,0),up=S.reduce((a,s)=>a+s.up,0);
  const acc=D.papers.filter(p=>p.status==="Accepted"),prep=D.papers.filter(p=>p.status!=="Accepted"),att=[...S].reverse().find(s=>s.attN);
  const paper=(p,cls)=>`<div class="paper"><b>${esc(p.title)}</b><div class="meta">${chipT(p.track)}${p.venue?pill(p.venue,cls):""}${p.month?`<span>${MY(p.month)}</span>`:""}</div></div>`;
  return`
  <section class="stats rise" style="--i:0">
    <div class="stat"><div class="n" data-n="${D.active.length}">${D.active.length}</div><div class="l">active members${D.gone.length?` · <b>${D.gone.length}</b> no longer active`:` · <b>+${last.new}</b> joined in ${MY(last.m)}`}</div></div>
    <div class="stat"><div class="n"><span data-n="${up}">${up}</span><small> / ${due}</small></div><div class="l">monthly reports uploaded since ${MY(S[0].m)} · <b>${pct(up,due)}%</b></div></div>
    <div class="stat"><div class="n">${att?`<span data-n="${att.att}">${att.att}</span><small> / ${att.attN}</small>`:"—"}</div><div class="l">${att?`attended the ${MY(att.m)} meeting · ${att.booked?`<b>${att.booked}</b> booked a slot`:`<b>${att.absent}</b> did not attend`}`:"meeting attendance not tracked yet"}</div></div>
    <div class="stat"><div class="n" data-n="${acc.length}">${acc.length}</div><div class="l">papers accepted · <b>${prep.length}</b> more being prepared</div></div>
  </section>

  <section class="rise" style="--i:1"><div class="sec-h"><h2>Month by month</h2><p class="cap">One dot per member, coloured by track. Open a month for its full report.</p></div>
    <div class="months">${SA.map(s=>s.n?`<a class="mcard glow" href="#${s.m}" aria-label="Open the ${ML(s.m)} report">
      <div class="mh"><span class="big">${MS(s.m)}</span><span class="yr">${s.m.slice(0,4)}<b>${s.upPct}%</b>uploaded</span></div>
      <div class="dots">${s.rows.map((p,j)=>`<i class="d ${p.report==="Excused"?"ex":p.report==="Not uploaded"?"no":""} ${s.joined.includes(p.person)?"new":""}" style="--j:${j};--c:${D.color[p.track]}"></i>`).join("")}</div>
      <div><div class="mrow"><span>Monthly reports</span><b>${s.up} / ${s.n}</b></div><div class="bar"><i style="--w:${s.upPct}%"></i></div></div>
      <div><div class="mrow"><span>Meeting</span><b>${s.attN?`${s.att} / ${s.attN}`:"not tracked"}</b></div><div class="bar"><i style="--w:${s.attPct}%;--c:${COL.info}"></i></div></div>
      ${s.wk.length?`<div><div class="mrow"><span>Weekly reports</span><b>${s.wkUp} / ${s.wkTotal}</b></div><div class="bar"><i style="--w:${s.wkPct}%;--c:${COL.accent}"></i></div></div>`:""}
      <div class="mrow" style="margin:0"><span>${s.tracks} tracks · ${s.new} joined</span><span class="open">open →</span></div></a>`
    :`<a class="mcard glow" href="#${s.m}" aria-label="Open ${ML(s.m)}">
      <div class="mh"><span class="big">${MS(s.m)}</span><span class="yr">${s.m.slice(0,4)}<b>${s.wkPct}%</b>weekly in</span></div>
      <div class="dots">${s.wk.map((w,j)=>`<i class="d ${w.up?"":"pe"}" style="--j:${j};--c:${D.color[w.track]}"></i>`).join("")}</div>
      <div><div class="mrow"><span>Weekly reports</span><b>${s.wkUp} / ${s.wkTotal}</b></div><div class="bar"><i style="--w:${s.wkPct}%;--c:${COL.accent}"></i></div></div>
      <div class="mrow"><span>Monthly reports</span><b>not due yet</b></div>
      <div class="mrow" style="margin:0"><span>${s.wk.length} members</span><span class="open">open →</span></div></a>`).join("")}</div></section>

  <section class="g2 rise" style="--i:2">
    <div class="panel glow"><h3>Lab growth</h3><p class="cap">Members reporting each month. Click a bar to open the month.</p>
      <div class="cleg"><span><i style="--c:rgba(122,167,255,.5)"></i>continuing</span><span><i style="--c:${COL.accent}"></i>joined that month</span></div>${growthChart(S)}</div>
    <div class="panel glow"><h3>Reports uploaded</h3><p class="cap">Share of members due each month who uploaded their report.</p>
      <div class="cleg"><span><i style="--c:${COL.ok};border-radius:50%"></i>reports uploaded</span><span><i style="--c:${COL.info};transform:rotate(45deg) scale(.85)"></i>meeting attendance${att?`, tracked from ${MY(S.find(s=>s.attN).m)}`:""}</span></div>${uploadChart(S)}</div>
  </section>

  <section class="panel rise" style="--i:3"><div class="sec-h"><h2>Where each track stands</h2><p class="cap">One line per track, moving up as its work matures. Hover a line to isolate it.</p></div>${trajectories()}</section>

  <section class="g2 rise" style="--i:4">
    <div class="panel glow"><h3>Accepted papers ${pill(acc.length,"ok")}</h3><p class="cap">Papers by the lab's interns accepted for publication.</p>${acc.map(p=>paper(p,"ok")).join("")}</div>
    <div class="panel glow"><h3>Being prepared ${pill(prep.length,"info")}</h3><p class="cap">Manuscripts written or in final revision.</p>${prep.map(p=>paper(p,"info")).join("")}</div>
  </section>

  <section class="panel rise" style="--i:5"><div class="sec-h"><div><h2>Every member, every month</h2><p class="cap">Counted from each member's first reporting month. Hover a dot for the details.</p></div>
      <div class="seg" role="group" aria-label="Sort members">${[["track","By track"],["name","By name"],["rate","Lowest rate first"]].map(([k,l])=>`<button type="button" data-sort="${k}" aria-pressed="${k===sortKey}">${l}</button>`).join("")}</div></div>
    <div class="cleg"><span><i class="d" style="--c:${COL.ok}"></i>uploaded</span><span><i class="d ex"></i>excused</span><span><i class="d no"></i>not uploaded</span></div>
    <div class="scroll"><table><thead><tr><th>Member</th><th>Track</th><th>Since</th>${D.monthsM.map(m=>`<th class="mc">${MS(m)}</th>`).join("")}<th>Upload rate</th><th>Latest meeting</th></tr></thead><tbody id="mrows">${memberRows()}</tbody></table></div></section>${goneSec(6)}`;
}
function monthView(m){
  const s=D.stats[m],tm=D.tracks.filter(t=>t.month===m),hl=D.highlights.filter(x=>x.month===m),i=D.months.indexOf(m),prev=D.months[i-1],next=D.months[i+1];
  const list=kind=>{const xs=hl.filter(x=>x.kind===kind);return xs.length?`<ul class="tl" style="--c:${kind==="Upcoming"?COL.warn:COL.accent}">${xs.map((x,j)=>{const k=x.text.indexOf(": ");return`<li style="--j:${j}">${k>0&&k<40?`<b>${esc(x.text.slice(0,k))}</b><small>${esc(x.text.slice(k+2))}</small>`:esc(x.text)}</li>`}).join("")}</ul>`:`<p class="empty">Nothing recorded for this month.</p>`};
  const fu=s.rows.filter(p=>p.report!=="Uploaded");
  const wcell=(w,i)=>{const c=w.cells[i],lbl=c||"Not uploaded yet";return`<td class="mc" data-tip="<b>${esc(w.person)}</b><br>Week ${i+1}${D.weekRange(w.month,i)?" ("+D.weekRange(w.month,i)+")":""} · ${lbl}"><i class="d ${c==="Uploaded"?"":c==="Excused"?"ex":c==="Not uploaded"?"no":"pe"}" style="--c:${COL.ok}"></i></td>`};
  const ti=x=>D.trackList.indexOf(x);
  const lastWk=Math.max(-1,...s.wk.map(w=>w.cells.reduce((a,c,i)=>c?i:a,-1))),wF=D.weeks.find(x=>x.month===m&&+x.week===1),wL=D.weeks.find(x=>x.month===m&&+x.week===lastWk+1);
  const covered=wF&&wL?`${wF.from} – ${wL.to} ${m.slice(0,4)}`:"";
  const ups=D.updates.filter(u=>u.month===m).sort((a,b)=>ti(a.track)-ti(b.track));
  const updSec=ups.length?`
  <section class="panel rise" style="--i:2"><div class="sec-h"><div><h2>${ML(m).split(" ")[0]} update</h2><p class="cap">What each track reported in its weekly reports${covered?`, <b style="color:var(--text)">${covered}</b>`:""}. Each card shows the dates its reports cover.</p></div></div>
    <div class="ucards">${ups.map((u,j)=>`<article class="ucard" style="--c:${D.color[u.track]||COL.accent};--j:${j}"><header><span class="tk" style="--c:${D.color[u.track]||COL.accent}"><i></i>${esc(short(u.track))}</span><span class="uper">${esc(u.period)}</span></header><span class="ust">${esc(u.status)}</span><p>${esc(u.summary)}</p>${u.next?`<p class="unext"><b>Next</b>${esc(u.next)}</p>`:""}</article>`).join("")}</div></section>`:"";
  const weeklySec=s.wk.length?`
  <section class="panel rise" style="--i:1"><div class="sec-h"><div><h2>Weekly reports</h2><p class="cap">One dot per member per week in ${ML(m)}. <b style="color:var(--text)">${s.wkUp} of ${s.wkTotal}</b> uploaded so far${covered?` · covers <b style="color:var(--text)">${covered}</b>`:""}.</p></div>
      <div class="cleg" style="margin:0"><span><i class="d" style="--c:${COL.ok}"></i>uploaded</span><span><i class="d ex"></i>excused</span><span><i class="d no"></i>not uploaded</span><span><i class="d pe"></i>not yet</span></div></div>
    <div class="scroll"><table><thead><tr><th>Member</th><th>Track</th>${Array.from({length:s.wkN},(_,i)=>`<th class="mc">Week ${i+1}${D.weekRange(m,i)?`<small class="wr">${D.weekRange(m,i)}</small>`:""}</th>`).join("")}<th>Uploaded</th><th>Note</th></tr></thead><tbody>
    ${[...s.wk].sort((a,b)=>ti(a.track)-ti(b.track)).map(w=>`<tr><td><b>${esc(w.person)}</b>${D.person[w.person]?.role==="Track lead"?`<span class="lead">lead</span>`:""}</td><td><span class="tk" style="--c:${D.color[w.track]}"><i></i>${esc(short(w.track))}</span></td>${Array.from({length:s.wkN},(_,i)=>wcell(w,i)).join("")}<td><div class="rate"><div class="bar"><i style="--w:${pct(w.up,s.wkN)}%;--c:${COL.accent}"></i></div>${w.up}/${s.wkN}</div></td><td class="cap">${esc(w.note||"")}</td></tr>`).join("")}
    </tbody></table></div></section>`:"";
  if(!s.n)return`
  <section class="kpis rise" style="--i:0">
    <div class="panel kpi glow">${ring(s.wkPct,COL.accent)}<div><div class="n"><span data-n="${s.wkUp}">${s.wkUp}</span><small> / ${s.wkTotal}</small></div><div class="l">weekly reports uploaded so far</div></div></div>
    <div class="panel kpi glow"><div><div class="n" data-n="${s.wk.length}">${s.wk.length}</div><div class="l">members due a weekly report · ${s.wkN} weeks</div></div></div>
    <div class="panel kpi glow"><div><div class="n" style="font-size:1.6rem">Not due yet</div><div class="l">the ${ML(m)} monthly report and meeting</div></div></div>
  </section>${weeklySec}${updSec}${goneSec(2,m)}
  <nav class="pager rise" style="--i:2" aria-label="Other months">${prev?`<a class="btn" href="#${prev}">← ${ML(prev)}</a>`:`<a class="btn" href="#overview">← All months</a>`}${next?`<a class="btn" href="#${next}">${ML(next)} →</a>`:`<a class="btn" href="#overview">All months →</a>`}</nav>`;
  return`
  <section class="kpis rise" style="--i:0">
    <div class="panel kpi glow">${ring(s.upPct,COL.ok)}<div><div class="n"><span data-n="${s.up}">${s.up}</span><small> / ${s.n}</small></div><div class="l">reports uploaded${s.ex?` · ${s.ex} excused`:""}${s.miss?` · ${s.miss} missing`:""}</div></div></div>
    <div class="panel kpi glow">${s.attN?ring(s.attPct,COL.info):ring(0,COL.info).replace("0%","n/a")}<div><div class="n">${s.attN?`<span data-n="${s.att}">${s.att}</span><small> / ${s.attN}</small>`:"—"}</div><div class="l">${s.attN?`attended the monthly meeting · ${s.booked} booked a slot${s.absent?` · ${s.absent} absent`:""}`:"the monthly meeting was not tracked this month"}</div></div></div>
    <div class="panel glow"><div class="kpi"><div><div class="n" data-n="${s.new}">${s.new}</div><div class="l">joined this month</div></div></div><div class="chips" style="margin-top:10px">${s.joined.map(p=>`<span class="chip" style="--c:${D.color[D.person[p].track]}"><i></i>${esc(p)}</span>`).join("")}</div></div>
    <div class="panel glow"><div class="kpi"><div><div class="n" data-n="${s.tracks}">${s.tracks}</div><div class="l">active research tracks</div></div></div><div class="chips" style="margin-top:10px">${tm.map(t=>chipT(t.track)).join("")}</div></div>
  </section>

${weeklySec}${updSec}
  <section class="g3 rise" style="--i:1">
    <div class="panel glow"><h3>Highlights</h3><p class="cap">What the lab achieved in ${ML(m)}.</p>${list("Highlight")}</div>
    <div class="panel glow"><h3>Coming up</h3><p class="cap">Next steps and deadlines.</p>${list("Upcoming")}</div>
    <div class="panel glow"><h3>Needs follow-up</h3><p class="cap">Reports not uploaded, and members with an excuse.</p>
      ${fu.length?`<ul class="tl">${fu.map((p,j)=>`<li style="--j:${j};--c:${p.report==="Not uploaded"?COL.bad:COL.warn}"><b>${esc(p.person)}</b> ${pill(p.report,REPORT_CLS[p.report])}<small>${esc(p.track)}${p.tracked?" · meeting: "+esc(p.meeting.toLowerCase()):""}${p.note?". "+esc(p.note):""}</small></li>`).join("")}</ul>`:`<p class="empty" style="color:${COL.ok}">Everyone uploaded this month.</p>`}</div>
  </section>

  <section class="rise" style="--i:2"><div class="sec-h"><h2>Research pipeline</h2><p class="cap">Tracks by their most advanced output, from first idea to published.</p></div>
    <div class="lanes">${[...STAGES].reverse().map(st=>{const ts=tm.filter(t=>t.stage===st.n);return`<div class="lane" style="--c:${st.c}"><div class="k" data-n="${ts.length}">${ts.length}</div><div class="s">${esc(st.n)}</div><div class="chips">${ts.map(t=>chipT(t.track)).join("")||`<span class="cap">no track here</span>`}</div></div>`}).join("")}</div></section>

  <section class="rise" style="--i:3"><div class="sec-h"><h2>Track reports</h2><p class="cap">What each track did in ${ML(m)}, and who reported.</p></div>
    <div class="tracks">${tm.map(t=>{const pp=s.rows.filter(p=>p.track===t.track),st=stageOf(t.stage);
      return`<article class="panel trk glow" data-track="${esc(t.track)}" style="--c:${D.color[t.track]}"><div class="th"><h3>${esc(t.track)}</h3><div class="chips"><span class="pill" style="--c:${st.c}">${esc(t.stage)}</span>${pill("Paper: "+(t.paper||"—").toLowerCase(),PAPER_CLS[t.paper])}</div></div>
        ${t.title&&t.title!==t.track?`<p class="ti">${esc(t.title)}</p>`:""}<p class="act">${esc(t.activity)}</p>${t.paper_note?`<p class="pn"><b>Paper status:</b> ${esc(t.paper_note)}</p>`:""}
        ${pp.length?`<div class="who">${pp.map(p=>`<div class="r"><b>${esc(p.person)}</b>${D.person[p.person].role==="Track lead"?`<span class="lead" style="margin:0">lead</span>`:""}${pill(p.report,REPORT_CLS[p.report])}${p.tracked?pill(p.meeting,MEET_CLS[p.meeting]):""}${p.note?`<small>${esc(p.note)}</small>`:""}</div>`).join("")}</div>`:""}</article>`}).join("")}</div></section>

  ${goneSec(4,m)}
  <nav class="pager rise" style="--i:4" aria-label="Other months">${prev?`<a class="btn" href="#${prev}">← ${ML(prev)}</a>`:`<a class="btn" href="#overview">← All months</a>`}${next?`<a class="btn" href="#${next}">${ML(next)} →</a>`:`<a class="btn" href="#overview">All months →</a>`}</nav>`;
}

/* ---------- shell: rail, heading, routing ---------- */
const keys=()=>["overview",...D.months];
const cur=()=>{const k=location.hash.slice(1);return D.months.includes(k)?k:"overview"};
function buildRail(){
  $("#rail").insertAdjacentHTML("beforeend",`<a href="#overview" data-key="overview"><b>All months</b><small>${MS(D.months[0])} – ${MY(D.months.at(-1))}</small></a>`+D.months.map(m=>`<a href="#${m}" data-key="${m}"><b>${MS(m)}</b><small>${D.stats[m].n?`${D.stats[m].up}/${D.stats[m].n} reports`:`${D.stats[m].wkUp}/${D.stats[m].wkTotal} weekly`}</small></a>`).join(""));
}
function markRail(k){
  $$("#rail a").forEach(a=>{const on=a.dataset.key===k;a.classList.toggle("on",on);on?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current");
    if(on){const ind=$("#ind");ind.style.width=a.offsetWidth+"px";ind.style.transform=`translateX(${a.offsetLeft}px)`}});
}
function hud(k){
  const h1=$("#hudTitle"),total=Object.keys(D.person).length;
  if(k==="overview"){
    $("#hudEyebrow").textContent="INet Lab · the whole network";
    h1.textContent=`${MS(D.months[0])} to ${MY(D.months.at(-1))}`;
    $("#hudSub").innerHTML=`Every member is a node, every track a hub, and every uploaded report a packet that reaches the core. <b>${D.active.length} active members</b> across <b>${D.trackList.length} tracks</b>. Pick a month to see the network as it was.`;
    $("#legend").innerHTML=`<span><i class="d arc"></i>white ring = share of reports uploaded</span><span><i class="d" style="--c:${COL.bad}"></i>red ring segment = missed or excused</span><span><i class="d" style="--c:#ff7eb6"></i>colour = track</span>`;
  }else{const s=D.stats[k];
    $("#hudEyebrow").textContent="INet Lab · network state";
    h1.textContent=ML(k);
    $("#hudSub").innerHTML=s.n?`<b>${s.n} members</b> reporting · <b>${s.up} reports</b> reached the core · <b>${s.new}</b> joined · <b>${s.tracks}</b> active tracks.`
      :`<b>${s.wk.length} members</b> · <b>${s.wkUp} of ${s.wkTotal}</b> weekly reports uploaded so far · the monthly report is not due yet.`;
    $("#legend").innerHTML=`<span><i class="d"></i>report uploaded</span><span><i class="d ex"></i>excused</span><span><i class="d no"></i>not uploaded</span><span><i class="d new" style="margin-inline:3px"></i>joined this month</span>${s.n?"":`<span><i class="d pe"></i>monthly report not due yet</span>`}`;
  }
  h1.classList.remove("in");void h1.offsetWidth;h1.classList.add("in");
  document.title=k==="overview"?"INet Lab Pulse":`INet Lab Pulse · ${MY(k)}`;
}
function countUp(root){if(RM)return;$$("[data-n]",root).forEach(el=>{const end=+el.dataset.n,t0=performance.now();
  const f=t=>{const q=Math.min(1,(t-t0)/1200),e=1-Math.pow(1-q,3);el.textContent=Math.round(end*e);if(q<1)requestAnimationFrame(f)};requestAnimationFrame(f)})}
let playT=null,booted=false;
const playBtn=$("#play");
function stopPlay(restore=true){if(!playT)return;clearTimeout(playT);playT=null;playBtn.textContent="▶ Play the lab's growth";if(restore){const k=cur();Net.setView(k);hud(k);markRail(k)}}
playBtn.addEventListener("click",()=>{
  if(playT){stopPlay();return}
  let i=0;playBtn.textContent="■ Stop";Net.reset();
  const step=()=>{if(i>=D.monthsM.length){playT=1;stopPlay();return}const m=D.monthsM[i++];Net.setView(m);hud(m);markRail(m);playT=setTimeout(step,2600)};
  step();
});
function route(){
  stopPlay(false);
  const k=cur(),app=$("#app");
  markRail(k);hud(k);Net.setView(k);
  app.innerHTML=k==="overview"?overview():monthView(k);
  countUp(app);
  if(booted)window.scrollTo({top:0,behavior:RM?"auto":"smooth"});
  booted=true;
}
$("#app").addEventListener("click",e=>{const b=e.target.closest("[data-sort]");if(!b)return;sortKey=b.dataset.sort;
  $$("[data-sort]").forEach(x=>x.setAttribute("aria-pressed",x===b));$("#mrows").innerHTML=memberRows()});
addEventListener("keydown",e=>{if(e.target.matches("input,textarea,select,button")||e.metaKey||e.ctrlKey||e.altKey)return;
  const d=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0;if(!d)return;const ks=keys(),n=ks.indexOf(cur())+d;if(n>=0&&n<ks.length)location.hash=ks[n]});
addEventListener("hashchange",route);
addEventListener("resize",()=>markRail(playT?null:cur()));
$("#updated").textContent=`Data up to ${MY(D.months.at(-1))}`;
buildRail();Net.init();route();
document.fonts?.ready.then(()=>markRail(cur()));
})().catch(e=>{console.error(e);
  document.querySelector("#app").innerHTML=`<div class="panel"><h3>The data did not load</h3><p class="cap">${String(e.message||e)}. If you opened index.html by double-click, the browser blocks the data files: run <b>python -m http.server</b> in this folder and open http://localhost:8000, or open the site from GitHub Pages.</p></div>`});
