import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const source=process.argv[2];
const known='57dcbb4807ae0bb673b0cb122022b1f2818d0351a7b420365a969d0f0cd28b96';
if(!source)throw Error('Supply the official SportsCar2.obj');
const bytes=readFileSync(source);
if(createHash('sha256').update(bytes).digest('hex')!==known)throw Error('Donor source SHA-256 mismatch');
const object='SportsCar2_FrontLeftWheel_Cylinder.017',v=[],n=[],positions=[],normals=[],triangles=[];
const vmap=new Map(),nmap=new Map();
let model,mat;
function retain(raw,map,output,i){
  if(map.has(i))return map.get(i);
  map.set(i,output.length);output.push(raw[i]);return output.length-1;
}
for(const line of bytes.toString().split(/\r?\n/)){
  const [tag,...args]=line.trim().split(/\s+/);
  if(tag==='v')v.push(args.map(Number));
  if(tag==='vn')n.push(args.map(Number));
  if(tag==='o')model=args[0];
  if(tag==='usemtl')mat=args[0];
  if(tag==='f'&&model===object){
    const terms=args.map(s=>{
      const [a,,b]=s.split('/').map(Number);
      return [retain(v,vmap,positions,a-1),retain(n,nmap,normals,b-1)];
    });
    for(let i=1;i<terms.length-1;i++)triangles.push([mat==='Black'?0:1,...terms[0],...terms[i],...terms[i+1]]);
  }
}
if(triangles.length!==420||positions.length!==212)throw Error('Donor wheel structure changed');
const file={source:'SportsCar2.obj',sha256:known,object,positions,normals,triangles};
writeFileSync(new URL('./phantom-wheel-cc0.json',import.meta.url),JSON.stringify(file)+'\n');
