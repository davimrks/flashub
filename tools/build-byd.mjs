// Original Flash Hub miniatures. No third-party geometry or textures.
// Run node tools/build-byd.mjs from the workspace root.
import * as T from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
globalThis.FileReader=class{
 readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend()})}
};
const out='apps/web/public/vehicles/byd/';
mkdirSync(out,{recursive:true});
// length, width, height, wheelbase (m), tire radius, windshield ends, roof rear, beltline, nose height, spokes
const specs={
 shark:[5.457,1.971,1.925,3.26,.399,1.24,.63,-.63,1.21,1.15,6],
 'dolphin-mini':[3.78,1.715,1.58,2.5,.307,1.21,.35,-1.08,.99,.76,5],
 dolphin:[4.125,1.77,1.57,2.7,.319,1.26,.37,-1.07,.96,.78,5],
 seal:[4.8,1.875,1.46,2.92,.343,1.06,.14,-.73,.91,.65,10],
 'yuan-plus':[4.455,1.875,1.615,2.72,.352,1.12,.39,-1.11,1.01,.865,5],
 'yuan-pro':[4.31,1.83,1.675,2.62,.344,1.16,.47,-1.21,1.02,.88,5],
 'song-plus':[4.705,1.89,1.68,2.765,.361,1.15,.42,-1.17,1.03,.876,10]
};
for(const [model,[L,W,H,B,r,base,roof,back,belt,nose,spokes]] of Object.entries(specs)){
 const truck=model==='shark',mini=model==='dolphin-mini',dolphin=model==='dolphin',seal=model==='seal',song=model==='song-plus',pro=model==='yuan-pro',suv=pro||song||model==='yuan-plus';
 const w=W/2,f=L/2-.087,rear=-L/2+.055,bottom=truck?.28:seal?.135:.18;
 const scene=new T.Group(),batches=new Map();
 function material(name,color,metalness=.25,roughness=.35,glow=0){
  const m=new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,emissive:glow?color:0,emissiveIntensity:glow});m.name=name;return m
 }
 const paint=material('BodyPaint',0xd7e2ee,.44,.24),glass=material('Glass',0x0e1e2b,.53,.135),matte=material('Trim',0x14191f,.13,.5),rubber=material('Tyres',0x0b0d10,.03,.85),chrome=material('Alloy',0xc1c9d1,.81,.21),led=material('LED',0xedfdff,.05,.17,2.4),red=material('Taillights',0xc10c14,.27,.2,.82),gun=material('Gunmetal',0x38424a,.62,.29);
 function add(g,m,x=0,y=0,z=0,rot=[0,0,0]){
  g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));g.translate(x,y,z);
  if(!batches.has(m))batches.set(m,[]);
  const geo=g.index?g.toNonIndexed():g;geo.deleteAttribute('uv');batches.get(m).push(geo)
 }
 function box(m,x,y,z,a,b,c,rad=.0,rot){add(rad?new RoundedBoxGeometry(a,b,c,1,rad):new T.BoxGeometry(a,b,c),m,x,y,z,rot)}
 function line(m,arr,width){
  const curve=new T.CatmullRomCurve3(arr.map(p=>new T.Vector3(...p)));
  add(new T.TubeGeometry(curve,arr.length*3,width,6,false),m)
 }
 // Longitudinal sections with rolled shoulders and a rounded hood.
 function loft(m,sections){
  const pts=[],indices=[],steps=32;
  for(const [i,[z,a,lo,hi,taper]] of sections.entries()){
   const h=hi-lo;
   const side=[[0,hi],[a*.62*taper,hi-.015],[a*.92*taper,hi-.04],[a*taper,hi-h*.18],[a,lo+h*.43],[a*.996,lo+h*.14],[a*.93,lo+.014],[a*.69,lo],[0,lo]];
   const loop=[...side,...side.slice(1,-1).reverse().map(([x,y])=>[-x,y])];
   const curve=new T.CatmullRomCurve3(loop.map(([x,y])=>new T.Vector3(x,y,z)),true);
   for(let j=0;j<steps;j++){
    pts.push(...curve.getPoint(j/steps).toArray());
    const a=i*steps+j,b=i*steps+(j+1)%steps;
    if(i)indices.push(a-steps,b-steps,b,a-steps,b,a);
    if(i===0||i===sections.length-1){const k=i*steps;if(j&&j<steps-1)indices.push(...(i?[k,b,a]:[k,a,b]))}
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(indices);geo.computeVertexNormals();add(geo,m)
 }
 const frontAxle=B/2+(truck?.13:0),rearAxle=frontAxle-B;
 const trunk=truck?-.71:seal?-1.83:rear+.23;
 const sill=truck?1.21:belt-.018;
 loft(paint,[[rear,w*.81,bottom+.092,belt-.05,.96],[rear+.16,w*.965,bottom+.02,belt+.032,.98],[rearAxle,w*.99,bottom,belt+.056,.98],[0,w*.972,bottom,belt+.012,.965],[base,w*.978,bottom,belt,.972],[frontAxle,w*.99,bottom,belt-.026,.958],[f-.24,w*.972,bottom+.032,nose+.094,.945],[f-.08,w*.92,bottom+.059,nose+.038,.955],[f,w*.78,bottom+.094,nose,.96]]);
 loft(glass,[[trunk,w*.858,sill-.024,sill+.067,.94],[back-.16,w*.904,sill-.028,H-.145,.864],[back,w*.91,sill-.028,H-.047,.838],[(back+roof)*.5,w*.916,sill-.028,H-.019,.84],[roof,w*.908,sill-.028,H-.074,.834],[base-.15,w*.896,sill-.031,sill+.162,.93],[base,w*.87,sill-.042,sill+.052,.962]]);
 const roofMid=(roof+back)/2;
 box(paint,0,H-.052,roofMid,w*1.44,.074,roof-back+.082,.035);
 if(!mini&&!truck)box(glass,0,H-.016,roofMid,w*1.22,.024,roof-back-.136,.01);
 box(matte,0,bottom+.033,0,W*.89,.081,L-.62,.035);
 if(truck){
  box(matte,0,belt+.069,(rear+trunk)/2,W*.855,.038,trunk-rear-.09);
  for(let j=-6;j<=6;j++)box(rubber,j*.12,belt+.094,(rear+trunk)/2,.01,.016,trunk-rear-.12)
 }
 box(red,0,belt-.127,rear-.02,W*.819,.04,.045,.014);
 box(matte,0,bottom+.101,rear-.019,W*.85,.168,.055,.025);
 box(matte,0,bottom+.129,f+.02,W*.82,.177,.084,.034);
 for(const s of [-1,1]){
  const points=a=>a.map(([x,y,z])=>[x*s,y,z]);
  line(paint,points([[.855*w,sill,base],[.806*w,(H+belt)*.5,(base+roof)/2],[.734*w,H-.047,roof],[.73*w,H-.018,roofMid],[.731*w,H-.04,back],[.865*w,sill,trunk]]),truck?.052:.038);
  line(matte,points([[w*.918,sill,-.2],[w*.901,sill+.22,-.23],[w*.742,H-.044,-.32]]),.048);
  line(chrome,points([[.881*w,sill+.02,trunk],[.913*w,sill+.01,-.39],[.907*w,sill,base]]),.011);
  if(suv||truck)box(gun,s*.672*w,H-.004,roofMid,.047,.039,roof-back+.15,.018);
  if(truck)box(paint,s*w*.918,belt+.066,(rear+trunk)/2,.128,.102,trunk-rear,.032);
  else if(!seal&&s===1)box(paint,0,H-.105,back-.222,1.41,.04,.24,.019);
  for(const z of [-.79,.049])box(seal?paint:chrome,s*w*.976,belt-.148,z,.038,.042,.174,.018);
  for(const z of [-.16,base-.2,trunk+.1])line(gun,points([[.973*w,bottom+.12,z],[.984*w,.54,z],[.97*w,belt-.07,z-.045]]),.005);
  line(paint,points([[w*.752,nose-.022,f],[w*.724,nose+.09,f-.26],[w*.624,belt-.016,base+.035]]),.012);
  box(matte,s*w*.994,bottom+.045,0,.081,.104,B-2*r,.028);
  box(matte,s*w*.949,belt+.093,base-.26,.212,.056,.09,.027);
  box(paint,s*w*1.079,belt+.142,base-.26,.244,.131,.176,.055);
  box(led,s*w*1.089,belt+.129,base-.168,.14,.015,.009);
  box(red,s*w*.714,belt-.15,rear-.022,.26,.073,.046,.018);
  for(const z of [frontAxle,rearAxle]){
   const cx=w-.063,cy=r;
   const disc=(mat,x,R,d)=>add(new T.CylinderGeometry(R,R,d,32),mat,s*x,cy,z,[0,0,Math.PI/2]);
   disc(rubber,cx,r,.21);disc(gun,w+.047,r*.698,.018);disc(matte,w+.063,r*.612,.015);disc(chrome,w+.076,r*.183,.024);
   for(let j=0;j<spokes;j++){
    const angle=j*2*Math.PI/spokes;
    box(chrome,s*(w+.08),cy+Math.cos(angle)*r*.397,z+Math.sin(angle)*r*.397,.018,r*.536,r*(spokes===5?.17:.087),0,[angle+.145,0,0]);
   }
   const arch=Array.from({length:15},(_,i)=>{const a=(i/14*1.24-.12)*Math.PI;return [w+.016,r+Math.sin(a)*(r+.048),z+Math.cos(a)*(r+.05)]});
   line(truck||suv?matte:paint,points(arch),truck?.065:.042);
  }
 }
 // Fascia and lamps in the local coordinates of each body.
 const y=nose-.104;
 if(truck){
  box(matte,0,.788,f+.015,W*.94,.65,.113,.055);
  for(let j=-11;j<=11;j++)box(gun,j*.053,.793,f+.078,.021,.504,.012);
  box(led,0,nose-.04,f+.081,W*.91,.041,.009);
  box(gun,0,.423,f+.019,W*.98,.184,.13,.045);
  box(chrome,0,.301,f+.016,1.19,.088,.121,.028)
 }else if(song){
  for(let j=0;j<6;j++)box(j%2?gun:matte,0,.311+j*.046,f+.047,1.41-j*.073,.032,.029,.012)
 }else if(!seal){
  box(pro||mini?matte:dolphin?glass:chrome,0,y,f+.017,1.51,mini?.043:.097,.051,.021)
 }
 for(const s of [-1,1]){
  const strip=(m,arr,d)=>line(m,arr.map(([x,b,z])=>[s*x*w,y+b,f+z]),d);
  if(truck){
   box(rubber,s*.768,.821,f+.064,.298,.48,.039,.018);
   for(const h of [.72,.913])box(chrome,s*.763,h,f+.085,.158,.128,.018,.007);
   box(led,s*.902,.852,f+.08,.039,.53,.01);
   box(led,s*.804,.596,f+.082,.231,.04,.01);
   box(matte,s*.759,.433,f+.082,.239,.082,.01);
   box(led,s*.759,.433,f+.087,.16,.026,.006)
  }else{
   const eye=seal?[[.41,-.045,.041],[.735,.014,.024],[.911,.099,-.104],[.943,.157,-.235]]:
    mini?[[.409,-.05,.022],[.715,.018,.021],[.916,.10,-.145]]:
    pro?[[.363,0,.036],[.702,-.022,.023],[.924,.067,-.163]]:
    dolphin?[[.352,.011,.048],[.721,.012,.021],[.942,.07,-.182]]:
    [[.38,0,.04],[.763,.022,.021],[.944,.086,-.165]];
   strip(glass,eye,mini?.059:.048);
   strip(led,eye.map(([x,b,z])=>[x,b+.026,z+.046]),.012);
   for(let j=0;j<(pro?3:2);j++)box(chrome,s*w*(.556+j*.102),y-.015,f+.073,.064,.031,.013,.005);
   if(seal){
    for(let j=0;j<4;j++)strip(led,[[.556+j*.042,-.202-j*.019,.078],[.752,-.164-j*.035,.062],[.877,-.12-j*.033,-.029]],.008)
   }else{
    box(matte,s*w*.794,y-.235,f+.018,mini?.149:.18,pro?.296:.227,.092,.043,[0,0,s*(mini?-.215:.23)]);
    if(pro||mini)box(led,s*w*.794,y-.216,f+.066,.019,.139,.009,0,[0,0,s*(mini?-.215:.23)]);
    if(dolphin)strip(chrome,[[.31,-.188,.043],[.681,-.287,.045],[.836,-.132,.048]],.011)
   }
  }
 }
 // Raised lettering. No logo texture is fetched at runtime.
 const badgeY=truck?.801:seal?y+.039:y,unit=truck?.161:.043;
 box(matte,0,badgeY,f+.078,unit*5.12,unit*1.39,.014,.006);
 const strokes=[
 [[-2.22,-.5],[-2.22,.5],[-1.35,.5],[-1.13,.27],[-1.35,0],[-2.22,0]],
 [[-1.35,0],[-1.12,-.28],[-1.35,-.5],[-2.22,-.5]],
 [[-.59,.5],[0,.02],[.59,.5]],[[0,.02],[0,-.5]],
 [[1,-.5],[1,.5],[1.86,.5],[2.21,.24],[2.21,-.24],[1.86,-.5],[1,-.5]]
 ];
 for(const seq of strokes)for(let i=1;i<seq.length;i++){
  const [x1,y1]=seq[i-1],[x2,y2]=seq[i];
  box(chrome,unit*(x1+x2)/2,badgeY+unit*(y1+y2)/2,f+.089,unit*(Math.hypot(x2-x1,y2-y1)+.09),unit*.165,.009,0,[0,0,Math.atan2(y2-y1,x2-x1)])
 }
 for(const [m,geos] of batches){
  const geometry=mergeVertices(mergeGeometries(geos));
  assert(geometry.attributes.position.array.every(Number.isFinite));
  scene.add(new T.Mesh(geometry,m))
 }
 scene.name='Flash Hub '+model;
 scene.userData={type:'Original approximation',dimensions:[L,W,H],wheelbase:B};
 const data=await new GLTFExporter().parseAsync(scene,{binary:true});
 assert(data.byteLength<12000000);
 writeFileSync(out+model+'.glb',new Uint8Array(data));
 console.log(model,data.byteLength,'bytes')
}
