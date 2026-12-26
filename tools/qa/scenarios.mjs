import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { testGoogleFlow } from './oauth.mjs';
import { createNetwork } from './ocpi-network.mjs';
import { chromium } from 'playwright-core';
import { openDesk } from '../supabase/desk.mjs';

const base=process.env.QA_WEB;
const evidence=process.env.QA_EVIDENCE_DIR;
await mkdir(evidence,{recursive:true});
const api=base+'/api';
const marker=randomUUID().slice(0,8);
const email=role=>role+'-'+marker+'@example.test';
const secret=randomUUID();
const suite=[];
/** `QA_ONLY=EML01,U09` runs only those. Most scenarios need the ones before them. */
const only=(process.env.QA_ONLY||'').split(',').filter(Boolean);
async function test(id, label, fn){
  if(only.length&&!only.includes(id))return;
  try {await fn(); suite.push(true); console.log('OK '+id+' '+label);}
  catch(e){suite.push(false);console.log('FAIL '+id+' '+label+' | '+e.message);
    for (const [i,p] of browser?.contexts().flatMap(c=>c.pages()).entries()??[]) await p.screenshot({path:join(evidence,id+'-'+i+'.png')}).catch(()=>{});}
}
async function request(path,{token,body,status=200,method=body?'POST':'GET'}={}){
  const result=await fetch(api+path,{method,headers:{...(body instanceof FormData?{}:{'content-type':'application/json'}),...(token?{authorization:token}:{})},body:body instanceof FormData?body:body?JSON.stringify(body):undefined});
  const data=await result.json();
  if(result.status!==status) throw Error(path+' '+(body?.action||'')+' respondeu '+result.status+' (esperado '+status+') '+data.message+' '+JSON.stringify(data.data||{}));
  return data;
}
const desk=await openDesk(process.env);
const root='root';
/** Sessions by token, to open them again in a browser. */
const sessions=new Map();
/** Every e-mail of this run stops here. */
const mails=[];
const post=createServer(async(req,res)=>{let text='';for await(const part of req)text+=part;mails.push(JSON.parse(text));res.writeHead(200).end('{}');});
await new Promise(done=>post.listen(Number(process.env.QA_MAIL_PORT),'127.0.0.1',done));
const linkTo=async(address,type)=>{for(let i=0;i<40;i++){const found=mails.filter(m=>JSON.stringify(m.to).includes(address)).map(m=>/href="([^"]+)"/.exec(m.content.html)?.[1]?.replaceAll('&amp;','&')).filter(l=>l?.includes('tipo='+type)).at(-1);if(found)return found;await new Promise(done=>setTimeout(done,150));}throw Error('Nenhum e-mail para '+address);};
const auth=async role=>{
  const session=await desk.signIn(email(role),secret);
  sessions.set(session.access_token,session);
  const {user:record}=await request('/ev/session',{token:session.access_token,method:'POST'});
  return {token:session.access_token,record};
};
/** `root` reads and writes anything. A person reads what the browser would and writes through the server. */
const collection=(token,name)=>token===root?{list:()=>desk.list(name),save:body=>desk.save(name,body),update:(id,body)=>desk.patch(name,id,body)}:{
 list: ()=>desk.rows(name,token),
 save: (body)=>request('/ev/records/'+name,{token,body}),
 update: (id,body)=>request('/ev/records/'+name+'/'+id,{token,body,method:'PATCH'}),
};
const action=(token,action,fields={},status=200)=>request('/ev/action',{token,body:{action,...fields},status});
await collection(root,'users').save({name:'Gestão QA',email:email('admin'),role:'admin',verified:true,password:secret});
const {token:admin}=await auth('admin');
let operator, company, driver, driverRecord, network, general, unit, campaign, session, station, merchant, offer, ticket;
let browser;
browser=await chromium.launch({channel:process.env.QA_CHROME_CHANNEL||undefined,headless:true,args:['--enable-unsafe-swiftshader']});
const driverPage=browser?await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true}):null;
const page=async(p,path)=>{await p.goto(base+path,{waitUntil:'domcontentloaded'});};
/** A new badge covers any screen of the driver. Scenarios about something else close it, as a person would. */
const calm=p=>p.addLocatorHandler(p.locator('.pf-moment'),()=>p.keyboard.press('Escape'));
// On a phone the garage has three stops, and each object answers at its own.
const touch=async(p,stop,side)=>{
  await p.locator('.garage-world.loaded, .garage-photo').first().waitFor({timeout:40000});
  await p.getByRole('button',{name:side,exact:true}).click();
  await p.locator('[data-stop='+stop+']:not([data-away])').click();
};
const login=async(p,role,path)=>{
  if(path==='/motorista')await calm(p);
  await page(p,'/login');
  await p.locator('fieldset:not([disabled]) [name=email]').waitFor();
  const consent=p.getByText('Recusar opcionais',{exact:true}); if(await consent.isVisible())await consent.click();
  await p.locator('[name=email]').fill(email(role));
  await p.locator('[name=password]').fill(secret);
  const result=p.waitForResponse(r=>r.url().includes('/auth/v1/token'));
  await p.getByRole('button',{name:'Entrar na plataforma'}).click();
  assert.equal((await result).status(),200,'Resposta ao entrar como '+role);
  await p.waitForURL('**'+path);
};
const known=auth;
/** Enters with a session that already exists, without filling the form again. */
const enter=async(p,token,path)=>{
  const {user}=await request('/ev/session',{token,method:'POST'});
  await page(p,'/login');
  await p.evaluate(([session,user])=>{localStorage.setItem('flashub:sessao',JSON.stringify(session));localStorage.setItem('flashub:pessoa',JSON.stringify(user));},[sessions.get(token),user]);
  await page(p,path);
};
const deadline=new Date(Date.now()+5*864e5).toISOString().slice(0,10);

