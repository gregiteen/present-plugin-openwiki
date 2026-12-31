import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {nativeWikiCatalog} from '../src/native-catalog.mjs';
test('reads bounded headers only in the exact registered non-excluded checkout',t=>{
 const base=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'wiki-native-')));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const root=path.join(base,'project'),wiki=path.join(root,'openwiki'),other=path.join(base,'other');
 fs.mkdirSync(wiki,{recursive:true});fs.mkdirSync(other);
 fs.writeFileSync(path.join(wiki,'good.md'),'---\ntitle: "Welcome to Atlas"\n---\nPRIVATE BODY NEVER EXPOSED\n');
 fs.writeFileSync(path.join(wiki,'untitled.md'),'body without heading');
 fs.writeFileSync(path.join(other,'outside.md'),'# OUTSIDE SECRET');
 fs.symlinkSync(path.join(other,'outside.md'),path.join(wiki,'symlink.md'));
 fs.symlinkSync(other,path.join(wiki,'other'));
 const read=()=>[{root,excluded:false},{root:other,excluded:false}],d=nativeWikiCatalog({cwd:root,read});
 assert.equal(d.state,'observed');assert.deepEqual(d.titles,['Welcome to Atlas']);
 assert.deepEqual(d.counts,{pages:2,missingTitle:1,unreadable:0,skipped:2});assert.equal(d.partial,true);
 assert.doesNotMatch(JSON.stringify(d),/PRIVATE BODY|OUTSIDE SECRET|untitled\.md|wiki-native-/);
 for(const cwd of [base,wiki])assert.equal(nativeWikiCatalog({cwd,read}).state,'unavailable');
 assert.equal(nativeWikiCatalog({cwd:root,read:()=>[{root,excluded:true}]}).state,'unavailable');
 assert.equal(nativeWikiCatalog({cwd:other,read}).state,'no-wiki');
 fs.symlinkSync(wiki,path.join(other,'openwiki'));
 assert.equal(nativeWikiCatalog({cwd:other,read}).state,'unavailable');
});
test('bound catalog enumeration; no fabricated complete count beyond cap',t=>{
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'wiki-native-limit-')));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const wiki=path.join(root,'openwiki');fs.mkdirSync(wiki);
 for(let i=0;i<90;i++)fs.writeFileSync(path.join(wiki,i+'.md'),'# Title '+i);
 const d=nativeWikiCatalog({cwd:root,read:()=>[{root}]});assert.equal(d.counts.pages,64);assert.equal(d.titles.length,64);assert.equal(d.partial,true);
});
test('native atlas opts out of all generic reads until the typed scope route exists',async()=>{
 const m=JSON.parse(await readFile(new URL('../plugin.json',import.meta.url),'utf8'));
 assert.deepEqual(m.native_home_reads,[]);assert.equal(m.ui.elements[0].props.host.required,true);
 const op=m.cli.subcommands.find(c=>c.name==='home-catalog');assert.equal(op.terminal_only,true);assert.deepEqual(op.args,[]);
});
