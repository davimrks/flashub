import {variant,fallbackCar} from './vehicle';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function garageScene(host:HTMLElement,buttons:HTMLButtonElement[],initial:string,vehicle=fallbackCar,actual?:T.Group){
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(36,1,.1,100);
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
 renderer.domElement.setAttribute('aria-hidden','true');
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=.95;
 const env=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
 // Large softboxes form continuous reflections across the clearcoat and glass.
 for(const d of [-1,1]){
  const softbox=new T.Mesh(new T.PlaneGeometry(1.05,7),new T.MeshBasicMaterial({color:new T.Color(5.8,6.1,6.4),side:T.DoubleSide}));
  softbox.position.set(d*3,3.6,1.8);softbox.lookAt(0,0,0);softbox.rotateZ(d*.41);env.add(softbox);
 }
 const reflection=pmrem.fromScene(env,.025);
 scene.environment=reflection.texture;scene.environmentIntensity=.72;
 env.dispose();pmrem.dispose();
 scene.background=new T.Color('#152124');
 host.prepend(renderer.domElement);
 const room=new T.Group();scene.add(room);
 const mat=(color:string,metalness=.16)=>new T.MeshStandardMaterial({color,metalness,roughness:.42});
 const neon=new T.MeshBasicMaterial({color:initial}),led=new T.MeshBasicMaterial({color:'#e0fcff'});
 const floor=mat('#222a30'),wall=mat('#233039'),steel=mat('#67818b'),black=mat('#0b1016'),rubber=mat('#12171b'),glass=mat('#0e1c23',.68),gold=mat('#ffb745',.35),paint=mat(vehicle.color,.35);
 function mesh(geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,parent=room){
  const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj;
 }
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,r=0,g=room)=>mesh(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z,g);
 const cyl=(x:number,y:number,z:number,rt:number,rb:number,h:number,m:T.Material,g=room)=>mesh(new T.CylinderGeometry(rt,rb,h,32),m,x,y,z,g);
 function tube(points:number[][],r:number,m:T.Material,g=room){
  const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
  return mesh(new T.TubeGeometry(curve,38,r,8,false),m,0,0,0,g);
 }
 scene.add(new T.HemisphereLight(0xdff5ff,0x8497a9,1.65));
 const sun=new T.DirectionalLight(0xfff8ef,2.45);sun.position.set(3,8,6);scene.add(sun);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;
 renderer.shadowMap.needsUpdate=true;
 sun.castShadow=true;
 sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.2,far:20});
 sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.normalBias=.022;sun.shadow.bias=-.00025;sun.shadow.radius=3;sun.shadow.intensity=.64;
 paint.roughness=.18;paint.metalness=.65;glass.roughness=.13;glass.envMapIntensity=1.45;
 floor.roughness=.34;floor.metalness=.23;
 const rim=new T.DirectionalLight(0x98cdff,2);rim.position.set(-4,4,-6);scene.add(rim);
 const accent=new T.PointLight(initial,6,6);accent.position.set(0,2,-2);room.add(accent);
 // Workshop floor and floating plinth
 box(0,-.23,0,9.7,.44,6.8,black,.12);
 
 for(let i=0;i<8;i++)for(let j=0;j<6;j++)box((i-3.5)*1.2,0,(j-2.5)*1.12,1.188,.06,1.107,floor);
 for(const x of [-1.68,1.68])box(x,.036,.4,.046,.012,6,steel);
 for(let i=0;i<9;i++)box(-3.12,.038,-.8+i*.35,.56,.012,.13,neon).rotation.y=-.45;
 for(const x of [-4.7,4.7])box(x,1.65,-3.17,.22,3.3,.28,black);
 box(0,1.64,-3.2,9.5,3.25,.2,wall);
 for(let i=0;i<19;i++)box(-4.5+i*.5,1.65,-3.075,.035,3.2,.05,black);
 box(0,3.28,-3.06,9.68,.19,.53,steel,.04);
 box(0,3.16,-2.83,9.55,.055,.06,led);
 box(0,.21,-3,9.4,.23,.15,black);
 box(0,.34,-2.93,9.2,.035,.03,neon);
 box(-4.7,1.55,-1.45,.18,3.1,3.45,wall);
 for(let i=0;i<6;i++)box(-4.58,1.57,-2.8+i*.55,.08,2.73,.07,i%2?steel:led);
 // Illuminated badge and the referral wall
 box(0,1.85,-2.99,2.65,2.22,.14,black,.08);
 const flash=new T.Shape();flash.moveTo(.12,.84);flash.lineTo(-.58,-.1);flash.lineTo(-.06,-.1);flash.lineTo(-.25,-.8);flash.lineTo(.56,.15);flash.lineTo(.04,.15);flash.closePath();
 const logo=mesh(new T.ExtrudeGeometry(flash,{depth:.055,bevelEnabled:false}),neon,0,2.47,-2.88);
 logo.scale.setScalar(.55);
 box(-2.86,1.62,-2.79,2.47,2.25,.23,black,.09);
 box(-2.86,1.62,-2.66,2.34,2.1,.055,wall,.045);
 box(-2.86,2.57,-2.58,2.14,.03,.03,neon);
 for(const [x,y] of [[-3.57,1.92],[-2.91,1.19],[-2.23,1.93]]){
  if(y>1.5)tube([[x,1.8,-2.56],[-2.91,1.22,-2.56]],.025,neon);
  mesh(new T.CircleGeometry(.32,20),black,x,y,-2.54);
  mesh(new T.CircleGeometry(.1,16),neon,x,y+.08,-2.53);
  mesh(new T.CircleGeometry(.16,16,0,Math.PI),neon,x,y-.15,-2.53);
 }
 // Trophy shelf
 box(3.06,1.26,-2.68,2.48,2.5,.63,black,.05);
 for(let i=0;i<3;i++){
  const y=.72+i*.8;
  box(3.06,y,-2.3,2.42,.07,.4,steel);
  box(3.06,y-.045,-2.12,2.3,.02,.04,led);
  if(i===2)continue;
  for(const x of [2.36,3.06,3.76]){
   const m=x===3.06?gold:steel;
   cyl(x,y+.095,-2.27,.18,.2,.1,black);cyl(x,y+.24,-2.27,.06,.085,.23,m);
   cyl(x,y+.455,-2.27,.21,.08,.28,m);
   for(const side of [-1,1])mesh(new T.TorusGeometry(.105,.025,8,18),m,x+side*.16,y+.46,-2.27);
  }
 }
 // Dual DC dispenser. Its screen is a static texture, with no per-frame canvas work.
 const kiosk=new T.Group();room.add(kiosk);kiosk.position.set(-2.55,0,1.22);kiosk.rotation.y=.2;
 const enamel=mat('#e5ebed',.32);
 box(0,.11,0,.98,.16,.7,rubber,.045,kiosk);
 box(0,1.13,0,.81,1.96,.53,enamel,.075,kiosk);
 box(0,1.54,.245,.704,1.02,.077,black,.035,kiosk);
 box(0,2.105,0,.88,.09,.61,black,.035,kiosk);
 box(0,2.08,.309,.76,.023,.01,neon,0,kiosk);
 const display=document.createElement('canvas');display.width=512;display.height=640;
 const lcd=display.getContext('2d')!;
 lcd.fillStyle='#101e24';lcd.fillRect(0,0,512,640);
 lcd.fillStyle='#c2ef32';lcd.font='bold 60px Arial';lcd.fillText('Flashub',32,88);
 lcd.font='bold 40px Arial';lcd.fillText('DC',408,84);
 lcd.fillStyle='white';lcd.font='bold 122px Arial';lcd.fillText('150',32,290);
 lcd.font='bold 74px Arial';lcd.fillText('kW',258,290);
 for(let i=0;i<10;i++){lcd.fillStyle=i<8?'#c2ef32':'#34454a';lcd.fillRect(35+i*45,378,38,76)}
 lcd.fillStyle='white';lcd.font='bold 36px Arial';lcd.fillText('01   CCS2       02   CCS2',35,566);
 const panel=new T.CanvasTexture(display);panel.colorSpace=T.SRGBColorSpace;
 mesh(new T.PlaneGeometry(.58,.725),new T.MeshBasicMaterial({map:panel,toneMapped:false}),0,1.63,.288,kiosk);
 box(0,1.13,.29,.19,.105,.04,steel,.015,kiosk);
 for(let i=0;i<11;i++)box(0,.31+i*.043,.268,.55,.022,.017,black,0,kiosk);
 for(const d of [-1,1]){
  box(.38*d,1.55,.255,.018,.89,.022,neon,0,kiosk);
  box(.415*d,1.29,.05,.105,.32,.23,black,.036,kiosk);
  tube([[.38*d,1.91,0],[.64*d,1.73,.03],[.74*d,.51,.07],[.62*d,.25,.22],[.46*d,.36,.39],[.5*d,1.07,.36]],.033,rubber,kiosk);
  tube([[.50*d,1.05,.36],[.51*d,1.24,.36],[.46*d,1.31,.17]],.06,black,kiosk);
  box(.51*d,1.19,.396,.086,.16,.056,enamel,.022,kiosk);
  box(.48*d,1.29,.235,.13,.13,.048,neon,.016,kiosk);
  box(d*1.58,3.22,-.96,.105,.05,3.8,led,.01);
  box(d*1.53,.04,.15,.026,.012,5.45,neon);
  for(let i=0;i<4;i++)box(d*(.93+i*.125),2.5,-2.9,.055,.42,.032,i===0?neon:steel,.01).rotation.z=-.39;
 }
 const wash=new T.PointLight(0xffdbaf,5,4);wash.position.set(2.95,2.8,-1.84);room.add(wash);
 const fill=new T.PointLight(0xc9edff,7,5);fill.position.set(-1.5,3,1.6);room.add(fill);
 // Sculpted electric coupe, sections along the longitudinal axis
 const car=new T.Group();room.add(car);car.position.set(0,.05,.15);car.rotation.y=-Math.PI/2;
 const shell=(sections:number[][],m:T.Material)=>{
  const positions:number[]=[],indices:number[]=[];
  sections.forEach(([x,y,w,h],i)=>{
   const ring=[[0,h],[w*.8,h],[w,h*.77],[w*.98,h*.16],[w*.8,0],[-w*.8,0],[-w*.98,h*.16],[-w,h*.77],[-w*.8,h]];
   ring.forEach(([z,dy],j)=>{
    positions.push(x,y+dy,z);
    const a=i*9+j,b=i*9+(j+1)%9;
    if(i)indices.push(a-9,b-9,b,a-9,b,a);
    if((i===0||i===sections.length-1)&&j>0&&j<8)indices.push(i*9,a,a+1);
   });
  });
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();m.side=T.DoubleSide;mesh(geo,m,0,0,0,car);
 };
 // A soft contact shadow keeps the tyres and chassis grounded between light sources.
 const shadowMap=document.createElement('canvas');shadowMap.width=shadowMap.height=128;
 const ctx=shadowMap.getContext('2d')!;
 const fade=ctx.createRadialGradient(64,64,1,64,64,64);
 fade.addColorStop(0,'rgba(0,4,8,.9)');fade.addColorStop(.55,'rgba(0,4,8,.73)');fade.addColorStop(1,'rgba(0,4,8,0)');
 ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
 const shade=new T.CanvasTexture(shadowMap);
 const shadow=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
 mesh(new T.PlaneGeometry(7.1,3.7),shadow,0,-.012,0,car).rotation.x=-Math.PI/2;
 for(const x of [-1.57,1.58])for(const z of [-1,1]){
  mesh(new T.PlaneGeometry(1.4,.85),shadow,x,-.01,z,car).rotation.x=-Math.PI/2;
 }
 const spec=variant(vehicle),body=spec?.[2]||vehicle.body;
 const tall=body==='suv',compact=body==='hatch',truck=body==='pickup';
 const [length,widthFactor,heightFactor]=spec?[spec[3],spec[4],spec[5]]:truck?[1.06,1.03,1.16]:tall?[.95,.98,1.09]:compact?[.82,.89,1]:[1,1,1];
 car.scale.set(length,heightFactor,widthFactor);
 const back=spec?.[6]??(tall||compact ? .16 : 0),nose=spec?.[7]??0;
 const roofStart=truck?-.45:-.96-2*back,roofEnd=.36+nose;
 const front=truck?.68:tall?.54:compact?.43:.36;
 shell([[-2.5,.31,.87,truck?.8:.58],[-2.28,.22,1.02,.83],[-1.6,.2,1.05,.91],[.65,.2,1.01,.83],[1.6,.21,1.06,.74+nose*.5],[2.31,.23,1,front+.2],[2.54,.32,.88,front]],paint);
 shell([[truck?-.62:-1.93-back,1,.86,.04],[roofStart,1,.88,.58],[-.3,1,.9,.66],[roofEnd,.98,.88,.62],[1.32+nose,.92,.91,.05]],glass);
 const roofCenter=(roofStart+roofEnd)/2;
 box(roofCenter,1.617,0,roofEnd-roofStart+.05,.09,1.36,paint,.044,car);
 box(roofCenter,1.664,0,roofEnd-roofStart-.12,.026,1.14,glass,.012,car);
 if(truck)box(-1.56,1.114,0,1.8,.05,1.62,rubber,.02,car);
 const round=vehicle.model==='Ora 03',split=vehicle.model==='Dolphin Mini'||vehicle.model==='EX30';
 const shark=vehicle.brand==='BYD'&&vehicle.model==='Shark';
 if(shark){
  const trim=mat('#343940',.55),chrome=mat('#c5cdd2',.4);
  box(2.56,.736,0,.095,.51,1.65,black,.04,car);
  for(let i=-9;i<=9;i++)box(2.615,.728,i*.063,.032,.4,.018,trim,.008,car);
  box(2.64,.735,0,.032,.196,1.08,rubber,.012,car);
  const stamp=document.createElement('canvas');stamp.width=512;stamp.height=96;
  const ink=stamp.getContext('2d')!;ink.fillStyle='#15191f';ink.fillRect(0,0,512,96);
  ink.fillStyle='#d2d9dd';ink.font='900 83px Arial';ink.textAlign='center';ink.scale(1.58,1);ink.fillText('B Y D',162,77);
  const logoMap=new T.CanvasTexture(stamp);logoMap.colorSpace=T.SRGBColorSpace;
  mesh(new T.PlaneGeometry(.95,.18),new T.MeshBasicMaterial({map:logoMap}),2.66,.735,0,car).rotation.y=Math.PI/2;
  box(2.62,.46,0,.165,.16,1.94,rubber,.055,car);
  box(2.64,.356,0,.125,.098,1.08,chrome,.032,car);
  box(2.617,.973,0,.024,.029,1.74,led,0,car);
  for(const s of [-1,1]){
   box(2.59,.767,.755*s,.11,.48,.32,black,.04,car);
   for(const y of [.665,.814])box(2.65,y,.745*s,.033,.095,.16,chrome,.014,car);
   box(2.662,.779,.884*s,.018,.393,.035,led,.008,car);
   for(const y of [.588,.966])box(2.665,y,.74*s,.025,.036,.32,led,.009,car);
   box(2.712,.455,.752*s,.024,.052,.166,steel,.009,car);
   box(1.86,.98,.68*s,1.27,.06,.115,paint,.029,car).rotation.z=-.024;
   box(-.04,1.685,.642*s,1.23,.046,.055,trim,.018,car);
   box(-1.55,1.146,.847*s,1.75,.105,.127,trim,.04,car);
   box(0,.255,1.06*s,2.05,.064,.14,trim,.02,car);
   box(.74,1.169,1.11*s,.202,.176,.315,paint,.033,car);
  }
 }else if(tall||truck){
  box(2.545,.65,0,.04,front-.09,1.62,black,.02,car);
  for(let i=-6;i<=6;i++)box(2.575,.65,i*.115,.024,front-.15,.025,steel,0,car);
 }
 box(2.53,.52,0,.04,.24,1.51,black,.02,car);
 for(const side of [-1,1]){
  const lampY=.32+front-.035,tilt=spec?spec[7]*1.35:0;
  if(!shark){if(round){
   mesh(new T.TorusGeometry(.145,.034,8,32),led,2.56,lampY-.07,.61*side,car).rotation.y=Math.PI/2;
  }else{
   box(2.54,lampY,.56*side,.08,.15,.55,black,.035,car).rotation.x=side*tilt;
   box(2.585,lampY+.03,.56*side,.025,.042,.5,led,.012,car).rotation.x=side*tilt;
   box(2.585,lampY-.025,.63*side,.025,.024,split?.43:.31,led,.01,car).rotation.x=side*tilt;
   if(split||truck)box(2.58,lampY-.07,.74*side,.024,.21,.042,led,0,car);
  }
  }
  box(-2.48,.79,.54*side,.09,.1,.63,new T.MeshBasicMaterial({color:'#ff503c'}),.025,car);
  box(.02,.32,1.02*side,2.39,.07,.06,neon,.02,car);
  box(.68,1.12,.98*side,.31,.14,.24,black,.06,car);
  box(-.37,1.27,.876*side,.085,.58,.06,black,0,car).rotation.z=-.1;
  box(-.25,.91,1.025*side,.24,.04,.036,black,.015,car);
  for(const x of [-1.57,1.58]){
   const wheel=new T.Group();car.add(wheel);wheel.position.set(x,.46,side*.884);wheel.rotation.x=side*Math.PI/2;
   cyl(0,0,0,.469,.469,.31,rubber,wheel);cyl(0,.16,0,.357,.357,.025,steel,wheel);cyl(0,.18,0,.316,.316,.02,black,wheel);
   for(let i=0;i<5;i++)box(0,.2,0,.061,.018,.65,steel,.008,wheel).rotation.y=i*Math.PI/5;
   cyl(0,.215,0,.106,.106,.028,neon,wheel);
  }
 }
 // The workshop extends beyond the frame so the entire viewport is inside the bay.
 const graphite=mat('#1d272b',.32),alloy=mat('#93a4ac',.65);
 floor.roughness=.6;
 box(0,-.083,2,65,.2,56,floor);
 for(let x=-15;x<=15;x++)box(x*1.2,.019,3,.012,.002,25,black);
 for(let z=-3;z<14;z++)box(0,.019,z*1.12,40,.002,.012,black);
 box(0,5,-3.39,54,12,.24,wall);
 box(-4.95,4,6,.36,12,20,graphite);
 box(10,4,4,.26,12,22,graphite);
 box(0,5.7,2,36,.2,16,graphite);
 for(let i=-5;i<=9;i+=2){
  box(i,5.42,1,.13,.25,10,black);
  box(i,5.27,1,.082,.03,6.5,led);
 }
 for(const x of [-4.6,-1.55,1.55,4.55,7.6]){
  box(x,2.65,-3.04,.16,5.3,.22,graphite);
  box(x,1.7,-2.915,.034,2.65,.036,led);
 }
 for(let i=0;i<21;i++)box(6.05,.15+i*.172,-3,2.58,.152,.08,steel);
 for(let i=0;i<5;i++){
  box(-4.69,2.38,1+i*1.65,.1,4.8,.11,steel);
  box(-4.68,1.3,1.8+i*1.65,.1,.05,1.48,neon);
 }
 for(let i=0;i<4;i++)box(0,3.57+i*.33,-3.13,22,.13,.18,graphite);
 for(const x of [-2.9,3.4]){
  box(x,.04,2.75,.035,.01,1.22,neon);
  box(x,.04,3.28,.82,.01,.035,neon);
 }
 const spill=new T.PointLight(initial,1.3,2.8);spill.position.set(0,.25,2.87);room.add(spill);
 // Bumper, glass trim, running lamps and wheel hardware
 box(2.55,.38,0,.08,.12,1.78,rubber,.04,car);
 for(let i=0;i<14;i++)box(2.57,.52,-.63+i*.097,.012,.13,.024,graphite,0,car);
 if(!shark&&!round&&vehicle.model!=='Seal')box(2.565,.32+front-.03,0,.012,.026,1.68,led,0,car);
 for(const s of [-1,1]){
  tube([[truck?-.62:-1.91-back,1.02,.86*s],[roofStart,1.58,.77*s],[-.28,1.65,.73*s],[roofEnd,1.58,.76*s],[1.32+nose,.98,.904*s]],.037,paint,car);
  tube([[-1.86,1.014,.87*s],[-.4,1.005,.91*s],[1.3,.973,.926*s]],.021,black,car);
  tube([[-.34,.34,1.038*s],[-.31,.71,1.04*s],[-.32,1.015,.97*s]],.011,graphite,car);
  if(!shark&&!round)tube([[2.53,.32+front,.80*s],[2.41,front+.37,.895*s],[2.17,front+.46,.92*s]],.023,led,car);
  box(1.42,.88,.9*s,.96,.027,.055,steel,.01,car).rotation.z=-.12;
  for(const x of [-1.57,1.58]){
   box(x,.88,.95*s,1.12,.17,.23,paint,.08,car);
   const torus=(radius:number,t:number,z:number,m:T.Material)=>mesh(new T.TorusGeometry(radius,t,10,44),m,x,.46,(z-.116)*s,car);
   torus(.405,.065,1.115,rubber);torus(.338,.017,1.19,alloy);
   torus(.478,.024,1.053,black);
   for(let i=0;i<5;i++){
    const a=i*Math.PI*.4;
    mesh(new T.SphereGeometry(.022,8,6),alloy,x+.124*Math.cos(a),.46+.124*Math.sin(a),1.099*s,car);
   }
  }
 }
 // Bake static transforms once. A shared material takes a single draw call.
 if(actual){
  const extent=new T.Box3().setFromObject(actual).getSize(new T.Vector3());
  car.scale.set(extent.z/5.08,1,extent.x/2.13);
  car.traverse(o=>{if(o instanceof T.Mesh&&o.material!==shadow){o.geometry.dispose();if(o.material.map){o.material.map.dispose();o.material.dispose()}}});
  for(const child of [...car.children])if(!(child instanceof T.Mesh)||child.material!==shadow)car.remove(child);
 }
 room.updateMatrixWorld(true);
 const batches=new Map<T.Material,T.BufferGeometry[]>();
 const originals:T.Mesh[]=[];
 room.traverse(o=>{
  if(!(o instanceof T.Mesh)||Array.isArray(o.material)||o.material.transparent||o.material.map)return;
  const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
  geo.deleteAttribute("uv"); // Solid materials, including the custom body without UVs
  geo.applyMatrix4(o.matrixWorld);
  if(!batches.has(o.material))batches.set(o.material,[]);
  batches.get(o.material)!.push(geo);
  originals.push(o);
 });
 for(const o of originals){o.removeFromParent();o.geometry.dispose()}
 for(const [material,geos] of batches){
  const combined=mergeGeometries(geos);
  if(!combined){for(const geo of geos)room.add(new T.Mesh(geo,material));continue}
  room.add(new T.Mesh(combined,material));
  geos.forEach(g=>g.dispose());
 }
 if(actual)room.add(actual);
 room.traverse(o=>{
  if(!(o instanceof T.Mesh)||o.material.transparent||o.material.isMeshBasicMaterial)return;
  o.castShadow=o.material!==floor;
  o.receiveShadow=true;
 });
 let magnify=.84,angle=0,width=0,height=0,frame=0,settle=0,drag=false,scale=0;
 const spots=[new T.Vector3(-2.85,2.78,-2.45),new T.Vector3(3.04,2.78,-2.26),new T.Vector3(0,2.04,.5),new T.Vector3(-2.55,.66,1.5)];
 const render=()=>{
  frame=0;
  if(!width||!height)return;
  const portrait=width<height;
  const desired=Math.min(window.devicePixelRatio||1,drag?.72:1.45,Math.sqrt((drag?165000:1500000)/(width*height)));
  if(desired!==scale){scale=desired;renderer.setDrawingBufferSize(width,height,scale)}
  const radius=portrait?9:8;
  camera.position.set(radius*Math.sin(angle),portrait?3.02:2.29,radius*Math.cos(angle));
  camera.zoom=magnify;camera.updateProjectionMatrix();camera.lookAt(0,1.35,0);camera.updateMatrixWorld();
  renderer.render(scene,camera);
  const bounds=buttons.map(b=>b.offsetWidth/2+8);
  spots.forEach((point,i)=>{
   const v=point.clone().project(camera),btn=buttons[i];
   const x=Math.max(bounds[i],Math.min(width-bounds[i],(1+v.x)*width/2));
   const y=i===3?Math.min(height-94,Math.max(height*.58,(1-v.y)*height/2)):Math.max(width<600?154:115,Math.min(height-90,(1-v.y)*height/2));
   btn.style.left=x+'px';btn.style.top=(portrait&&i===2?Math.max(y-16,height*.46):y)+'px';
  });
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(render)};
 const resize=new ResizeObserver(()=>{
  width=host.clientWidth;height=host.clientHeight;if(!height||!width)return;
  const portrait=width<height;
  const half=portrait?3.15:Math.max(3.86,1.97*width/height);
  camera.aspect=width/height;camera.fov=2*Math.atan(half/camera.aspect/(portrait?9:8))*180/Math.PI;
  camera.updateProjectionMatrix();scale=0;schedule();
 });resize.observe(host);
 const canvas=renderer.domElement;
 const pointers=new Map<number,{x:number;y:number}>();
 const pinch=()=>{const [a,b]=[...pointers.values()];return b?Math.hypot(a.x-b.x,a.y-b.y):0};
 const move=()=>{drag=true;schedule();window.clearTimeout(settle);settle=window.setTimeout(()=>{drag=false;schedule()},190)};
 const zoom=(factor:number)=>{magnify=Math.max(.64,Math.min(1.36,magnify*factor));move()};
 canvas.style.touchAction='none';
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*.085))};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})};
 canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId)};
 canvas.onpointermove=e=>{
  const last=pointers.get(e.pointerId);if(!last)return;
  const before=pinch();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(before){zoom(pinch()/before);return}
  angle=Math.max(-.74,Math.min(.74,angle-(e.clientX-last.x)*.004));move();
 };
 return {color(hex:string){neon.color.set(hex);accent.color.set(hex);spill.color.set(hex);schedule()},zoom,reset(){magnify=.84;angle=0;schedule()},dispose(){
  cancelAnimationFrame(frame);window.clearTimeout(settle);resize.disconnect();sun.shadow.dispose();shade.dispose();reflection.dispose();
  room.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){for(const value of Object.values(m))if(value instanceof T.Texture)value.dispose();m.dispose()}}});renderer.dispose();canvas.remove();
 }};
}