await test('I01','cadastro público de operadora, pendência, aprovação e auditoria', async()=>{
 const name='Rede QA '+marker;
 await request('/ev/company-request',{body:{name,operator_name:'Operador QA',email:email('operator'),password:secret}});
 const authResult=await auth('operator');
 operator=authResult.token; company=authResult.record.company;
 const row=()=> (collection(admin,'companies').list().then(rows=>rows.find(x=>x.id===company)));
 assert.equal((await row()).status,'pending');
 await action(admin,'company_approve',{id:company});
 assert.equal((await row()).status,'active');
 network=(await collection(operator,'programs').list()).find(x=>x.company===company&&x.scope==='operator').id;
 general=(await collection(admin,'programs').list()).find(x=>x.scope==='general'&&x.status==='active').id;
 const logs=await collection(admin,'audit_logs').list();
 assert(logs.some(x=>x.action==='empresa.aprovada'&&x.entity_id===company));
});
async function registerDriver(name,address){
 const data=new FormData(); data.append('name',name); data.append('email',address); data.append('password',secret);
 data.append('avatar',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6kYAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'teste.png');
 const {id}=await request('/ev/signup',{body:data});
 return desk.patch('users',id,{verified:true});
}
await test('I02','cadastro de motorista com foto, confirmação simulada e adesão a duas carteiras',async()=>{
 const record=await registerDriver('Motorista QA',email('driver'));
 driverRecord=(await auth('driver')); driver=driverRecord.token;
 await action(driver,'program_join',{program:network},400);
 await action(driver,'vehicle_save',{brand:'BYD',model:'Dolphin',body:'hatch',color:'#123456'});
 assert.equal((await action(driver,'vehicle_get')).vehicle.model,'Dolphin');
 await action(driver,'program_join',{program:network});
 await action(driver,'program_join',{program:general});
 assert.equal((await collection(driver,'wallets').list()).length,2);
 assert((await collection(operator,'drivers').list()).some(x=>x.user===record.id));
});
await test('I03','unidade, campanha, cupom, adesão e importação na rede',async()=>{
 await action(operator,'program_save',{name:'Rede QA Rewards',points_per_kwh:2,validity_days:365,referral_points:10});
 unit=(await action(operator,'record_save',{collection:'units',name:'Unidade QA '+marker,status:'active'})).id;
 campaign=(await action(operator,'campaign_save',{name:'Campanha QA '+marker,unit,status:'active',budget:30,incentive_cost:5,reward_points:25})).id;
 const code=(await action(operator,'coupon_create',{campaign,code:'QA-'+marker,limit:1})).code;
 await action(driver,'join_campaign',{campaign,code});
 await new Promise(r=>setTimeout(r,1100));
 const rows=[{external_id:'qa-'+marker,driver_id:email('driver'),unit,occurred:new Date().toISOString(),status:'confirmed',kwh:24,amount:34}];
 assert.equal((await action(operator,'import_sessions',{rows})).imported,1);
 assert.equal((await action(operator,'import_sessions',{rows})).duplicates,1);
 session=(await collection(operator,'sessions').list()).find(x=>x.external_id===rows[0].external_id);
 const wallets=await collection(driver,'wallets').list();
 assert.equal(wallets.find(x=>x.program===network).balance,73);
 assert(wallets.find(x=>x.program===general).balance>0);
 assert.equal((await collection(operator,'participations').list()).find(x=>x.campaign===campaign).status,'converted');
 assert.equal((await collection(operator,'campaigns').list()).find(x=>x.id===campaign).spent,5);
 assert.equal((await collection(operator,'coupons').list()).find(x=>x.code===code).uses,1);
 assert((await collection(driver,'notifications').list()).some(n=>n.title==='Recarga confirmada'&&n.kind==='recharge'&&n.target));
});
await test('I04','publicação de comércio e oferta com carteira da operadora',async()=>{
 station=(await collection(admin,'map_stations').save({name:'Estação QA '+marker,latitude:-23.55,longitude:-46.64,city:'São Paulo',address:'Endereço de teste',published:true,operator:company})).id;
 merchant=(await action(admin,'merchant_save',{name:'Comércio QA '+marker,station,address:'Endereço de teste do parceiro',active:true})).id;
 offer=(await action(admin,'offer_save',{station,merchant,program:network,name:'Oferta QA '+marker,until:deadline,terms:'Uma unidade para teste',theme:'lime',points:3,cost:1,stock:2})).id;
 const hub=await action(driver,'hub_list');
 assert(hub.merchants.some(x=>x.id===merchant));
 assert(hub.offers.some(x=>x.id===offer&&x.live));
});
await test('U01','login e navegação do motorista no Chrome móvel com oferta publicada',async()=>{
 assert(driverPage);
 await calm(driverPage);
 await enter(driverPage,driver,'/motorista');
 const nav=driverPage.locator('.driver-nav');
 await driverPage.evaluate(()=>localStorage.setItem('flashub.workspace-theme','light'));
 await driverPage.reload();
 await driverPage.locator('html.dark').waitFor();
 assert.equal(await driverPage.locator('.theme-switch').count(),0);
 for(const label of ['Mapa','Programas','Benefícios','Rankings','Perfil','Início','Benefícios']){
   const button=nav.getByRole('button',{name:label,exact:true});
   await button.click({timeout:8000});
   await nav.locator('button[aria-current=page]').getByText(label,{exact:true}).waitFor({timeout:8000});
   await driverPage.waitForTimeout(450);
   await driverPage.screenshot({path:join(evidence,'tema-'+label+'.png')});
 }
 await driverPage.getByRole('heading',{name:'Oferta QA '+marker,exact:true}).waitFor({timeout:8000});
});
await test('U05','Programas mostra todos de uma vez, com regra, privacidade e extrato',async()=>{
 const wallet=(await collection(driver,'wallets').list()).find(w=>w.program===network);
 await Promise.all([320,390,768,1440].map(async width=>{
  const mobile=width<768;
  const p=await browser.newPage({viewport:{width,height:820},isMobile:mobile,hasTouch:mobile,reducedMotion:width===320?'reduce':'no-preference'});
  try{
   await login(p,'driver','/motorista');
   const lane=p.locator('.deck-lane'),net=p.locator('.deck li button').filter({hasText:'Rede QA Rewards'});
   await lane.getByRole('heading',{name:'Flashub Rewards'}).waitFor();
   const names=await p.locator('.deck li button').allTextContents();
   if(width===390){
    // Right after opening, the page goes back to the top once. The touch waits for the card to stay in place.
    let box,before;
    do{before=box?.y;await lane.evaluate(node=>node.scrollIntoView({block:'center'}));await p.waitForTimeout(250);box=await lane.boundingBox();}while(box.y!==before);
    const client=await p.context().newCDPSession(p);
    const x=Math.floor(box.x+box.width*.77),y=Math.floor(box.y+box.height*.4);
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-100,y}]});
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else await net.click();
   await lane.getByRole('heading',{name:'Rede QA Rewards'}).waitFor();
   assert.equal(await net.getAttribute('aria-pressed'),'true');
   assert.deepEqual(await p.locator('.deck li button').allTextContents(),names);
   await p.getByRole('button',{name:'Ver programas'}).first().click();
   await p.waitForURL(url=>url.searchParams.get('carteira')===wallet.id);
   const card=p.getByRole('region',{name:'Rede QA Rewards',exact:true});
   await card.waitFor();
   await card.getByText('A cada kWh').waitFor();
   await card.getByText('Validade').waitFor();
   await card.getByText('Oferta QA '+marker).waitFor();
   assert.equal(await card.getByRole('link',{name:'Ver benefícios',exact:true}).getAttribute('href'),'/motorista?aba=beneficios&tipo=operator&rede='+company);
   const list=p.locator('.prog-mine li button');
   assert(await list.count()>=2);
   const [l,c]=await Promise.all([p.locator('.prog-mine').boundingBox(),card.boundingBox()]);
   assert.equal(c.x>=l.x+l.width,width===1440);
   await list.filter({hasText:'Flashub Rewards'}).click();
   await p.getByRole('region',{name:'Flashub Rewards',exact:true}).waitFor();
   await list.filter({hasText:'Rede QA Rewards'}).click();
   await card.waitFor();
   await p.getByRole('button',{name:'Ocultar pontos'}).click();
   assert.doesNotMatch(await p.locator('.prog-main').innerText(),/\d+ (?:pontos|ponto)\b(?! por| extra)(?![\s\S]{0,12}Validade)/);
   const all=p.getByRole('region',{name:'Extrato de pontos'});
   if(await all.getByRole('button',{name:'Ver extrato completo'}).count()){
    await all.getByRole('button',{name:'Ver extrato completo'}).click();
    await all.getByRole('button',{name:'Mostrar só as últimas'}).click();
   }
   assert.equal(await p.getByRole('dialog').count(),0,'o extrato abre na própria tela');
   assert.match(await all.innerText(),/••••/);
   await all.getByRole('button',{name:'Todos'}).click();
   assert(await all.locator('.moves-each p').count()>1,'o total vem com a parte de cada programa');
   await all.getByRole('button',{name:/^Entraram/}).click();
   assert(await all.locator('.move').count()>0);
   assert.equal(await all.locator('.move[data-out]').count(),0);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }catch(error){
   await p.screenshot({path:join(evidence,'U05-programas-'+width+'.png')});
   throw error;
  }finally{await p.close();}
 }));
});
await test('I05','resgate local, uma baixa por chave e validação pelo operador',async()=>{
 const wallet=(await collection(driver,'wallets').list()).find(x=>x.program===network);
 const reward=(await action(driver,'hub_list')).offers.find(x=>x.id===offer).reward;
 const fields={wallet:wallet.id,reward,key:marker,station,points:3};
 const {code}=await action(driver,'redeem',fields);
 assert.equal((await action(driver,'redeem',fields)).code,code);
 ticket=(await collection(operator,'redemptions').list()).find(x=>x.code===code);
 assert.match(ticket.offer_place,/Comércio QA/);
 assert.equal(ticket.offer_terms,'Uma unidade para teste');
 assert.equal((await collection(driver,'wallets').list()).find(x=>x.id===wallet.id).balance,wallet.balance-3);
 assert.equal((await collection(operator,'rewards').list()).find(x=>x.id===reward).stock,1);
});
let shopTwo,cashier,cashierTwo,cashierToken,secondToken,sharedToken,otherCompany,otherOperator;
async function invite(shop,alias) {
 await action(admin,'merchant_access',{merchant:shop,name:'Caixa de teste',email:email(alias)});
 const user=(await collection(root,'users').list()).find(u=>u.email===email(alias));
 await collection(root,'users').update(user.id,{password:secret});
 return (await auth(alias)).token;
}
await test('COM01','duas lojas, acessos separados, busca e validação concorrente',async()=>{
 shopTwo=(await action(admin,'merchant_save',{station,name:'Loja vizinha '+marker,address:'Balcão vizinho',active:true})).id;
 cashier='caixa-a';cashierTwo='caixa-b';
 cashierToken=await invite(merchant,cashier);
 secondToken=await invite(shopTwo,cashierTwo);
 sharedToken=await invite(merchant,'caixa-turno-2');
 assert.deepEqual((await action(cashierToken,'merchant_desk')).shops.map(x=>x.id),[merchant]);
 assert.deepEqual((await action(secondToken,'merchant_desk')).shops.map(x=>x.id),[shopTwo]);
 await action(secondToken,'merchant_desk',{merchant},403);
 await action(secondToken,'merchant_lookup',{merchant:shopTwo,code:ticket.code},400);
 await action(operator,'redemption_status',{id:ticket.id,status:'used',station},403);
 await action(cashierToken,'merchant_consume',{merchant,code:ticket.code,station:shopTwo},400);
 const consume=t=>action(t,'merchant_consume',{merchant,code:ticket.code,station});
 const outcomes=await Promise.all([consume(cashierToken),consume(sharedToken)]);
 assert.equal(outcomes.filter(x=>x.consumed).length,1);
 assert(outcomes.every(x=>x.receipt.status==='used'));
 const audit=await collection(admin,'audit_logs').list();
 assert.equal(audit.filter(x=>x.action==='resgate.used'&&x.entity_id===ticket.id).length,1);
});
await test('U02','operadora consulta vale da própria rede no desktop',async()=>{
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 try{
  await enter(p,operator,'/app/dashboard');
  await p.locator('html.dark').waitFor();
  await p.screenshot({path:join(evidence,'tema-operadora.png')});
  await page(p,'/app/fidelidade');
  await p.getByRole('button',{name:'Resgates',exact:true}).click();
  const row=p.getByRole('row').filter({hasText:ticket.code});
  await row.getByText('Utilizado',{exact:true}).waitFor({timeout:8000});
  await row.getByText(/Validação no balcão/).waitFor();
 }finally{await p.close();}
});
await test('I06','estado do vale compartilhado, pausa da oferta e estorno da recarga',async()=>{
 const from=await collection(driver,'redemptions').list();
 let row=from.find(x=>x.id===ticket.id);

 row=(await collection(driver,'redemptions').list()).find(x=>x.id===ticket.id);
 assert.equal(row.status,'used');
 await action(admin,'offer_toggle',{id:offer,active:false});
 assert(!(await action(driver,'hub_list')).offers.some(x=>x.id===offer));
 await action(operator,'cancel_session',{id:session.id});
 assert.equal((await collection(driver,'sessions').list()).find(x=>x.id===session.id).status,'cancelled');
 assert.equal((await collection(operator,'campaigns').list()).find(x=>x.id===campaign).spent,0);
});
await test('I07','conquista marcada como inativa não deve desbloquear',async()=>{
 const values={category:'charges',level:91,threshold:1,name:'Conquista inativa QA '+marker,points_reward:91};
 const a=await action(admin,'achievement_save',{...values,status:'inactive'});
 const notices=async()=> (await collection(driver,'notifications').list()).filter(x=>x.body.includes(values.name));
 await action(operator,'import_sessions',{rows:[{external_id:'medal-'+marker,driver_id:email('driver'),unit,occurred:new Date().toISOString(),status:'confirmed',kwh:3,amount:4}]});
 const output=await action(driver,'achievements_status');
 assert(!output.achievements.some(x=>x.id===a.id),'conquista inativa apareceu para o motorista');
 assert.equal((await notices()).length,0);
 const wallet=async()=> (await collection(driver,'wallets').list()).find(x=>x.program===general).balance;
 const before=await wallet();
 await action(admin,'achievement_save',{...values,id:a.id,status:'active'});
 const earned=await action(driver,'achievements_status');
 assert(earned.achievements.find(x=>x.id===a.id)?.unlocked);
 assert.equal(await wallet(),before+91);
 await action(admin,'achievement_save',{...values,id:a.id,status:'inactive'});
 const preserved=await action(driver,'achievements_status');
 assert(preserved.achievements.find(x=>x.id===a.id)?.unlocked);
 assert.deepEqual(preserved.xp,earned.xp);
 assert.equal(await wallet(),before+91);
 assert.equal((await notices()).length,1);
});
await test('I08','adesão repetida não deve gerar notificação duplicada',async()=>{
 const welcome=async()=> (await collection(driver,'notifications').list()).filter(x=>['Vinculado ao operador','Bem-vindo ao Flashub Rewards!'].includes(x.title));
 const before=await welcome();
 const wallets=() => collection(driver,'wallets').list().then(rows=>rows.map(w=>w.id).sort());
 const ids=await wallets();
 assert.equal(before.length,2);
 await Promise.all([network,network,general,general].map(program=>action(driver,'program_join',{program})));
 assert.equal((await welcome()).length,2,'a adesão repetida gerou outra notificação');
 assert.deepEqual(await wallets(),ids);
});
await test('I09','gerência publica catálogo de garagem e motorista equipa um item',async()=>{
 const row=await action(admin,'garage_save',{name:'Luz QA '+marker,kind:'light',design:'solid',color:'#123456',cost:1,active:true});
 const catalogue=await action(driver,'garage_list');
 assert(catalogue.items.some(x=>x.id===row.id));
 await action(driver,'garage_redeem',{item:row.id,version:1,cost:1});
 const inventory=await action(driver,'garage_list');
 assert(inventory.items.find(x=>x.id===row.id).equipped);
});
await test('I09b','ambiente permanente, sem dupla cobrança ou perda de iluminação',async()=>{
 const before=await action(driver,'garage_list');
 assert.equal(before.items.filter(x=>x.kind==='texture'&&x.active).length,4);
 assert.equal(before.items.filter(x=>x.kind==='gate'&&x.active).length,3);
 const gate=await action(admin,'garage_save',{kind:'gate',design:'wood',color:'#ba9a78',name:'Portão QA',cost:1,active:true});
 const pack=await action(admin,'garage_save',{kind:'texture',design:'gallery',color:'#efefef',name:'Ambiente QA',cost:1,active:true});
 const data={item:pack.id,version:1,cost:1};
 await action(driver,'garage_equip',data,400);
 await action(driver,'garage_redeem',data);
 await action(driver,'garage_redeem',data);
 await action(driver,'garage_redeem',{item:gate.id,version:1,cost:1});
 const after=await action(driver,'garage_list');
 assert.equal(after.balance,before.balance-2);
 assert(after.items.some(i=>i.id===gate.id&&i.equipped));
 assert(after.items.some(i=>i.id===pack.id&&i.equipped&&i.owned));
 assert(after.items.some(i=>i.kind==='light'&&i.equipped));
 await action(driver,'garage_equip',{kind:'texture',item:''});
 const reset=await action(driver,'garage_list');
 assert(reset.items.some(i=>i.id===gate.id&&i.equipped));
 assert(reset.items.some(i=>i.id===pack.id&&!i.equipped&&i.owned));
 await action(driver,'garage_equip',data);
});
await test('I10','lote inválido reverte a primeira linha e preserva o histórico',async()=>{
 const id='rollback-'+marker;
 const good={external_id:id,driver_id:email('driver'),unit,occurred:new Date(Date.now()-6000).toISOString(),status:'confirmed',kwh:4,amount:5};
 const bad={...good,external_id:id+'-invalid',occurred:new Date(Date.now()-2000).toISOString(),kwh:-1};
 await action(operator,'import_sessions',{rows:[good,bad]},400);
 assert(!(await collection(operator,'sessions').list()).some(x=>x.external_id===id));
});
await test('I11','administração publica prêmio e motorista consulta a competição',async()=>{
 for(const [name,kwh] of [['Ana',31],['Leo',15]]){
   const address=email(name.toLowerCase());
   const user=await registerDriver(name,address);
   await collection(root,'drivers').save({company,user:user.id,name,email:address});
   await collection(root,'hub_vehicles').save({owner:user.id,brand:'BYD',model:'Dolphin',body:'hatch',color:'#171a20'});
   await action(operator,'import_sessions',{rows:[{external_id:name+marker,driver_id:address,unit,occurred:new Date().toISOString(),status:'confirmed',kwh,amount:40}]});
 }
 const title='Prêmio QA '+marker;
 const values={title,drive:'ev',start:new Date(Date.now()-24*3600000).toISOString(),end:new Date(Date.now()+24*3600000).toISOString(),metric:'kwh',ties:['charges','units'],cents:[20000,10000,5000]};
 const draft=(await action(admin,'prize_save',values)).prize;
 assert(!(await action(driver,'prizes_list')).prizes.some(x=>x.id===draft.id));
 const published=(await action(admin,'prize_save',{...draft,published:true})).prize;
 assert((await action(driver,'prizes_list')).prizes.some(x=>x.id===published.id));
 assert.equal((await action(driver,'rankings',{prize:published.id})).total,3);
 await page(driverPage,'/motorista?aba=rankings&premio='+published.id);
 // Ana has 31 kWh, Leo 15 and Marina 3: twelve to go, and the third prize is hers for now.
 await driverPage.locator('.ct-table ol > li').first().waitFor({timeout:8000});
 assert.match(await driverPage.locator('.ct-mine').innerText(),/3º[\s\S]*50/);
 assert.equal(await driverPage.locator('.ct-table ol > li').count(),3);
 await driverPage.getByText('Regras completas').click();
 await driverPage.getByText('Troca de carro').waitFor();
 assert(await driverPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await driverPage.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor),'rgb(13, 22, 20)');
 await driverPage.screenshot({path:join(evidence,'disputa-mobile.png'),fullPage:true});
 await driverPage.setViewportSize({width:1440,height:960});
 await driverPage.getByRole('link',{name:'Ranking livre'}).click();
 await driverPage.locator('.rank-all li').first().waitFor({timeout:8000});
 assert.equal(await driverPage.evaluate(()=>document.documentElement.dataset.theme),'cream');
 await driverPage.getByLabel('Classificar por').selectOption('charges');
 await driverPage.locator('.rank-all .rank-score',{hasText:/recarga/}).first().waitFor({timeout:8000});
 assert.equal(await driverPage.locator('.rank-people strong').innerText(),String(await driverPage.locator('.rank-all li').count()));
 await driverPage.getByRole('button',{name:'Atualizar'}).click();
 await driverPage.getByRole('button',{name:'Atualizar',exact:true}).waitFor({timeout:8000});
 await driverPage.getByRole('button',{name:'Híbridos'}).click();
 await driverPage.getByText('Seu carro disputa').waitFor({timeout:8000});
 await driverPage.getByRole('button',{name:'Ver os elétricos'}).click();
 await driverPage.locator('.rank-all li[data-me]').waitFor({timeout:8000});
 await driverPage.waitForTimeout(800);
 await driverPage.screenshot({path:join(evidence,'rank-desktop.png'),fullPage:true});
});
await test('DSP01','entrar em uma disputa: só conta depois da entrada, e o painel da rede acompanha',async()=>{
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 const d=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  p.setDefaultTimeout(12000);d.setDefaultTimeout(12000);
  p.on('dialog',x=>x.accept());
  const title='Copa da rede '+marker;
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date());
  await enter(p,operator,'/app/disputas');
  await p.getByRole('button',{name:'Nova disputa'}).click();
  await p.getByLabel('Nome').fill(title);
  await p.getByRole('button',{name:'Escolher datas'}).click();
  await p.getByLabel('Começa em').fill(today);
  await p.getByLabel('Último dia').fill(today);
  await p.getByLabel('1º lugar, em R$').fill('300,50');
  await p.getByLabel('2º lugar, em R$').fill('100');
  await p.getByRole('button',{name:'Remover 3º lugar'}).click();
  await p.getByLabel('Como o prêmio é entregue').fill('Pelo e-mail da conta.');
  assert.match(await p.locator('.cm-preview').innerText(),/400,50/);
  await p.screenshot({path:join(evidence,'disputa-criar.png'),fullPage:true});
  await p.getByRole('button',{name:'Publicar disputa'}).click();
  await p.getByText('Disputa publicada.').waitFor();
  await enter(d,driver,'/motorista?aba=rankings&ver=disputas');
  await d.locator('.ct-card',{hasText:title}).getByRole('button',{name:'Participar'}).click();
  await d.getByRole('button',{name:'Entrar na disputa'}).click();
  await d.getByText('Você está dentro.').waitFor();
  assert.equal(await d.locator('.ct-table ol > li').count(),0,'recarga anterior à entrada não conta');
  await new Promise(done=>setTimeout(done,1100));
  await action(operator,'import_sessions',{rows:[{external_id:'dsp'+marker,driver_id:email('driver'),unit,occurred:new Date().toISOString(),status:'confirmed',kwh:7,amount:10}]});
  await d.getByRole('button',{name:'Atualizar'}).click();
  await d.locator('.ct-table li[data-me]').waitFor();
  assert.match(await d.locator('.ct-table li[data-me]').innerText(),/7 kWh[\s\S]*300,50/);
  assert(await d.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await d.waitForTimeout(1200);
  await d.screenshot({path:join(evidence,'disputa-dentro.png'),fullPage:true});
  // The contest ends: a direct change, since nobody can shorten one that has started.
  const row=(await collection(root,'ranking_prizes').list()).find(x=>JSON.stringify(x.rules).includes(title));
  const rules=typeof row.rules==='string'?JSON.parse(row.rules):row.rules;
  await collection(root,'ranking_prizes').update(row.id,{rules:JSON.stringify({...rules,end:new Date().toISOString()})});
  await p.reload();
  await p.locator('.cm-row',{hasText:title}).getByRole('button',{name:'Conferir resultado'}).click();
  await p.locator('.cm-results li').waitFor();
  await p.getByRole('button',{name:'Confirmar resultado'}).click();
  await p.getByRole('button',{name:'Marcar como pago'}).click();
  await p.getByText(/Pago em/).waitFor();
  await p.screenshot({path:join(evidence,'disputa-resultado.png'),fullPage:true});
  await d.reload();
  await d.getByText(/Você ganhou R\$/).waitFor();
  await d.getByText(/Prêmio marcado como pago/).waitFor();
 }catch(error){
  await p.screenshot({path:join(evidence,'DSP01-operadora.png'),fullPage:true});await d.screenshot({path:join(evidence,'DSP01-motorista.png'),fullPage:true});
  throw error;
 }finally{await p.close();await d.close();}
});
await test('DSP02','troca entre elétrico e híbrido muda Rankings e Início nos dois sentidos',async()=>{
 const address=email('troca');
 const user=await registerDriver('Troca QA',address);
 await collection(root,'drivers').save({company,user:user.id,name:'Troca QA',email:address});
 const {token}=await auth('troca');
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 p.setDefaultTimeout(12000);
 const dolphin={brand:'BYD',model:'Dolphin',body:'hatch',color:'#123456'},king={brand:'BYD',model:'King',body:'sedan',color:'#123456'};
 const swap=car=>action(token,'vehicle_save',car);
 let n=0;
 const charge=async()=>{await new Promise(done=>setTimeout(done,1100));await action(operator,'import_sessions',{rows:[{external_id:'troca-'+(n++)+marker,driver_id:address,unit,occurred:new Date().toISOString(),status:'confirmed',kwh:9,amount:10}]});};
 /** What each half shows. A name between the two says where the car competes. */
 const see=async(tab,expected)=>{
  await p.getByRole('button',{name:tab,exact:true}).click();
  const hero=p.locator('.rank-hero');
  if(expected==='mine'){await p.locator('.rank-hero').getByText(/^\d+º/).first().waitFor();assert.equal(await p.getByText('Seu carro disputa').count(),0);}
  else await hero.getByText(expected).first().waitFor();
  return (await hero.innerText()).replace(/\s+/g,' ');
 };
 const open=()=>page(p,'/motorista?aba=rankings');
 const next='coloca você aqui',hybrids='nos híbridos',electrics='nos elétricos';
 try{
  await swap(dolphin);await charge();
  await enter(p,token,'/motorista?aba=rankings');
  assert.match(await see('Elétricos','mine'),/Dolphin/);
  assert.match(await see('Híbridos',electrics),/Seu carro disputa nos elétricos/);
  await swap(king);await open();
  // It opens by itself on the half of the new car.
  await p.locator('.rank-hero').getByText(next).first().waitFor();
  assert.match(await see('Elétricos',hybrids),/Seu carro disputa nos híbridos/);
  assert.match(await p.locator('.rank-hero').innerText(),/fez com o BYD Dolphin[\s\S]*BYD King/,'as antigas ficam com o Dolphin, e o carro da foto é o King');
  await p.screenshot({path:join(evidence,'troca-eletricos.png')});
  await p.getByRole('button',{name:'Ver os híbridos'}).click();
  await p.locator('.rank-hero').getByText(next).first().waitFor();
  await page(p,'/motorista');await p.locator('.home').first().waitFor();
  await charge();await open();
  assert.match(await see('Híbridos','mine'),/King/);
  assert.match(await see('Elétricos',hybrids),/disputa nos híbridos/);
  await swap(dolphin);
  // Without leaving the page: refreshing already brings the car of now.
  await p.getByRole('button',{name:'Atualizar'}).click();
  await p.locator('.rank-hero').getByText(/^\d+º/).first().waitFor();
  assert.match(await see('Elétricos','mine'),/Dolphin/);
  assert.match(await see('Híbridos',electrics),/Seu carro disputa nos elétricos/);
  // A contest of hybrids refuses the electric car, also straight on the server.
  const cup=(await action(admin,'contest_save',{title:'Híbridos QA '+marker,drive:'hybrid',start:new Date().toISOString(),end:new Date(Date.now()+864e5).toISOString(),period:'custom',repeat:false,reward:'cash',metric:'kwh',ties:[],cents:[1000],note:'Teste',published:true})).contest;
  await action(token,'contest_join',{id:cup.id,version:cup.version},400);
  await swap(king);
  await action(token,'contest_join',{id:cup.id,version:cup.version});
 }catch(error){await p.screenshot({path:join(evidence,'DSP02.png'),fullPage:true});throw error;}
 finally{await p.close();}
});
await test('I12','vale local do programa geral é visível e estornável pela administração',async()=>{
 const id=await action(admin,'offer_save',{station,merchant,program:general,name:'Oferta geral QA '+marker,until:deadline,terms:'Uma unidade para teste',theme:'lime',points:1,cost:1,stock:3,settle:true});
 const reward=(await action(driver,'hub_list')).offers.find(x=>x.id===id.id).reward;
 const wallet=(await collection(driver,'wallets').list()).find(x=>x.program===general);
 const {code}=await action(driver,'redeem',{wallet:wallet.id,reward,key:marker+'-geral',station,points:1});
 assert(!(await collection(operator,'redemptions').list()).some(x=>x.code===code));
 const row=(await collection(admin,'redemptions').list()).find(x=>x.code===code);
 assert.equal(row.status,'available');
 await action(admin,'redemption_status',{id:row.id,status:'reversed'});
 assert.equal((await collection(driver,'wallets').list()).find(x=>x.id===wallet.id).balance,wallet.balance);
 assert.equal((await collection(admin,'rewards').list()).find(x=>x.id===reward).stock,3);
 assert.equal((await action(cashierToken,'merchant_lookup',{merchant,code})).receipt.status,'reversed');
 const first=(await action(driver,'redeem',{wallet:wallet.id,reward,key:marker+'-balcao',station,points:1})).code;
 await action(secondToken,'merchant_lookup',{merchant:shopTwo,code:first},400);
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
   await login(p,cashier,'/comercio');
   await p.getByLabel('Código do vale').fill(first);
   await p.getByRole('button',{name:'Consultar código'}).click();
   await p.getByLabel('Confirmei o eletroposto indicado').check();
   await p.getByRole('button',{name:'Validar e baixar vale'}).click();
   await p.getByRole('heading',{name:'Código válido, pode entregar.',exact:true}).waitFor();
 }finally{await p.close();}
 const used=(await collection(driver,'redemptions').list()).find(x=>x.code===first);
 assert.equal(used.status,'used');
 assert.equal(used.settlement,'pending');
 await action(admin,'merchant_settle',{merchant,id:used.id});
 assert((await action(cashierToken,'merchant_desk',{merchant})).settlement.some(x=>x.id===used.id&&x.settlement==='reconciled'));
 const stale=(await action(driver,'redeem',{wallet:wallet.id,reward,key:marker+'-vencido',station,points:1})).code;
 const rowStale=(await collection(admin,'redemptions').list()).find(x=>x.code===stale);
 await collection(root,'redemptions').update(rowStale.id,{offer_until:'2020-01-01'});
 const response=await action(cashierToken,'merchant_consume',{merchant,code:stale,station});
 assert.equal(response.receipt.status,'expired');
 assert.equal(response.consumed,false);
 const access=(await action(admin,'merchant_desk',{merchant})).staff.find(s=>s.email===email(cashier));
 await action(admin,'merchant_access',{merchant,id:access.id,active:false});
 await action(cashierToken,'merchant_lookup',{merchant,code:first},403);
});
await test('U11','Benefícios no celular: do eletroposto ao código, com uma só baixa, e atalho no Início',async()=>{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  p.setDefaultTimeout(12000);
  const name='Oferta geral QA '+marker;
  const balance=async()=>(await collection(driver,'wallets').list()).find(x=>x.program===general).balance;
  const before=await balance();
  const sent=[];
  p.on('request',r=>{if(r.url().endsWith('/ev/action')&&/"redeem"/.test(r.postData()||''))sent.push(r.url());});
  await login(p,'driver','/motorista');
  await page(p,'/motorista?aba=beneficios&ponto='+station);
  await p.locator('.bn-shop h3').getByText('Comércio QA '+marker,{exact:true}).waitFor();
  await p.locator('.bn-row',{hasText:name}).click();
  await p.locator('.bn-title').getByText(name,{exact:true}).waitFor();
  assert.equal(await p.locator('.bn-ticket').count(),0,'o código só existe depois do resgate');
  await p.locator('.bn-foot .btn-primary').dblclick();
  const code=(await p.locator('.bn-ticket strong').innerText()).trim();
  assert.equal(sent.length,1,'dois toques seguidos fazem um pedido só');
  assert.equal(await balance(),before-1);
  assert.equal((await collection(driver,'redemptions').list()).filter(x=>x.code===code).length,1);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.screenshot({path:join(evidence,'beneficios-codigo.png')});
  await page(p,'/motorista');
  await p.getByRole('heading',{level:1,name:'Seu código está pronto.',exact:true}).waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.screenshot({path:join(evidence,'inicio-codigo.png')});
  await p.getByRole('link',{name:'Mostrar código'}).click();
  assert.match(await p.locator('.bn-ticket strong').innerText(),/^EV-/);
  await p.keyboard.press('Escape');
  await p.waitForURL(url=>!url.searchParams.has('codigo'));
 }catch(error){
  await p.screenshot({path:join(evidence,'U11-beneficios.png')});
  throw error;
 }finally{await p.close();}
});
await test('FID01','cartão da rede: publicar, carimbar pela recarga, resgatar e validar',async()=>{
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 const d=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  p.setDefaultTimeout(12000);d.setDefaultTimeout(12000);
  p.on('dialog',x=>x.accept());
  await enter(p,operator,'/app/fidelidade');
  await p.getByRole('button',{name:'Cartão fidelidade',exact:true}).click();
  for(let i=0;i<5;i++)await p.getByRole('button',{name:'Menos recargas'}).click();
  await p.getByRole('button',{name:'Publicar cartão'}).click();
  await p.getByText('Cartão publicado. Já dá para juntar carimbos.').waitFor();
  await p.screenshot({path:join(evidence,'fidelidade-operadora.png'),fullPage:true});
  const rows=Array.from({length:5},(_,i)=>({external_id:'fid-'+i+marker,driver_id:email('driver'),unit,occurred:new Date().toISOString(),status:'confirmed',kwh:10,amount:10}));
  await action(operator,'import_sessions',{rows:rows.slice(0,4)});
  assert.equal((await action(driver,'loyalty_list')).cards.find(c=>c.owner==='network').done,4);
  await action(operator,'import_sessions',{rows:rows.slice(4)});
  await enter(d,driver,'/motorista?aba=beneficios');
  await d.locator('.loy-ticket').waitFor();
  assert.equal(await d.locator('.bn-ticket').count(),0,'o código só existe depois do resgate');
  await d.locator('.loy-ticket').getByRole('button',{name:'Resgatar'}).click();
  const code=(await d.locator('.bn-ticket strong').innerText()).trim();
  assert.match(code,/^EV-[A-Z0-9]{8}$/);
  assert(await d.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await d.screenshot({path:join(evidence,'fidelidade-codigo.png')});
  await p.getByRole('button',{name:'Resgates',exact:true}).click();
  const row=p.locator('.loym-list li',{hasText:code});
  await row.getByRole('button',{name:'Validar prêmio'}).click();
  await row.getByText('Usado',{exact:true}).waitFor();
  assert.equal((await action(driver,'loyalty_list')).prizes[0].state,'used');
 }catch(error){
  await p.screenshot({path:join(evidence,'FID01-operadora.png')});await d.screenshot({path:join(evidence,'FID01-motorista.png')});
  throw error;
 }finally{await p.close();await d.close();}
});
await test('FID02','cartão da loja: responsável publica, caixa carimba e o motorista vê na hora',async()=>{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const d=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  p.setDefaultTimeout(12000);d.setDefaultTimeout(12000);
  const access=(await action(admin,'merchant_desk',{merchant})).staff.find(s=>s.email===email('caixa-turno-2'));
  await enter(p,(await auth('caixa-turno-2')).token,'/comercio');
  await p.getByLabel('Código do vale').waitFor();
  assert.equal(await p.getByRole('button',{name:'Cartão da loja'}).count(),0,'só quem responde pela loja vê o cartão');
  await action(admin,'merchant_access',{merchant,id:access.id,active:true,owner:true});
  await p.reload();
  await p.getByRole('button',{name:'Cartão da loja'}).click();
  await p.getByLabel('Produto do prêmio').fill('Café');
  await p.getByRole('button',{name:'Publicar cartão'}).click();
  await p.getByText('Cartão publicado. Já dá para juntar carimbos.').waitFor();
  await enter(d,driver,'/motorista?aba=programas&carimbo=1');
  await d.waitForFunction(()=>/^\d{3} \d{3}$/.test(document.querySelector('.loy-pass strong')?.textContent||''));
  const code=await d.locator('.loy-pass strong').innerText();
  await p.getByRole('button',{name:'Balcão',exact:true}).click();
  await p.getByLabel('Código do cliente ou do vale').fill(code);
  await p.getByRole('button',{name:'Consultar código'}).click();
  await p.getByRole('button',{name:'Confirmar consumo e carimbar'}).click();
  await p.getByRole('heading',{name:'Carimbo 1 de 10, tudo certo.'}).waitFor();
  await p.screenshot({path:join(evidence,'fidelidade-balcao.png')});
  await d.getByText('Carimbo 1 de 10 em Comércio QA').waitFor();
  assert(await d.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await d.screenshot({path:join(evidence,'fidelidade-carimbo.png')});
  await p.getByLabel('Código do cliente ou do vale').fill((await action(driver,'loyalty_pass')).code);
  await p.getByRole('button',{name:'Consultar código'}).click();
  await p.getByText('Este cliente já ganhou o carimbo de hoje.').waitFor();
 }catch(error){
  await p.screenshot({path:join(evidence,'FID02-balcao.png')});await d.screenshot({path:join(evidence,'FID02-motorista.png')});
  throw error;
 }finally{await p.close();await d.close();}
});
await test('INI01','o cartão do Início tem tamanho fixo e leva ao cartão certo, e os avisos voltam para a tela de antes',async()=>{
 const m=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const d=await browser.newPage({viewport:{width:1366,height:900}});
 try{
  m.setDefaultTimeout(12000);d.setDefaultTimeout(12000);
  await calm(m);await calm(d);
  await enter(m,driver,'/motorista');await enter(d,driver,'/motorista');
  for(const p of [m,d]){const no=p.getByText('Recusar opcionais',{exact:true});if(await no.count())await no.click();}
  await m.getByText('1 de 2',{exact:false}).waitFor();
  const card=p=>p.locator('.loy-top'),size=p=>card(p).evaluate(e=>[e.offsetWidth,e.offsetHeight]);
  const first=await card(m).locator('strong').innerText();
  await m.getByRole('button',{name:'Próximo cartão'}).tap();
  assert.notEqual(await card(m).locator('strong').innerText(),first);
  await card(d).waitFor();
  const still=await size(d);
  await card(d).hover();
  await d.waitForTimeout(400);
  assert.deepEqual(await size(d),still,'o cartão não muda de tamanho com o mouse');
  for(const p of [m,d]){
   const name=await card(p).locator('strong').innerText();
   await card(p).getByRole('link',{name:'Ver cartão'}).click();
   await p.waitForURL('**cartao=**');
   await p.waitForFunction(()=>document.activeElement.id.startsWith('cartao-'));
   assert((await p.evaluate(()=>document.activeElement.innerText)).includes(name),'Ver cartão chega ao cartão certo');
  }
  await d.locator('.driver-nav').getByRole('button',{name:'Mapa',exact:true}).click();
  await d.waitForURL('**aba=mapa**');
  await d.locator('.pf-bell').click();
  await d.getByRole('button',{name:'Voltar ao Mapa'}).first().waitFor();
  await d.screenshot({path:join(evidence,'INI01-avisos.png')});
  await d.keyboard.press('Escape');
  await d.waitForURL('**aba=mapa**');
  await page(d,'/motorista?aba=avisos');
  await d.getByRole('button',{name:'Voltar ao Início'}).first().click();
  await d.locator('.home').waitFor();
 }catch(error){
  await m.screenshot({path:join(evidence,'INI01-celular.png')});await d.screenshot({path:join(evidence,'INI01-computador.png')});
  throw error;
 }finally{await m.close();await d.close();}
});
await test('OPE01','segunda rede isolada, suspensão, retomada e convite da equipe',async()=>{
 await request('/ev/company-request',{body:{name:'Rede vizinha '+marker,operator_name:'Operador vizinho',email:email('outra-rede'),password:secret}});
 const other=await auth('outra-rede');otherOperator=other.token;otherCompany=other.record.company;
 await action(otherOperator,'record_save',{collection:'units',name:'Antes da aprovação'},400);
 await action(admin,'company_approve',{id:otherCompany});
 assert(!(await collection(otherOperator,'sessions').list()).some(x=>x.company===company));
 assert(!(await collection(otherOperator,'redemptions').list()).some(x=>x.id===ticket.id));
 await action(admin,'user_create',{role:'operator',company:otherCompany,name:'Atendente QA',email:email('equipe')});
 const member=(await collection(root,'users').list()).find(u=>u.email===email('equipe'));
 assert(member, 'o convite deve provisionar o usuário');
 assert.equal(member.company,otherCompany);
 const companyName='Rede vizinha '+marker;
 await action(admin,'company_save',{id:otherCompany,name:companyName,status:'suspended'});
 await action(otherOperator,'record_save',{collection:'units',name:'Suspensa'},400);
 const desktop=await browser.newPage({viewport:{width:1366,height:900}});
 try{
  await enter(desktop,otherOperator,'/app/dashboard');
  await desktop.getByRole('heading',{name:'Acesso da operadora suspenso'}).waitFor();
  await action(admin,'company_save',{id:otherCompany,name:companyName,status:'active'});
  await desktop.reload();
  await desktop.locator('.hub-company').getByText(companyName,{exact:true}).waitFor();
 }finally{await desktop.close();}
 await action(otherOperator,'record_save',{collection:'units',name:'Rede retomada',status:'active'});
});
await test('OPE02','importação CSV na interface, duplicata, cancelamento e extratos',async()=>{
 const csv=(await readFile(new URL('./recargas-exemplo.csv',import.meta.url),'utf8'))
  .replaceAll(';MOTORISTA;',`;${email('driver')};`).replaceAll(';UNIDADE;',`;${unit};`);
 const rows=csv.trim().split(/\r?\n/);
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 try{
  await login(p,'operator','/app/dashboard');
  await page(p,'/app/importacao');
  const upload=(lines)=>p.locator('input[type=file]').setInputFiles({
   name:'recargas-exemplo.csv',mimeType:'text/csv',buffer:Buffer.from(lines.join('\n')),
  });
  await upload(rows);
  const confirm=p.getByRole('button',{name:'Confirmar importação'});
  await p.getByText('Energia inválida',{exact:true}).waitFor();
  assert(await confirm.isDisabled());
  await upload(rows.slice(0,-1));
  await confirm.click();
  await p.getByRole('alert').getByText(/unidade não encontrada/i).waitFor();
  assert(!(await collection(operator,'sessions').list()).some(s=>s.external_id==='qa-confirmada'));
  const driverWallets=()=>collection(driver,'wallets').list();
  const before=await driverWallets();
  await upload(rows.slice(0,-2));
  await p.getByText('Duplicada — ignorada',{exact:true}).waitFor();
  await confirm.click();
  await p.getByRole('status').getByText(/3 sessões importadas.*1 sem motorista/).waitFor();
  const after=await driverWallets();
  for(const wallet of before)assert(after.find(w=>w.id===wallet.id).balance>wallet.balance);
  const sessions=await collection(operator,'sessions').list();
  assert.equal(sessions.filter(s=>s.external_id==='qa-confirmada').length,1);
  assert.equal(sessions.find(s=>s.external_id==='qa-cancelada').status,'cancelled');
  assert(!sessions.find(s=>s.external_id==='qa-sem-motorista').driver);
  assert((await collection(admin,'audit_logs').list()).some(a=>a.action==='recargas.importadas'&&a.company===company));
 }catch(error){
  await p.screenshot({path:join(evidence,'OPE02-importacao.png')});
  throw error;
 }finally{await p.close();}
});
await test('U06','cadastro móvel com carro opcional e Google desativado',async()=>{
 for(const car of [false,true]){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
   p.setDefaultTimeout(8000);
   await page(p,'/cadastro-motorista');
   await p.locator('fieldset:not([disabled]) [name=email]').waitFor();
   const consent=p.getByText('Recusar opcionais',{exact:true});
   if(await consent.isVisible())await consent.click();
   await p.getByText(/Google indisponível/).waitFor();
   assert(await p.getByRole('button',{name:/Cadastrar-se com o Google/}).isDisabled());
   const role=car?'comcarro':'semcarro';
   await p.locator('[name=avatar]').setInputFiles(join(process.cwd(),'apps/web/public/flashub-192.png'));
   await p.locator('[name=name]').fill('Motorista Teste');
   await p.locator('[name=email]').fill(email(role));
   await p.locator('[name=password]').fill(secret);
   if(car){
    await p.locator('.signup-vehicle summary').click();
    await p.getByRole('button',{name:'BYD',exact:true}).click();
    await p.getByRole('button',{name:/Dolphin Mini/}).click();
    await p.locator('.signup-paints button').nth(1).click();
   }
   await p.getByRole('button',{name:'Criar conta de motorista'}).click();
   await p.waitForURL('**/motorista');
   const account=(await collection(root,'users').list()).find(user=>user.email===email(role));
   assert(account);
   const vehicle=(await collection(root,'hub_vehicles').list()).find(car=>car.owner===account.id);
   assert.equal(vehicle?.model??null,car?'Dolphin Mini':null);
   if(car)assert.equal(vehicle.color,'#171a20');
  }finally{await p.close()}
 }
});
await test('U07','cadastro de empresa em duas etapas mantém os dados ao revisar',async()=>{
 const p=await browser.newPage({viewport:{width:375,height:740}});
 try{
  p.setDefaultTimeout(8000);
  await page(p,'/cadastro-empresa');
  const consent=p.getByText('Recusar opcionais',{exact:true});
  if(await consent.isVisible())await consent.click();
  await p.locator('.network-chooser summary').click();
  await p.locator('.network-grid button').first().click();
  assert.equal(await p.locator('[name=name]').inputValue(),'Tupi');
  await p.locator('[name=name]').fill('Rede de teste');
  await p.getByRole('button',{name:'Continuar'}).click();
  await p.locator('[name=operator_name]').fill('Operador Teste');
  await p.locator('.review-company').click();
  await p.getByRole('button',{name:'Continuar'}).click();
  assert.equal(await p.locator('[name=operator_name]').inputValue(),'Operador Teste');
  await p.locator('[name=email]').fill(email('nova-rede'));
  await p.locator('[name=password]').fill(secret);
  await p.getByRole('button',{name:'Solicitar cadastro'}).click();
  await p.getByRole('heading',{name:'Cadastro recebido, agora é conosco.',exact:true}).waitFor();
 }finally{await p.close()}
});
await test('U08','animação de acesso pausa, retoma e respeita a redução de movimento',async()=>{
 const p=await browser.newPage({viewport:{width:390,height:844}});
 try{
   await page(p,'/login');
   const canvas=p.locator('.login-energy canvas');
   await p.getByRole('button',{name:'Pausar animação'}).click();
   await p.locator('canvas[data-paused=true]').waitFor();
   const paused=await canvas.evaluate(c=>c.toDataURL());
   await p.waitForTimeout(200);
   assert(paused===await canvas.evaluate(c=>c.toDataURL()));
   await p.getByRole('button',{name:'Retomar animação'}).click();
   await p.waitForFunction(initial=>document.querySelector('.login-energy canvas').toDataURL()!==initial,paused,{timeout:3000});
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.locator('.login-energy .brand-mark').waitFor();
   assert(!(await canvas.isVisible()));
   await p.locator('.access-home').click();
   await p.waitForURL(base+'/');
 }finally{await p.close()}
});
await test('U04','páginas públicas e encaminhamento de visitante para a entrada',async()=>{
 assert(browser);
 const p=await browser.newPage();
 try{
 for(const path of ['/','/login','/cadastro-empresa','/duvidas','/privacidade','/termos']){
   const response=await p.goto(base+path,{waitUntil:'domcontentloaded'});
   assert.equal(response.status(),200);
 }
 await page(p,'/app/dashboard');
 await p.waitForURL('**/login',{timeout:8000});
 }finally{await p.close();}
});
await test('U03','login de administração e carregamento dos painéis',async()=>{
 assert(browser);
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 try{
 await login(p,'admin','/admin');
 await p.locator('html.dark').waitFor();
 await p.screenshot({path:join(evidence,'tema-admin.png')});
 const nav=p.getByRole('navigation',{name:'Administração'});
 await nav.waitFor({timeout:8000});
 const labels=await nav.getByRole('button').allTextContents();
 assert(labels.length>=8);
 for(const [i,label] of labels.entries()){
   const button=nav.getByRole('button').nth(i); await button.click();
   await p.locator('main h1').first().waitFor({timeout:8000});
   assert(!(await p.locator('main').innerText()).includes('Não foi possível carregar os registros administrativos'),label);
 }
 console.log('ADMIN abas: '+labels.join(' | '));
 }finally{await p.close();}
});
await test('U10','histórico mantém a última recarga em destaque ao consultar as anteriores',async()=>{
 const rows=Array.from({length:11},(_,i)=>({
  external_id:'historico-'+i+marker,driver_id:email('driver'),unit,
  occurred:new Date(Date.now()-(i+1)*86400000).toISOString(),status:'confirmed',kwh:10+i,amount:12+i
 }));
 assert.equal((await action(operator,'import_sessions',{rows})).imported,11);
 await driverPage.setViewportSize({width:390,height:844});
 await page(driverPage,'/motorista');
 const summary=driverPage.locator('.charge-summary');
 const bars=summary.locator('.charge-bars button');
 await bars.last().waitFor({timeout:10000});
 assert.equal(await bars.count(),12);
 assert.equal(await bars.last().getAttribute('aria-current'),'true');
 await summary.evaluate(el=>el.scrollIntoView({block:'center'}));
 { const theme='dark';
  await driverPage.locator('html.'+theme).waitFor({timeout:5000});
  await driverPage.waitForTimeout(500);
  await summary.screenshot({path:join(evidence,'recargas-'+theme+'.png')});
  const colors=()=>bars.locator('span').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).backgroundColor));
  const initial=await colors();
  assert.notEqual(initial[0],initial.at(-1));
  await summary.getByText('Total em ').waitFor({timeout:3000});
  await bars.first().click();
  assert.equal(await bars.first().getAttribute('aria-pressed'),'true');
  assert.deepEqual(await colors(),initial);
  assert.match(await bars.first().locator('span').evaluate(el=>getComputedStyle(el).boxShadow),/inset/);
  assert.equal(await summary.locator('.charge-week [data-now]').count(),1);
  await bars.last().click();
  await summary.getByText('Última recarga').waitFor({timeout:3000});
  assert.equal(await driverPage.locator('.theme-switch').count(),0);
 }
});
await test('NET01','operadora liga a rede, e a recarga do cliente chega sozinha na tela, com pontos e cancelamento',async()=>{
 const address=email('redes');
 await registerDriver('Cliente Redes QA',address);
 const {token}=await auth('redes');
 await action(token,'vehicle_save',{brand:'BYD',model:'Dolphin',body:'hatch',color:'#123456'});
 const network=createNetwork({port:Number(process.env.QA_NETWORK_PORT),party:'QAA',places:['Posto QA']});
 await network.listen();
 const p=await browser.newPage({viewport:{width:1366,height:900}}),d=await browser.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(12000);d.setDefaultTimeout(12000);
 try{
  await enter(p,operator,'/app/conexao');
  await p.getByRole('heading',{name:'Falta a identidade da rede'}).waitFor();
  const brand=await collection(root,'station_operators').save({name:'Rede QA '+marker,status:'active',color:'#6340b8'});
  await collection(root,'companies').update(company,{station_operator:brand.id});
  await p.reload();
  await p.getByText('Recusar opcionais',{exact:true}).click();
  await p.getByLabel('Endereço das versões').fill(network.versions);
  await p.getByLabel(/^Chave da rede/).fill('chave-errada-'+marker);
  await p.getByLabel(/Existe um acordo/).check();
  await p.getByRole('button',{name:'Ligar',exact:true}).click();
  await p.getByText('A troca de chaves não terminou.').waitFor();
  await p.getByRole('button',{name:'Trocar endereço ou chave'}).click();
  await p.getByLabel(/^Chave da rede/).fill(network.state.invite);
  await p.getByRole('button',{name:'Ligar',exact:true}).click();
  await p.getByRole('button',{name:'Conferir recarga de teste'}).waitFor();
  await network.publish(network.record({client:{uid:'t',contract:'TESTE'},kwh:5}));
  await p.getByRole('button',{name:'Conferir recarga de teste'}).click();
  await p.getByRole('button',{name:'Colocar no ar'}).click();
  await p.getByRole('heading',{name:'No ar',exact:true}).waitFor();
  await p.getByLabel('Lista de clientes').setInputFiles({name:'clientes.csv',mimeType:'text/csv',buffer:Buffer.from('codigo;nome;email;cpf\nQA-1;Cliente Redes QA;'+address+';\nQA-2;Sem contato;;\n')});
  await p.getByText('Linha 3, Sem contato').waitFor();
  const client={uid:'cartao-1',contract:'QA-1'};
  await enter(d,token,'/motorista?aba=perfil');
  await d.getByText('Recusar opcionais',{exact:true}).click();
  await touch(d,'connections','Ver o lado esquerdo');
  await d.getByRole('heading',{name:/Encontramos sua conta/}).waitFor();
  await d.getByRole('button',{name:'Conectar',exact:true}).first().click();
  await d.getByText('Nenhuma recarga agora').waitFor();
  await d.waitForTimeout(600);
  const {id}=await network.charge.start({client,place:0});
  await d.getByText('Recarregando agora').waitFor();
  await network.charge.grow(id,12.5);
  await d.locator('.nw-meter').getByText('12,5').first().waitFor();
  const {cdr}=await network.charge.finish(id);
  await d.getByText('Recarga confirmada').waitFor();
  const row=d.locator('.nw-charge').first();
  await row.getByText('+25 pontos').waitFor();
  await network.publish(cdr);
  assert.equal(await d.locator('.nw-charge').count(),1,'o mesmo registro duas vezes conta uma vez');
  await d.screenshot({path:join(evidence,'NET01-motorista.png'),fullPage:true});
  await network.credit(cdr);
  await row.getByText('Cancelada').waitFor();
  assert.equal(await d.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await p.reload();await p.locator('.nm-health').waitFor();
  assert.equal((await p.content()).includes(network.state.token),false,'a chave não aparece na página');
  await p.screenshot({path:join(evidence,'NET01-operadora.png'),fullPage:true});
 }catch(error){
  await p.screenshot({path:join(evidence,'NET01-operadora.png'),fullPage:true});await d.screenshot({path:join(evidence,'NET01-motorista.png'),fullPage:true});
  throw error;
 }finally{await p.close();await d.close();await network.close();}
});
await test('IND01','amigo cria a conta pelo link, recarrega, os dois ganham e o cancelamento desfaz',async()=>{
 await registerDriver('Convidante Silva QA',email('convida'));
 const {token}=await known('convida');
 const {code}=await action(token,'invite_status');
 // The scenarios before this one use up the password attempts of the minute, and the friend needs one to sign up.
 const p=await browser.newPage({viewport:{width:390,height:844}}),d=await browser.newPage({viewport:{width:1366,height:900}});
 p.setDefaultTimeout(12000);d.setDefaultTimeout(12000);
 try{
  await enter(d,token,'/motorista?aba=perfil&area=indicacoes');
  await d.getByText('Recusar opcionais',{exact:true}).click();
  await d.getByText('/convite/'+code).waitFor();
  await page(p,'/convite/'+code);
  await p.getByRole('heading',{name:/Convidante convidou você/}).waitFor();
  assert.equal((await p.content()).includes('Silva'),false,'a página do convite mostra só o primeiro nome');
  await p.getByText('Recusar opcionais',{exact:true}).click();
  await p.getByRole('link',{name:'Criar minha conta'}).click();
  await p.locator('fieldset:not([disabled]) [name=name]').waitFor();
  await p.locator('[name=avatar]').setInputFiles(join(process.cwd(),'apps/web/public/flashub-192.png'));
  await p.locator('[name=name]').fill('Amigo Souza QA');
  await p.locator('[name=email]').fill(email('amigo'));
  await p.locator('[name=password]').fill(secret);
  await p.getByRole('button',{name:'Criar conta de motorista'}).click();
  await p.waitForURL('**/motorista**');
  const guest=d.locator('.pf-guests [data-item]');
  await guest.getByText('Amigo',{exact:true}).waitFor();
  const {token:friend,record}=await known('amigo');
  await collection(root,'users').update(record.id,{verified:true});
  await action(friend,'vehicle_save',{brand:'BYD',model:'Dolphin',body:'hatch',color:'#123456'});
  await action(friend,'program_join',{program:network});
  await new Promise(r=>setTimeout(r,1100));
  assert.equal((await action(operator,'import_sessions',{rows:[{external_id:'convite-'+marker,driver_id:email('amigo'),unit,occurred:new Date().toISOString(),status:'confirmed',kwh:20,amount:30}]})).imported,1);
  await guest.getByText('+10 pontos para cada um').waitFor();
  const points=async who=>(await collection(who,'wallets').list()).find(w=>w.program===network)?.balance??0;
  assert.equal(await points(token),10,'quem convidou ganha uma carteira aberta e os pontos');
  await d.screenshot({path:join(evidence,'IND01-indicacoes.png'),fullPage:true});
  await d.locator('.pf-bell').click();
  const notice=d.locator('.pf-notice').filter({hasText:'Amigo fez a primeira recarga'});
  await notice.getByRole('link').click();
  await d.locator('.pf-guests [data-arrived]').waitFor();
  const charge=(await collection(operator,'sessions').list()).find(x=>x.external_id==='convite-'+marker);
  await action(operator,'cancel_session',{id:charge.id});
  assert.equal(await points(token),0);
  await guest.getByText(/Restam 30 dias/).waitFor();
 }catch(error){
  await p.screenshot({path:join(evidence,'IND01-amigo.png')});await d.screenshot({path:join(evidence,'IND01-convidante.png')});
  throw error;
 }finally{await p.close();await d.close();}
});
await test('PRF01','garagem abre as quatro áreas, a loja e a coleção, o endereço acompanha e cada dado salva sozinho',async()=>{
 const p=await browser.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(12000);
 try{
  const {token}=await known('convida');
  await enter(p,token,'/motorista?aba=perfil');
  await p.getByText('Recusar opcionais',{exact:true}).click();
  const left='Ver o lado esquerdo',middle='Ver o carro',right='Ver o lado direito';
  for(const [stop,area,side] of [['connections','conexoes',left],['referrals','indicacoes',left],['data','dados',middle],['achievements','conquistas',right]]){
   await touch(p,stop,side);
   await p.waitForURL('**area='+area+'**');
   await p.goBack();
   await p.locator('.garage-stage:not([data-area])').waitFor();
  }
  for(const [stop,text,side] of [['loja','Toque em um item para provar',right],['colecao','Toque em um item para usar',left]]){
   await touch(p,stop,side);
   await p.waitForURL('**garagem='+stop+'**');
   await p.getByText(text).waitFor();
   await p.getByRole('button',{name:'Garagem',exact:true}).click();
   await p.locator('.garage-stage:not([data-shop])').waitFor();
  }
  await touch(p,'data',middle);
  await p.locator('[data-item=phone]').click();
  await p.locator('#pf-phone').fill('119');
  await p.getByRole('button',{name:'Salvar',exact:true}).click();
  await p.getByRole('alert').waitFor();
  assert.equal(await p.locator('#pf-phone').inputValue(),'(11) 9','o erro mantém o que foi escrito');
  await p.locator('#pf-phone').fill('11987654321');
  await p.getByRole('button',{name:'Salvar',exact:true}).click();
  await p.getByText('Telefone salvo.').waitFor();
  await p.getByRole('button',{name:'Desfazer'}).click();
  await p.getByText('Voltou como estava.').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
 }catch(error){await p.screenshot({path:join(evidence,'PRF01.png')});throw error;}
 finally{await p.close();}
});
await test('LOJ01','loja prova sem gastar, resgata, avisa a falha e a falta de pontos, e a coleção usa na hora',async()=>{
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 p.setDefaultTimeout(12000);
 const save=item=>action(admin,'garage_save',{kind:'light',design:'solid',active:true,...item});
 const list=async()=>action(driver,'garage_list');
 try{
  const paid={name:'Luz paga QA',color:'#a1b2c3',cost:1},moved={name:'Luz mudou QA',color:'#b1c2d3',cost:1};
  const {id}=await save(paid),changed=await save(moved);
  await save({name:'Luz grátis QA',color:'#c1d2e3',cost:0});
  await save({name:'Luz cara QA',color:'#d1e2f3',cost:999999});
  const before=await list();
  assert(before.balance>=1,'o cenário precisa de saldo');
  await calm(p);
  await enter(p,driver,'/motorista?aba=perfil&garagem=loja');
  await p.getByText('Recusar opcionais',{exact:true}).click();
  await p.getByRole('button',{name:'Iluminação',exact:true}).click();
  const tile=name=>p.locator('.gs-tile',{hasText:name});
  await tile(paid.name).click();
  await p.getByText('Provando: '+paid.name).waitFor();
  await p.getByRole('button',{name:'Tirar',exact:true}).click();
  await p.getByText('Provando').waitFor({state:'detached'});
  assert.equal((await list()).balance,before.balance,'provar não gasta pontos');
  await tile('Luz cara QA').click();
  await p.getByRole('link',{name:'Ver onde recarregar'}).waitFor();
  await save({...moved,...changed,cost:2,version:1});
  await tile(moved.name).click();
  await p.getByRole('button',{name:'Resgatar por 1 pt',exact:true}).click();
  await p.locator('.gs-issue').getByText('O preço ou o item mudou').waitFor();
  assert.equal((await list()).balance,before.balance,'a falha não gasta pontos');
  await tile('Luz grátis QA').click();
  await p.getByRole('button',{name:'Pegar grátis'}).click();
  await p.getByText('Luz grátis QA já está na sua garagem.').waitFor();
  await tile(paid.name).click();
  await p.locator('.gs-pay .pf-main').click();
  await p.getByText(paid.name+' já está na sua garagem.').waitFor();
  const after=await list();
  assert.equal(after.balance,before.balance-1);
  assert(after.items.some(i=>i.id===id&&i.equipped));
  await p.screenshot({path:join(evidence,'LOJ01-loja.png')});
  await p.getByRole('button',{name:'Minha coleção'}).click();
  await tile('Luz grátis QA').click();
  await tile('Luz grátis QA').getByText('Em uso').waitFor();
  assert((await list()).items.some(i=>i.name==='Luz grátis QA'&&i.equipped));
 }catch(error){await p.screenshot({path:join(evidence,'LOJ01.png')});throw error;}
 finally{await p.close();}
});
await test('CTA01','menu Conta abre por teclado, fecha com Esc e leva a dados, ajuda e saída',async()=>{
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 p.setDefaultTimeout(12000);
 try{
  await calm(p);
  await enter(p,driver,'/motorista?aba=mapa');
  await p.getByText('Recusar opcionais',{exact:true}).click();
  const menu=p.getByRole('button',{name:'Conta',exact:true});
  await menu.focus();
  await p.keyboard.press('Enter');
  await p.getByRole('menuitem',{name:'Dúvidas'}).waitFor();
  await p.keyboard.press('Escape');
  await p.getByRole('menu').waitFor({state:'detached'});
  assert(await menu.evaluate(e=>e===document.activeElement),'Esc devolve o foco ao botão');
  await menu.click();
  await p.getByRole('menuitem',{name:'Meus dados'}).click();
  await p.waitForURL('**area=dados**');
  await p.getByText(/^Brasão de/).first().waitFor();
  await menu.click();
  await p.getByRole('menuitem',{name:'Dúvidas'}).click();
  await p.waitForURL('**/duvidas');
  await page(p,'/motorista');
  await menu.click();
  await p.getByRole('menuitem',{name:'Sair',exact:true}).click();
  await p.waitForURL('**/login');
 }catch(error){await p.screenshot({path:join(evidence,'CTA01.png')});throw error;}
 finally{await p.close();}
});
await test('PRF02','avisos marcam um, todos e desfazem; o desbloqueio aparece uma vez só',async()=>{
 const p=await browser.newPage({viewport:{width:1366,height:900}});
 p.setDefaultTimeout(12000);
 try{
  await registerDriver('Conquista QA',email('conquista'));
  const {token,record}=await known('conquista');
  await action(token,'vehicle_save',{brand:'BYD',model:'Dolphin',body:'hatch',color:'#123456'});
  await action(token,'program_join',{program:network});
  await collection(root,'notifications').save({user:record.id,title:'Aviso antigo',body:'Sem tipo.',read:false});
  await enter(p,token,'/motorista?aba=avisos');
  await p.getByText('Recusar opcionais',{exact:true}).click();
  const old=p.locator('.pf-notice').filter({hasText:'Aviso antigo'});
  await old.waitFor();
  assert.equal(await old.getByRole('link').count(),0,'sem destino certo, sem botão');
  await new Promise(r=>setTimeout(r,1100));
  assert.equal((await action(operator,'import_sessions',{rows:[{external_id:'brasao-'+marker,driver_id:email('conquista'),unit,occurred:new Date().toISOString(),status:'confirmed',kwh:12,amount:20}]})).imported,1);
  const moment=p.getByRole('dialog',{name:/é sua/});
  await moment.waitFor();
  const box=await moment.boundingBox();
  assert.deepEqual([box.width,box.height],[1366,900],'o desbloqueio ocupa a tela toda');
  await p.waitForTimeout(2000);
  await p.screenshot({path:join(evidence,'PRF02-desbloqueio.png')});
  await moment.getByRole('button',{name:'Guardar na estante'}).click();
  await p.waitForURL('**area=conquistas**');
  await moment.waitFor({state:'detached'});
  await page(p,'/motorista?aba=avisos');
  await p.locator('.pf-notice[data-new]').first().waitFor();
  await p.waitForTimeout(2500);
  assert.equal(await moment.count(),0,'a mesma conquista não aparece de novo');
  const fresh=p.locator('.pf-notice[data-new]');
  const total=await fresh.count();
  await p.getByRole('button',{name:/Marcar como visto/}).first().click();
  await p.waitForFunction(n=>document.querySelectorAll('.pf-notice[data-new]').length===n,total-1);
  await p.getByRole('button',{name:'Marcar todos'}).click();
  await p.waitForFunction(()=>!document.querySelector('.pf-notice[data-new]'));
  const unread=async()=>(await collection(token,'notifications').list()).filter(n=>!n.read).length;
  await p.waitForTimeout(500);
  assert.equal(await unread(),0);
  await p.getByRole('button',{name:'Desfazer'}).click();
  await p.waitForFunction(n=>document.querySelectorAll('.pf-notice[data-new]').length===n,total-1);
 }catch(error){await p.screenshot({path:join(evidence,'PRF02.png')});throw error;}
 finally{await p.close();}
});
await test('EML01','os links do e-mail confirmam a conta e trocam a senha, uma vez cada',async()=>{
 const address=email('correio'),data=new FormData();
 for(const [k,v] of Object.entries({name:'Correio QA',email:address,password:secret}))data.append(k,v);
 data.append('avatar',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6kYAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'teste.png');
 await request('/ev/signup',{body:data});
 const verified=async()=>(await collection(root,'users').list()).find(u=>u.email===address).verified;
 const confirm=await linkTo(address,'magiclink');
 const p=await browser.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(12000);
 try{
  await calm(p);
  await p.goto(confirm);
  await p.getByText('Recusar opcionais',{exact:true}).click();
  const go=p.getByRole('button',{name:'Confirmar meu e-mail'});
  await p.locator('fieldset:not([disabled])').waitFor();
  assert.equal(await verified(),false,'abrir o endereço ainda não confirma');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await p.screenshot({path:join(evidence,'EML01-confirmar.png')});
  await go.click();await p.waitForURL('**/motorista');
  assert.equal(await verified(),true);
  await p.evaluate(()=>localStorage.clear());
  await p.goto(confirm);await go.click();
  await p.getByText('Este link já foi usado ou passou do prazo').waitFor();
  // A new password, asked at the entrance.
  await p.goto(base+'/login');await p.locator('fieldset:not([disabled]) [name=email]').waitFor();
  await p.getByText('Esqueci minha senha').click();
  await p.locator('[name=email]').fill(address);
  await p.getByRole('button',{name:'Enviar link'}).click();
  await p.goto(await linkTo(address,'recovery'));
  const fresh='nova-'+randomUUID();
  await p.locator('fieldset:not([disabled]) [name=password]').fill(fresh);await p.locator('[name=again]').fill(fresh+'x');
  await p.getByRole('button',{name:'Salvar senha'}).click();
  await p.getByText('As duas senhas precisam ser iguais.').waitFor();
  await p.screenshot({path:join(evidence,'EML01-senha.png')});
  await p.locator('[name=again]').fill(fresh);
  await p.getByRole('button',{name:'Salvar senha'}).click();await p.waitForURL('**/motorista');
  await desk.signIn(address,fresh);
  await assert.rejects(desk.signIn(address,secret),'a senha antiga deixa de valer');
 }finally{await p.close();}
});
await test('U09','cadastro, saída e novo login com provedor Google simulado',()=>testGoogleFlow({base,browser,email,desk}));
await browser?.close();
post.close();
await desk.close();
console.log('TOTAL '+suite.filter(Boolean).length+'/'+suite.length);
if(suite.includes(false))process.exitCode=1;
