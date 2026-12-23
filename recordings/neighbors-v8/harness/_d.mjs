import { launch, open, reset } from './util.mjs';
const b=await launch();const p=await open(b,{w:320,h:640,theme:'light',mobile:true,scale:1});
await reset(p);await p.evaluate(()=>window.__field.select('opensight'));await p.waitForTimeout(2200);
console.log(JSON.stringify(await p.evaluate(()=>{const e=[...document.querySelectorAll('#labels .wl')].find(e=>e.textContent.trim()==='OpenSight');const g=document.createRange();g.selectNodeContents(e);const r=g.getBoundingClientRect();return{r:[r.left,r.top,r.right,r.bottom],held:window.__field.heldPoints(),lead:window.__field.stats.leads}})));
await b.close();
