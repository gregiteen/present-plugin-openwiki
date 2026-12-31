// Browser acceptance: actual host has no typed workspace route and must fail
// closed. A separate typed synthetic fixture exercises the intended UI contract.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [core,home]=process.argv.slice(2);
const {chromium}=createRequire(join(resolve(core),'package.json'))('playwright');
const {validateOperation}=await import(pathToFileURL(join(resolve(home),'scoped-bridge.mjs')));
const manifest=JSON.parse(await readFile(new URL('../plugin.json',import.meta.url),'utf8'));
const plugin={valid:true,id:'openwiki',manifest};
for(const cmd of manifest.cli.subcommands)assert.throws(()=>validateOperation(plugin,cmd.name,[]));
const sources={'/panel.js':await readFile(new URL('../ui/panel.js',import.meta.url),'utf8'),'/bridge.js':await readFile(join(resolve(home),'ui/scoped-host.js'),'utf8')};
const browser=await chromium.launch({headless:true});
try{
 const p=await browser.newPage({viewport:{width:390,height:844}});let genericCalls=0;
 await p.exposeFunction('actualRequest',async(url)=>{if(url==='/api/present-home/scope')return {scopeKey:'actual',scope:{node:{name:'fixture'},workspace:{id:'fixture'},account:'private-fixture'}};genericCalls++;throw Error('Generic output denied');});
 await p.route('https://atlas-fixture.test/**',r=>{const file=new URL(r.request().url()).pathname;
  if(file in sources)return r.fulfill({contentType:'text/javascript',body:sources[file]});
  return r.fulfill({contentType:'text/html',body:`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><openwiki-panel></openwiki-panel><script type=module>import './panel.js';import {createScopedHost} from './bridge.js';window.actual=createScopedHost({pluginId:'openwiki',selection:{node:'fixture'},request:window.actualRequest});document.querySelector('openwiki-panel').host=actual;await actual.resolve();window.ready=true;</script>`});
 });
 await p.goto('https://atlas-fixture.test/');await p.waitForFunction(()=>window.ready);await p.getByText('Scoped atlas not connected',{exact:true}).waitFor();
 assert.equal(genericCalls,0);assert.equal(await p.getByRole('button',{name:'Refresh atlas'}).isDisabled(),true);assert.equal(await p.getByRole('searchbox').count(),0);
 await p.evaluate(()=>{
  let scope={status:'resolving',key:'old'},listener,first=true;window.typedCalls=0;window.typedOld=null;
  const h={get scope(){return scope},surface:{theme:()=>({darkMode:true})},onScopeChange(fn){listener=fn;return()=>{}},async openwikiSummary(){window.typedCalls++;const old=first;first=false;if(old)await new Promise(r=>window.typedOld=r);return {coverage:'registered-workspace-title-index',state:'observed',observedAt:new Date().toISOString(),partial:false,counts:{pages:2,missingTitle:0,unreadable:0,skipped:0},titles:old?['Stale title']:['Architecture','Quick start']};}};
  document.querySelector('openwiki-panel').host=h;window.typedSelect=key=>{scope={status:'ready',key};listener();};
 });
 assert.equal(await p.evaluate(()=>typedCalls),0);await p.evaluate(()=>typedSelect('old'));await p.waitForFunction(()=>!!typedOld);
 await p.evaluate(()=>typedSelect('new'));await p.getByText('Architecture',{exact:true}).waitFor();await p.evaluate(()=>typedOld());await p.waitForTimeout(40);assert.equal(await p.getByText('Stale title',{exact:true}).count(),0);
 await p.getByRole('searchbox',{name:'Find a page'}).fill('quick');assert.equal(await p.getByText('Architecture',{exact:true}).count(),0);assert.equal(await p.getByText('Quick start',{exact:true}).count(),1);assert.equal(await p.evaluate(()=>typedCalls),2);
 assert.equal(await p.locator('openwiki-panel').getAttribute('data-theme'),'dark');
 for(const width of [390,1440]){await p.setViewportSize({width,height:844});assert.ok(await p.locator('openwiki-panel').evaluate(e=>e.scrollWidth<=e.clientWidth+2));}
 console.log(JSON.stringify({ok:true,viewports:[390,1440],actualScopedHostFailClosed:true,genericCalls,typedRouteSynthetic:true,staleScopeDiscarded:true,localTitleFilter:true}));
}finally{await browser.close()}
