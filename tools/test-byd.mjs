import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {Box3,Vector3} from 'three';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
for(const [brand,models] of Object.entries({gwm:['ora-03','ora-5','haval-h6'],volvo:['ex30'],tesla:['model-3'],renault:['kwid-e-tech'],byd:['dolphin','dolphin-mini','seal','shark','song-plus','yuan-plus','yuan-pro']})) for(const model of models){
 const file=await readFile('apps/web/public/vehicles/'+brand+'/'+model+'.glb');
 const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
 const size=new Box3().setFromObject(scene).getSize(new Vector3());
 let windows=false;
 let changed=0;
 scene.traverse(o=>{
  if(!o.isMesh)return;
  assert(o.geometry.attributes.position.array.every(Number.isFinite));
  if(o.material.name==='Windows')windows=o.material.transparent&&o.material.opacity<1;
  const original=o.material.color.getHex();
  if(o.material.name==='BodyPaint'){changed++;o.material.color.set('#d11372')}
  assert.equal(o.material.color.getHex(),o.material.name==='BodyPaint'?0xd11372:original);
 });
 assert(windows);assert.equal(changed,1);
 assert(size.x>1.6&&size.x<2.6&&size.y>1.4&&size.y<2.1&&size.z>3.7&&size.z<5.6);
 console.log(model,scene.children[0].children.length,size.toArray().map(n=>n.toFixed(2)))
}
