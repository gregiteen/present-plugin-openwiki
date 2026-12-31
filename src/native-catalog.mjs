import fs from 'node:fs';
import path from 'node:path';
import {readProjects} from './refresh.mjs';

const LIMITS=Object.freeze({pages:64,entries:384,depth:8,headerBytes:8192});
const empty=state=>({coverage:'registered-workspace-title-index',state,observedAt:null,partial:false,counts:null,titles:[]});
const validTitle=s=>typeof s==='string'&&s.trim()&&!/[\u0000-\u001f\u007f]/u.test(s);
function readTitle(file){
 const fd=fs.openSync(file,fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW??0));
 try {
  const stat=fs.fstatSync(fd);if(!stat.isFile())throw Error('not a page');
  const buf=Buffer.alloc(LIMITS.headerBytes),n=fs.readSync(fd,buf,0,buf.length,0);
  const text=buf.subarray(0,n).toString('utf8');
  const front=text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  const candidate=front?.[1].match(/^title:\s*([^\r\n]+)$/m)?.[1]?.trim().replace(/^(['"])(.*)\1$/,'$2')||text.match(/^#\s+([^\r\n]+)$/m)?.[1]?.trim();
  return validTitle(candidate)?candidate.slice(0,144):null;
 } finally {fs.closeSync(fd);}
}

/** Direct owner read. A future typed host must supply the verified local project
 * cwd from the signed scope, never the caller's arbitrary path or a remote cwd. */
export function nativeWikiCatalog({cwd=process.cwd(),read=readProjects,now=()=>new Date()}={}){
 let root;
 try {
  root=fs.realpathSync(cwd);
  const selected=read().find(p=>typeof p.root==='string'&&!p.excluded&&path.resolve(p.root)===path.resolve(cwd));
  if(!selected||fs.lstatSync(selected.root).isSymbolicLink()||fs.realpathSync(selected.root)!==root)return empty('unavailable');
 }catch{return empty('unavailable');}
 const wiki=path.join(root,'openwiki');
 try {
  const stat=fs.lstatSync(wiki,{throwIfNoEntry:false});
  if(!stat)return empty('no-wiki');
  if(stat.isSymbolicLink()||!stat.isDirectory()||fs.realpathSync(wiki)!==wiki)return empty('unavailable');
 }catch{return empty('unavailable');}
 const titles=[],counts={pages:0,missingTitle:0,unreadable:0,skipped:0};
 const queue=[{dir:wiki,depth:0}];let entries=0,partial=false;
 while(queue.length&&entries<LIMITS.entries&&counts.pages<LIMITS.pages){
  const {dir,depth}=queue.shift();let handle;
  try{
   if(fs.lstatSync(dir).isSymbolicLink()||!fs.realpathSync(dir).startsWith(wiki+path.sep)&&dir!==wiki){counts.skipped++;partial=true;continue;}
   handle=fs.opendirSync(dir);
   let ent;
   while(entries<LIMITS.entries&&counts.pages<LIMITS.pages&&(ent=handle.readSync())!==null){
    entries++;
    if(ent.name.startsWith('.'))continue;
    const full=path.join(dir,ent.name);
    if(ent.isSymbolicLink()){counts.skipped++;partial=true;continue;}
    if(ent.isDirectory()){if(depth<LIMITS.depth)queue.push({dir:full,depth:depth+1});else{counts.skipped++;partial=true;}continue;}
    if(!ent.isFile()||!ent.name.endsWith('.md'))continue;
    counts.pages++;
    try{
     const actual=fs.realpathSync(full);
     if(actual!==full||!actual.startsWith(wiki+path.sep))throw Error('out of scope');
     const title=readTitle(full);
     if(title)titles.push(title);else counts.missingTitle++;
    }catch{counts.unreadable++;partial=true;}
   }
   if(entries>=LIMITS.entries||counts.pages>=LIMITS.pages)partial=true;
  }catch{counts.unreadable++;partial=true;}
  finally{handle?.closeSync();}
 }
 if(queue.length)partial=true;
 titles.sort((a,b)=>a.localeCompare(b));
 return {coverage:'registered-workspace-title-index',state:'observed',observedAt:now().toISOString(),partial,counts,titles};
}
