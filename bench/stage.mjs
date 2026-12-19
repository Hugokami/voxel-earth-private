import {files,read,build} from './runtime.mjs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {once} from 'node:events';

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
console.log({root,build,count:files.size});
