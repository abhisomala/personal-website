const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

// A DOM-free flow check: URL validation, context boundaries, rewind, reset and page navigation.
function harness(query = '') {
  const nodes = new Map();
  function element(id) {
    if (!nodes.has(id)) nodes.set(id, {id, textContent:'', innerHTML:'ready', style:{}, dataset:{}, hidden:false, disabled:false, attributes:{}, listeners:{}, classList:{toggle(){}}, setAttribute(key,value){this.attributes[key]=value;}, removeAttribute(key){delete this.attributes[key];}, addEventListener(key,value){this.listeners[key]=value;}, focus(){this.focused=true;}, querySelector(){return element(`${id}-heading`);}});
    return nodes.get(id);
  }
  const pages = ['rehearsal','work','facts','about'].map(element);
  const links = [1,2,3,4].map(number => Object.assign(element(`step-${number}`), {dataset:{step:String(number)}}));
  const location = {href:`http://localhost/prototypes/opensight/${query}`, search:query, hash:''};
  const context = vm.createContext({
    document:{getElementById:element, querySelectorAll:selector => selector === '.page' ? pages : selector.includes('step-nav') ? links : [], querySelector:selector => element(selector.match(/id="([^"]+)"/)?.[1] || 'missing')},
    window:{addEventListener(){},scrollTo(){}}, CSS:{escape:String}, URL, URLSearchParams, location,
    matchMedia:() => ({matches:true,addEventListener(){}}), history:{replaceState(_state,_title,url){location.href=String(url);}}
  });
  vm.runInContext(readFileSync(path.join(__dirname,'rehearsal.js'),'utf8'), context);
  return {element, links, run:code => vm.runInContext(code,context), context};
}

const app = harness();
const get = id => app.element(id);
assert.equal(get('memory-topic').textContent,'Not set yet');
assert.equal(get('previous').disabled,true);
app.run('setStep(1)');
assert.match(get('memory-topic').textContent,/Omega-3/);
assert.equal(get('memory-budget').textContent,'—');
assert.match(get('action-content').innerHTML,/Research results/);
app.run('setStep(2)');
assert.equal(get('memory-budget').textContent,'Under $30');
assert.equal(get('memory-page').textContent,'None');
assert.equal(app.links[1].attributes['aria-current'],'step');
app.run('setStep(3)');
assert.equal(get('memory-page').textContent,'Example capsules · A');
app.run('setStep(4)');
assert.match(get('action-content').innerHTML,/fish oil, gelatin, glycerin and water/);
get('previous').listeners.click({detail:0});
assert.match(get('action-content').innerHTML,/Sample product page/);
get('reset').listeners.click();
assert.equal(get('memory-topic').textContent,'Not set yet');
assert.equal(get('advance').focused,true);
assert.equal(get('reset').disabled,true);
for (const query of ['?step=-1','?step=99','?step=NaN','?step=2.2','?step=%3Cscript%3E']) {
  assert.equal(harness(query).element('memory-topic').textContent,'Not set yet');
}
assert.equal(harness('?step=3').element('memory-page').textContent,'Example capsules · A');
app.context.location.hash='#facts';
app.run('showPage()');
assert.equal(get('rehearsal').hidden,true);
assert.equal(get('facts').hidden,false);
assert.equal(get('facts-heading').focused,true);
console.log('PASS: context boundaries, full flow, rewind/reset, invalid/deep links and direct facts navigation');
