import { launch, open, reset } from './util.mjs';
const shots = process.argv.includes('--shots');
const IDS = ['opensight','nomic','stealth-edtech','serenade','algae','wildfire'];
const ONLY=process.argv.find(a=>a.startsWith('--w='));const SZ0 = [[320,640,true,1,'320'],[360,780,true,1,'360'],[390,844,true,1,'390'],[412,915,true,1,'412'],[844,390,true,1,'land']];
const SZ = ONLY?SZ0.filter(z=>z[4]===ONLY.slice(4)):SZ0;
const b = await launch(); let bad = 0;
for (const theme of ['light','dark']) for (const [w,h,m,s,tag] of SZ) {
  const p = await open(b,{w,h,theme,mobile:m,scale:s});
  for (const id of IDS) {
    await reset(p);
    await p.evaluate((id)=>window.__field.select(id), id);
    await p.waitForTimeout(2200);
    const r = await p.evaluate(()=>{
      const inter=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
      const vis=(el)=>{try{return el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&el.getBoundingClientRect().width>0}catch{return false}};
      const op=(e)=>{let o=1;for(let n=e;n;n=n.parentElement)o*=parseFloat(getComputedStyle(n).opacity);return o};
      const labs=[...document.querySelectorAll('#labels .wl, #labels .xl')].filter(e=>vis(e)&&op(e)>.5&&e.textContent.trim()).map(e=>{const g=document.createRange();g.selectNodeContents(e);return{n:e.textContent.trim().slice(0,14),r:g.getBoundingClientRect()}});
      const chips=[...document.querySelectorAll('#labels .chip')].filter(e=>vis(e)&&op(e)>.5).map(e=>({n:e.textContent.trim(),r:e.getBoundingClientRect()}));
      const f=window.__field, cr=document.querySelector('#field').getBoundingClientRect();
      const marks=f.bridges.map(n=>f.pointAt(n.bi)).map(q=>[q[0]+cr.left,q[1]+cr.top]);
      const out=[];
      for(const l of labs){for(const c of chips){const a=inter(l.r,c.r);if(a>2)out.push(`label ${l.n} x chip ${c.n} ${a.toFixed(0)}`)}
        for(const [x,y] of marks){const a=inter(l.r,{left:x-6,right:x+6,top:y-6,bottom:y+6});if(a>8&&x>0&&y>0&&x<innerWidth&&y<innerHeight)out.push(`label ${l.n} covers mark ${x.toFixed(0)},${y.toFixed(0)}`)}}
      const edge=chips.filter(c=>c.r.right>innerWidth||c.r.left<0).map(c=>'chip offscreen '+c.n);
      const lo=labs.filter(l=>l.r.right>innerWidth||l.r.left<0).map(l=>'label offscreen '+l.n);
      return out.concat(edge,lo);
    });
    if (r.length) { bad += r.length; console.log(theme,tag,id,r.join(' | ')); }
    if (shots && (tag==='320'||tag==='390')) await p.screenshot({path:`/tmp/claude-1001/s/956890929940/scratchpad/${theme}-${tag}-${id}.png`});
  }
  await p.context().close();
}
await b.close(); console.log('total issues', bad);
