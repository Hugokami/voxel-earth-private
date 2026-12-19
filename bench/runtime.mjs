import {readdirSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const root=new URL('../',import.meta.url);
export const files=new Map();
function add(path){
  const url=new URL(path,root);
  const data=readFileSync(url);
  files.set('/'+path,{size:data.length,sha256:createHash('sha256').update(data).digest('hex')});
}
function walk(path){
  for(const entry of readdirSync(new URL(path,root),{withFileTypes:true})){
    if(entry.name.startsWith('.')||entry.isSymbolicLink())continue;
    const child=path+entry.name;
    if(entry.isDirectory())walk(child+'/');
    else if(entry.isFile()&&!/\.test\.|\.map$/.test(child))add(child);
  }
}
for(const path of ['index.html','challenge.css','launcher.css','garage-inspector.css','travel.css','survival.css','tactical-ui.css','br-hud-top.css','br-hud-combat-shelf.css','car-arena-hud.css','race-hud-dashboard.css','creative-mode-hud.css','favicon.ico','manifest.webmanifest'])add(path);
walk('js/');walk('assets/');
export function read(path){
  if(!files.has(path))throw Error('Outside runtime manifest');
  return readFileSync(new URL(path.slice(1),root));
}
const digest=createHash('sha256');
for(const [name,entry] of [...files].sort()){
  digest.update(name+'\0'+entry.sha256);
  if(!/\.(html|css)$|^\/js\/.*\.js$/.test(name))continue;
  const source=read(name).toString();
  for(const [,ref] of source.matchAll(/(?:from\s*|import\s*|(?:src|href)=|url\(|new URL\(\s*)["']?((?:\.\.?\/|\/?assets\/)[^"'\s)]+)["')]/g)){
    if(ref.includes('$')||ref.endsWith('/'))continue;
    const target=new URL(ref,'http://local'+name).pathname;
    if(!files.has(target))throw Error(name+' missing '+target);
  }
}
export const build=digest.digest('hex');
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify({build,files:Object.fromEntries(files)},null,2));
