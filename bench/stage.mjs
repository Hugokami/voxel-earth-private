import {files,read,build} from './runtime.mjs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,copyFileSync,lstatSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

const root=mkdtempSync(join(tmpdir(),'voxel-release-'));
for(const path of files.keys()){
  const out=join(root,path);
  mkdirSync(dirname(out),{recursive:true});
  writeFileSync(out,read(path),{flag:'wx'});
}
const server=createServer((req,res)=>{
  if(!files.has(req.url)){res.writeHead(404).end();return;}
  res.end(readFileSync(join(root,req.url)));
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
try{
  for(const [path,expected] of files){
    const response=await fetch('http://127.0.0.1:'+server.address().port+path);
    if(!response.ok||createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex')!==expected.sha256)
      throw Error('Bad staged file '+path);
  }
}finally{server.close();}
if(process.argv.includes('--linked')){
  mkdirSync(join(root,'.vercel'));
  copyFileSync(new URL('../.vercel/project.json',import.meta.url),join(root,'.vercel/project.json'));
}
let accountBundle;
if(process.argv.includes('--account-bundle')){
  // Server and build inputs travel beside the runtime, never in the browser manifest or public/.
  const allowlist=['api/account.mjs','bench/runtime.mjs','bench/vercel-build.mjs','package.json','package-lock.json','vercel.json'];
  const receipt=createHash('sha256');
  for(const name of allowlist){
    const parts=name.split('/');
    let source=new URL('../',import.meta.url);
    for(let i=0;i<parts.length;i++){
      const last=i===parts.length-1;
      source=new URL(parts[i]+(last?'':'/'),source);
      const stat=lstatSync(fileURLToPath(source));
      if(stat.isSymbolicLink()||(last?!stat.isFile():!stat.isDirectory()))throw Error('Unexpected account source '+name);
    }
    const data=readFileSync(source);
    const dest=join(root,name);
    mkdirSync(dirname(dest),{recursive:true});
    writeFileSync(dest,data,{flag:'wx'});
    const expected=createHash('sha256').update(data).digest('hex');
    if(createHash('sha256').update(readFileSync(dest)).digest('hex')!==expected)throw Error('Bad account staged file '+name);
    receipt.update(name+'\0'+expected);
  }
  accountBundle={build:receipt.digest('hex'),paths:allowlist};
}

console.log({root,build,count:files.size,...(accountBundle?{accountBundle}:{})});
