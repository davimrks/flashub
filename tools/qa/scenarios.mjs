import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { testGoogleFlow } from './oauth.mjs';
import { chromium } from 'playwright-core';

const base=process.env.QA_WEB;
const evidence=process.env.QA_EVIDENCE_DIR;
await mkdir(evidence,{recursive:true});
const api=base+'/hcgi/platform/api';
const marker=randomUUID().slice(0,8);
const email=role=>role+'-'+marker+'@example.test';
const secret=randomUUID();
const suite=[];
async function test(id, label, fn){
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
const auth=(role, collection='users')=>request('/collections/'+collection+'/auth-with-password',{body:{identity:email(role),password:secret}});
const collection=(token,name)=>({
 list: async()=> (await request('/collections/'+name+'/records?perPage=200',{token})).items,
 save: (body)=>request('/collections/'+name+'/records',{token,body}),
 update: (id,body)=>request('/collections/'+name+'/records/'+id,{token,body,method:'PATCH'}),
});
const action=(token,action,fields={},status=200)=>request('/ev/action',{token,body:{action,...fields},status});
const root=(await request('/collections/_superusers/auth-with-password',{body:{identity:process.env.PB_SUPERUSER_EMAIL,password:process.env.PB_SUPERUSER_PASSWORD}})).token;
await collection(root,'users').save({name:'Gestão QA',email:email('admin'),role:'admin',verified:true,password:secret,passwordConfirm:secret});
const {token:admin}=await auth('admin');
let operator, company, driver, driverRecord, network, general, unit, campaign, session, station, merchant, offer, ticket;
let browser;
browser=await chromium.launch({channel:process.env.QA_CHROME_CHANNEL||undefined,headless:true,args:['--enable-unsafe-swiftshader']});
const driverPage=browser?await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true}):null;
const page=async(p,path)=>{await p.goto(base+path,{waitUntil:'domcontentloaded'});};
const login=async(p,role,path)=>{
  await page(p,'/login');
  await p.locator('fieldset:not([disabled]) [name=email]').waitFor();
  const consent=p.getByText('Recusar opcionais',{exact:true}); if(await consent.isVisible())await consent.click();
  await p.locator('[name=email]').fill(email(role));
  await p.locator('[name=password]').fill(secret);
  const result=p.waitForResponse(r=>r.url().endsWith('/auth-with-password'));
  await p.getByRole('button',{name:'Entrar na plataforma'}).click();
  assert.equal((await result).status(),200,'Resposta ao entrar como '+role);
  await p.waitForURL('**'+path);
};
/** Enters with a token that already exists. The server limits password attempts, and only the login scenarios need them. */
const enter=async(p,token,path)=>{
  const {record}=await request('/collections/users/auth-refresh',{token,method:'POST'});
  await page(p,'/login');
  await p.evaluate(([token,record])=>localStorage.setItem('pocketbase_auth',JSON.stringify({token,record})),[token,record]);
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
 const data=new FormData(); data.append('name',name); data.append('email',address); data.append('password',secret); data.append('passwordConfirm',secret);
 data.append('avatar',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6kYAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'teste.png');
 const record=await request('/collections/users/records',{body:data});
 await collection(root,'users').update(record.id,{verified:true});
 return record;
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
 assert((await collection(driver,'notifications').list()).some(n=>n.title==='Você recebeu pontos'));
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
    await lane.scrollIntoViewIfNeeded();
    const box=await lane.boundingBox(),client=await p.context().newCDPSession(p);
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
   await p.getByRole('button',{name:'Extrato completo'}).click();
   const all=p.getByRole('dialog',{name:'Extrato de pontos'});
   await all.waitFor();
   assert.match(await all.innerText(),/••••/);
   await all.getByLabel('Programa').selectOption('all');
   await all.getByRole('button',{name:'Entradas'}).click();
   assert(await all.locator('.move').count()>0);
   assert.equal(await all.locator('.move-sign:not([data-in])').count(),0);
   await p.keyboard.press('Escape');
   await all.waitFor({state:'detached'});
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
 await collection(root,'users').update(user.id,{password:secret,passwordConfirm:secret});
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
 const hero=driverPage.locator('.rank-hero');
 await hero.waitFor({timeout:8000});
 // Ana has 31 kWh, Leo 15 and Marina 3: twelve to go, and the third prize is hers for now.
 assert.match(await hero.locator('.rank-say p').innerText(),/12 kWh/);
 assert.match(await driverPage.locator('.rank-mine').innerText(),/50,00/);
 assert.equal(await driverPage.locator('.rank-pay [data-mine]').count(),1);
 assert.equal(await driverPage.locator('.rank-podium li').count(),3);
 await driverPage.getByText('Ver as regras').click();
 await driverPage.locator('.prize-rules').waitFor();
 await driverPage.getByText('Ver as regras').click();
 assert(await driverPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await driverPage.evaluate(()=>document.documentElement.dataset.theme),'cream');
 await driverPage.screenshot({path:join(evidence,'rank-mobile.png'),fullPage:true});
 await driverPage.setViewportSize({width:1440,height:960});
 await driverPage.getByRole('link',{name:'Ranking livre'}).click();
 await driverPage.locator('.rank-list .rank-rows li').first().waitFor({timeout:8000}).catch(()=>{});
 await driverPage.getByRole('button',{name:'Mais opções'}).click();
 await driverPage.getByRole('button',{name:'Recargas',exact:true}).click();
 await driverPage.getByText('Recargas, últimos 30 dias, carros elétricos').waitFor({timeout:8000});
 await driverPage.waitForTimeout(800);
 await driverPage.screenshot({path:join(evidence,'rank-desktop.png'),fullPage:true});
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
await test('U09','cadastro, saída e novo login com provedor Google simulado',()=>testGoogleFlow({base,browser,request,root,email,collection}));
await browser?.close();
console.log('TOTAL '+suite.filter(Boolean).length+'/'+suite.length);
if(suite.includes(false))process.exitCode=1;
