import {files,read,build} from './runtime.mjs';
import {createHash} from 'node:crypto';
import {lstatSync,mkdirSync,readdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {join,basename} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const output=join(root,'public');
const rootFiles=new Set(['index.html','challenge.css','launcher.css','garage-inspector.css','travel.css','survival.css','tactical-ui.css','br-hud-top.css','br-hud-combat-shelf.css','car-arena-hud.css','race-hud-dashboard.css','creative-mode-hud.css',
  'favicon.ico','manifest.webmanifest']);
const requiredNotices=new Set(['/assets/audio/CREDITS.txt','/assets/fonts/OFL.txt','/assets/models/operator-credits.txt','/assets/models/weapon-art-provenance.md',
  '/assets/creatures/CREDITS.md','/assets/three-r160/LICENSE']);
const assetTypes=/\.(?:js|mjs|wasm|glb|bin\.gz|mp3|ogg|wav|png|jpe?g|svg|webp|avif|ttf|woff2?)$/i;
const safeSegment=/^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const noTooling=/^(?:node_modules|bench|docs|scripts|tests?|tools)$/i;
const reservedWindows=/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i;
const hash=data=>createHash('sha256').update(data).digest('hex');

function validatePath(path){
  if(!path.startsWith('/'))throw Error('Invalid manifest path: '+path);
  const segments=path.slice(1).split('/');
  if(segments.some(s=>!safeSegment.test(s)||noTooling.test(s)||reservedWindows.test(s)||s.endsWith('.')))
    throw Error('Unsafe manifest path: '+path);
  if(segments.length===1&&rootFiles.has(segments[0]))return segments;
  if(segments[0]==='js'&&/\.m?js$/i.test(path))return segments;
  if(segments[0]==='assets'&&(assetTypes.test(path)||requiredNotices.has(path)))return segments;
  throw Error('Non-runtime manifest path: '+path);
}

// Check each physical source component and case-folded destination before
// creating anything. No symlink, URL normalization, or directory leaf is read.
const entries=[],seen=new Set(),directories=new Set();
for(const [path,expected] of [...files].sort()){
  const segments=validatePath(path),folded=path.toLowerCase();
  if(seen.has(folded))throw Error('Case-insensitive runtime collision: '+path);
  seen.add(folded);
  let source=root;
  for(let i=0;i<segments.length;i++){
    source=join(source,segments[i]);
    const st=lstatSync(source),last=i===segments.length-1;
    if(st.isSymbolicLink()||(last?!st.isFile():!st.isDirectory())||basename(realpathSync(source))!==segments[i])
      throw Error('Unexpected runtime source: '+path);
    if(!last)directories.add('/'+segments.slice(0,i+1).join('/'));
  }
  entries.push({path,expected,segments});
}

// Vercel uses a fresh checkout. Fail closed if this name is already occupied,
// even by an empty directory, junction or output from a prior local build.
// This script never recursively deletes, reuses, or overwrites anything.
try{mkdirSync(output);}catch(error){
  if(error.code==='EEXIST')throw Error('public already exists; use a fresh checkout. Nothing was replaced.');
  throw error;
}
for(const {path,segments,expected} of entries){
  let parent=output;
  for(const name of segments.slice(0,-1)){
    parent=join(parent,name);
    try{mkdirSync(parent);}catch(error){if(error.code!=='EEXIST')throw error;}
    const st=lstatSync(parent);
    if(st.isSymbolicLink()||!st.isDirectory())throw Error('Unexpected output directory: '+path);
  }
  const data=read(path);
  if(data.length!==expected.size||hash(data)!==expected.sha256)throw Error('Runtime changed during staging: '+path);
  writeFileSync(join(parent,segments.at(-1)),data,{flag:'wx'});
}

const staged=new Map();
function verify(path,relative=''){
  const st=lstatSync(path);
  if(st.isSymbolicLink())throw Error('Unexpected linked public entry: '+relative);
  if(st.isDirectory()){
    if(relative&&!directories.has(relative))throw Error('Unexpected public directory: '+relative);
    for(const name of readdirSync(path))verify(join(path,name),relative+'/'+name);
    return;
  }
  const expected=files.get(relative);
  if(!st.isFile()||!expected||st.size!==expected.size)throw Error('Unexpected public file: '+relative);
  const digest=hash(readFileSync(path));
  if(digest!==expected.sha256)throw Error('Invalid staged bytes: '+relative);
  staged.set(relative,digest);
}
verify(output);
const digest=createHash('sha256');
for(const [path,sha] of [...staged].sort())digest.update(path+'\0'+sha);
if(staged.size!==files.size||digest.digest('hex')!==build)throw Error('Public does not match the verified runtime manifest');
console.log(JSON.stringify({outputDirectory:'public',build,count:staged.size}));
