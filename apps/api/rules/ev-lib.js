function syncAchievements(app, userId) {
  const find=(c,id)=>app.findRecordById(c,String(id||''));
  const list=(c,f,p={})=>app.findRecordsByFilter(c,f,'',0,0,p);
  const first=(c,f,p={})=>list(c,f,p)[0];
  const make=(c,data)=>{const r=new Record(app.findCollectionByNameOrId(c));Object.keys(data).forEach(k=>r.set(k,data[k]));app.save(r);return r;};
  const patch=(r,data)=>{Object.keys(data).forEach(k=>r.set(k,data[k]));app.save(r);return r;};
  const drivers=list('drivers','user = {:u}',{u:userId});
  let charges=0,kwh=0;const stationsSet={};
  drivers.forEach(dr=>{
    const sess=list('sessions','driver = {:d} && status = "confirmed"',{d:dr.id});
    charges+=sess.length;
    sess.forEach(s=>{kwh+=s.getFloat('kwh');const u=s.getString('unit');if(u)stationsSet[u]=true;});
  });
  const stations=Object.keys(stationsSet).length;
  const statFor=(cat)=>cat==='charges'?charges:cat==='energy'?kwh:stations;
  const defs=list('achievements','id != ""');
  defs.sort((a,b)=>{const ca=a.getString('category'),cb=b.getString('category');if(ca!==cb)return ca<cb?-1:1;return a.getInt('level')-b.getInt('level');});
  const general=first('programs','scope = "general" && status = "active"');
  const newlyUnlocked=[];
  // Before the field exists, only what was unlocked by this very request is news.
  const tracks=!!app.findCollectionByNameOrId('user_achievements').fields?.getByName('seen');
  const fresh=[];
  const { experience, medalXP } = require(__hooks + '/progression.js');
  const result=defs.flatMap(def=>{
    const cat=def.getString('category');
    const threshold=def.getInt('threshold');
    const current=statFor(cat);
    const existing=first('user_achievements','user = {:u} && achievement = {:a}',{u:userId,a:def.id});
    const active=def.getString('status')!=='inactive';
    if(!active&&!existing)return [];
    const met=current>=threshold&&active;
    let unlockedAt=existing?existing.getString('unlocked_at'):'';
    if(met&&!existing){
        const ua=make('user_achievements',{user:userId,achievement:def.id,unlocked_at:new Date().toISOString()});
        unlockedAt=ua.getString('unlocked_at');
        fresh.push(def.id);
        newlyUnlocked.push({id:def.id,name:def.getString('name'),category:cat,points_reward:def.getInt('points_reward')});
        const reward=def.getInt('points_reward');
        if(reward>0&&general){
          const key='achievement:'+def.id+':'+userId;
          if(!first('points','key = {:k}',{k:key})){
            let w=first('wallets','user = {:u} && program = {:p}',{u:userId,p:general.id});
            if(!w)w=make('wallets',{company:'',user:userId,driver:'',program:general.id,scope:'general',balance:0});
            const days=general.getInt('validity_days');
            make('points',{company:'',wallet:w.id,amount:reward,key,reason:'Conquista: '+def.getString('name'),expires:days?new Date(Date.now()+days*86400000).toISOString():''});
            patch(w,{balance:w.getFloat('balance')+reward});
          }
        }
        make('notifications',{company:'',user:userId,title:'Nova conquista desbloqueada!',body:def.getString('name')+(general&&def.getInt('points_reward')>0?' · '+def.getInt('points_reward')+' pontos na carteira Flashub Rewards':''),read:false,kind:'medal',target:def.id});
    }
    if(tracks&&existing&&!existing.getString('seen'))fresh.push(def.id);
    return [{id:def.id,category:cat,xp:medalXP(def.getInt('level')),level:def.getInt('level'),threshold,name:def.getString('name'),description:def.getString('description'),points_reward:def.getInt('points_reward'),current,unlocked:met||!!existing,unlocked_at:unlockedAt}];
  });
  return {xp:experience(charges,kwh,stations,result),stats:{charges,kwh,stations},achievements:result,newlyUnlocked,fresh,totalUnlocked:result.filter(a=>a.unlocked).length,totalAvailable:result.length};
}
module.exports = {
  syncAchievements: syncAchievements,
  /** `inside` only exists when the server itself calls: a request never reaches it. */
  execute: function(app, actor, action, d, inside) {
    const find=(c,id)=>app.findRecordById(c,String(id||''));
    const list=(c,f,p={})=>app.findRecordsByFilter(c,f,'',0,0,p);
    const first=(c,f,p={})=>list(c,f,p)[0];
    const make=(c,data)=>{const r=new Record(app.findCollectionByNameOrId(c));Object.keys(data).forEach(k=>r.set(k,data[k]));app.save(r);return r;};
    const patch=(r,data)=>{Object.keys(data).forEach(k=>r.set(k,data[k]));app.save(r);return r;};
    const role=actor.getString('role')||'driver';
    const isAdmin=role==='admin';
    // A driver has no company, and says which network the request is about.
    const cid=isAdmin||(role==='driver'&&action.startsWith('network_'))?String(d.company||actor.getString('company')):actor.getString('company');
    const fail=(message)=>{throw new BadRequestError(message);};
    const company=()=>{if(!cid)fail('Nenhuma empresa associada à sua conta.');const c=find('companies',cid);if(!isAdmin&&c.getString('status')!=='active')fail('Empresa suspensa. Entre em contato com a administração.');return c;};
    const operator=()=>{if(isAdmin)return;if(role!=='operator')throw new ForbiddenError('Acesso exclusivo do operador.');company();};
    const owned=(c,id)=>{const r=find(c,id);if(!isAdmin&&r.getString('company')!==cid)throw new ForbiddenError('Registro de outra empresa.');return r;};
    const audit=(name,r,details={})=>make('audit_logs',{company:cid,actor:actor.id,action:name,entity:r.collection().name,entity_id:r.id,details});
    const num=(v)=>{const n=Number(v||0);if(!isFinite(n)||n<0)fail('Informe um número válido, maior ou igual a zero.');return n;};
    const clean=(v)=>String(v||'').trim();
    const wallet=(driver,program)=>{
      const scope=program.getString('scope');const user=driver.getString('user');
      let w=scope==='general'&&user?first('wallets','user = {:u} && program = {:p}',{u:user,p:program.id}):first('wallets','driver = {:d} && program = {:p}',{d:driver.id,p:program.id});
      if(!w)w=make('wallets',{company:scope==='general'?'':driver.getString('company'),driver:scope==='general'&&user?'':driver.id,user,program:program.id,scope,balance:0});return w;
    };
    const expire=(w)=>{
      const ledger=app.findRecordsByFilter('points','wallet = {:w}','created,id',0,0,{w:w.id});
      const lots=[];let debt=0;
      ledger.forEach(p=>{let amount=p.getFloat('amount');if(amount>0){const paid=Math.min(debt,amount);debt-=paid;lots.push({record:p,left:amount-paid});}else if(amount<0){let debit=-amount;const key=p.getString('key');const target=key.startsWith('cancel:')?key.slice(7):key.startsWith('expiry:')?key.slice(7):'';const order=target?[...lots.filter(l=>l.record.id===target),...lots.filter(l=>l.record.id!==target)]:lots;order.forEach(l=>{const used=Math.min(l.left,debit);l.left-=used;debit-=used;});debt+=debit;}});
      lots.forEach(l=>{const p=l.record;const key='expiry:'+p.id;const expiry=p.getString('expires');if(l.left>0&&expiry&&new Date(expiry).getTime()<Date.now()&&!first('points','key = {:k}',{k:key})){const expired=make('points',{company:w.getString('company'),wallet:w.id,amount:-l.left,key,reason:'Expiração de pontos'});patch(w,{balance:w.getFloat('balance')-l.left});audit('pontos.expirados',expired);}});
    };
    const credit=(driver,program,amount,key,reason,session='')=>{
      if(amount<=0)return;const prior=first('points','key = {:k}',{k:key});if(prior){if(!first('points','key = {:k}',{k:'cancel:'+prior.id}))return;key=key+':retry:'+session;if(first('points','key = {:k}',{k:key}))return;}
      const w=wallet(driver,program);expire(w);const days=program.getInt('validity_days');
      const movement=make('points',{company:w.getString('company'),wallet:w.id,session,amount,key,reason,expires:days?new Date(Date.now()+days*86400000).toISOString():''});patch(w,{balance:w.getFloat('balance')+amount});audit('pontos.concedidos',movement);// A recharge tells everything it gave in a single notice, at the end of register.
      if(driver.getString('user')&&!session)make('notifications',{company:driver.getString('company'),user:driver.getString('user'),title:'Você recebeu pontos',body:amount+' pontos · '+reason,read:false});
    };
    const validateRel=(name,id)=>{if(id)owned(name,id);return id||'';};
    const merchantActions = ['merchant_access','merchant_desk','merchant_lookup','merchant_consume','merchant_settle'];
    const today=()=>new Date(Date.now()-10800000).toISOString().slice(0,10);
    const context={actor,role,cid,list,first,find,make,patch,fail,audit,clean,today,app,credit};
    if(merchantActions.includes(action)) return require(__hooks+'/merchant.js').execute(action,d,context);
    const loyalty=require(__hooks+'/loyalty.js');
    const network=require(__hooks+'/network.js');
    if(action.startsWith('loyalty_')||action==='merchant_client'||action==='merchant_stamp') return loyalty.execute(action,d,context);
    if(role==='merchant') throw new ForbiddenError('Use o painel de balcão para operar sua loja.');
    if(action==='achievements_status') {return syncAchievements(app,actor.id);}
    if(action==='achievement_seen') {
      const ids=Array.isArray(d.ids)?d.ids.map(String):[];
      list('user_achievements','user = {:u}',{u:actor.id}).filter(r=>ids.includes(r.getString('achievement'))&&!r.getString('seen')).forEach(r=>patch(r,{seen:new Date().toISOString()}));
      return {ok:true};
    }
    const invites=require(__hooks+'/invites.js');
    if(action==='invite_status') return invites.status(context);
    if(action==='invite_join') return invites.join(context,d.code);
    if(action==='notices_mark') {
      const ids=Array.isArray(d.ids)?d.ids.slice(0,1000).map(String):[];const wanted={};ids.forEach(id=>{wanted[id]=true;});
      list('notifications','user = {:u} && read = {:r}',{u:actor.id,r:!d.read}).filter(n=>wanted[n.id]).forEach(n=>patch(n,{read:!!d.read,seen:d.read?new Date().toISOString():''}));
      return {ok:true};
    }
    if(action==='notifications_read') {list('notifications','user = {:u} && read = false',{u:actor.id}).forEach(n=>patch(n,{read:true}));return {ok:true};}
    const { catalog, vehicleName } = require(__hooks + '/progression.js');
    const savedVehicle = uid => first('hub_vehicles','owner={:u}',{u:uid});
    const vehicleFor = uid => vehicleName(savedVehicle(uid));
    /** The car of that moment: the first swap after it says what was driven until then. Before the first car, the first one counts. */
    const vehicleAt = (uid, at) => {
      const car = savedVehicle(uid);
      const swap = car && list('audit_logs','action = "veiculo.trocado" && entity_id = {:c}',{c:car.id})
        .filter(l => Date.parse(l.getString('created').replace(' ','T')) > at)
        .sort((a,b) => a.getString('created').localeCompare(b.getString('created')))
        .find(l => detail(l).before);
      return swap ? detail(swap).before : vehicleName(car);
    };
    const detail = row => { try { return JSON.parse(row.getString('details')) || {}; } catch { return {}; } };
    const tell=(user,s,program,referral)=>{if(user)make('notifications',{company:s.getString('company'),user,title:'Seu convidado fez a primeira recarga',body:'+'+program.getInt('referral_points')+' pontos para cada um.',read:false,kind:'referral',target:referral.id});};
    /** One notice per recharge, with the points of each wallet apart: they never add up between networks. */
    const announce=(s,dr)=>{
      const user=dr.getString('user');if(!user)return;
      const got={};
      list('points','session = {:s} && amount > 0',{s:s.id}).forEach(p=>{const w=find('wallets',p.getString('wallet'));if(w.getString('user')!==user&&w.getString('driver')!==dr.id)return;const place=w.getString('scope')==='general'?'no Flashub Rewards':'na '+find('companies',s.getString('company')).getString('name');got[place]=(got[place]||0)+p.getFloat('amount');});
      const parts=Object.keys(got).sort((a,b)=>a<b?1:-1).map(place=>'+'+got[place]+' pontos '+place);
      const unit=s.getString('unit');const kwh=String(Math.round(s.getFloat('kwh')*10)/10).replace('.',',');
      make('notifications',{company:s.getString('company'),user,title:'Recarga confirmada',body:kwh+' kWh em '+(unit?find('units',unit).getString('name'):find('companies',s.getString('company')).getString('name'))+'. '+(parts.length?parts.join(' e ')+'.':'Ela já está na sua lista.'),read:false,kind:'recharge',target:s.id});
    };
    /** The only way a recharge enters, from a file or from a network: it gives points, stamps, missions, campaigns and referrals. */
    const register=({external,dr,unit,date,kwh,amount,status})=>{
      const previous=dr?list('sessions','driver = {:d} && status = "confirmed" && occurred <= {:at}',{d:dr.id,at:date.toISOString()}):[];
      const last=previous.map(s=>s.getString('occurred')).sort().pop();
      const rank_vehicle=dr&&dr.getString('user')?vehicleAt(dr.getString('user'),date.getTime()):'';
      const s=make('sessions',{rank_vehicle,company:cid,external_id:external,driver:dr?dr.id:'',unit,occurred:date.toISOString(),kwh:num(kwh),amount:num(amount),status,reactivated:!!last&&(date.getTime()-new Date(last).getTime())>60*86400000});if(!dr||status!=='confirmed')return s;
      const programs=list('programs','status = "active" && (company = {:c} || scope = "general")',{c:cid});programs.forEach(p=>{if(p.getString('scope')==='general'){const du=dr.getString('user');if(du&&!first('wallets','user = {:u} && program = {:p}',{u:du,p:p.id}))return;}credit(dr,p,Math.floor(s.getFloat('kwh')*p.getFloat('points_per_kwh')),'session:'+s.id+':'+p.id,'Recarga confirmada',s.id);});
      const program=programs.filter(p=>p.getString('scope')==='operator')[0];
      const referral=first('referrals','referred = {:d} && status = "pending"',{d:dr.id});if(referral&&previous.length===0&&program&&date.getTime()>=new Date(referral.getString('created')).getTime()){ const ref=find('drivers',referral.getString('referrer'));credit(ref,program,program.getInt('referral_points'),'referral:sender:'+referral.id,'Indicação convertida',s.id);credit(dr,program,program.getInt('referral_points'),'referral:receiver:'+referral.id,'Primeira recarga por indicação',s.id);patch(referral,{status:'approved',session:s.id});audit('indicacao.convertida',referral);tell(ref.getString('user'),s,program,referral);}
      const invited=invites.settle(context,s,dr,program,date);
      list('participations','driver = {:d} && status = "pending"',{d:dr.id}).forEach(part=>{
        if(s.getString('campaign')||date.getTime()<new Date(part.getString('created')).getTime())return;
        const cp=find('campaigns',part.getString('campaign'));const at=s.getString('occurred');if(cp.getString('status')!=='active'||(cp.getString('starts')&&new Date(at).getTime()<new Date(cp.getString('starts')).getTime())||(cp.getString('ends')&&new Date(at).getTime()>new Date(cp.getString('ends')).getTime())||(cp.getString('unit')&&cp.getString('unit')!==unit))return;
        const objective=cp.getString('objective');if((objective==='first'||objective==='acquisition')&&previous.length>0)return;if(objective==='reactivation'&&(!last||date.getTime()-new Date(last).getTime()<60*86400000))return;if(objective==='recurring'&&previous.length<1)return;if(objective==='referral'&&!invited&&(!referral||referral.getString('status')!=='approved'))return;if(objective==='offpeak'){const h=date.getUTCHours();if(h<3||h>=10)return;}
        const segment=cp.getString('segment')?find('segments',cp.getString('segment')):null;if(segment){const type=segment.getString('type');const gap=last?(date.getTime()-new Date(last).getTime())/86400000:0;const total=previous.reduce((sum,x)=>sum+x.getFloat('amount'),0);if(type==='new'&&(date.getTime()-new Date(dr.getString('created')).getTime())/86400000>(segment.getInt('days')||30))return;if(type==='first'&&previous.length!==0)return;if(type==='recurring'&&previous.length<2)return;if(type==='high_value'&&total<segment.getFloat('min_value'))return;if(type==='inactive'&&gap<60)return;if(type==='at_risk'&&(gap<30||gap>=60))return;if(type==='referred'&&!first('referrals','referred = {:d} && status != "rejected"',{d:dr.id}))return;if(type==='custom'&&(previous.length<segment.getInt('min_sessions')||total<segment.getFloat('min_value')||(segment.getString('tag')&&!dr.getString('tags').includes(segment.getString('tag')))))return;}
        const used=list('participations','campaign = {:c} && status = "converted"',{c:cp.id}).length;const cost=cp.getFloat('incentive_cost');if(cp.getInt('max_uses')&&used>=cp.getInt('max_uses'))return;if(cost+cp.getFloat('spent')>cp.getFloat('budget'))return;
        const cu=part.getString('coupon')?find('coupons',part.getString('coupon')):null;if(cu&&((cu.getString('expires')&&new Date(at).getTime()>new Date(cu.getString('expires')).getTime())||(cu.getInt('limit')&&cu.getInt('uses')>=cu.getInt('limit'))))return;
        if(!program&&cp.getInt('reward_points')>0)return;if(program)credit(dr,program,cp.getInt('reward_points'),'campaign:'+part.id,'Campanha: '+cp.getString('name'),s.id);
        patch(part,{status:'converted',session:s.id});patch(cp,{spent:cp.getFloat('spent')+cost});if(cu)patch(cu,{uses:cu.getInt('uses')+1});patch(s,{campaign:cp.id,campaign_cost:cost});
      });
      list('missions','company = {:c} && status = "active"',{c:cid}).forEach(m=>{if(previous.length+1>=m.getInt('target_sessions')){const p=find('programs',m.getString('program'));credit(dr,p,m.getInt('points'),'mission:'+m.id+':'+dr.id,'Missão: '+m.getString('name'),s.id);}});
      loyalty.stampSession(context,s,dr);
      announce(s,dr);
      return s;
    };
    /** Takes back everything a recharge gave. */
    const undo=(s)=>{
      if(s.getString('status')==='cancelled')return;
      list('points','session = {:s} && amount > 0',{s:s.id}).forEach(p=>{const key='cancel:'+p.id;if(first('points','key = {:k}',{k:key}))return;const w=find('wallets',p.getString('wallet'));const expired=first('points','key = {:k}',{k:'expiry:'+p.id});const amount=Math.max(0,p.getFloat('amount')+(expired?expired.getFloat('amount'):0));make('points',{company:w.getString('company'),wallet:w.id,session:s.id,amount:-amount,key,reason:'Estorno de recarga cancelada'});patch(w,{balance:w.getFloat('balance')-amount});});
      list('participations','session = {:s} && status = "converted"',{s:s.id}).forEach(p=>{const cp=find('campaigns',p.getString('campaign'));patch(cp,{spent:Math.max(0,cp.getFloat('spent')-s.getFloat('campaign_cost'))});if(p.getString('coupon')){const cu=find('coupons',p.getString('coupon'));patch(cu,{uses:Math.max(0,cu.getInt('uses')-1)});}patch(p,{status:'pending',session:''});});
      invites.undo(context,s);
      list('referrals','session = {:s}',{s:s.id}).forEach(r=>patch(r,{status:'pending',session:''}));patch(s,{status:'cancelled',reactivated:false,campaign_cost:0});loyalty.cancelSession(context,s);audit('recarga.cancelada',s);
    };
    if(action.startsWith('network_')) return network.execute(action,d,{...context,register,undo,wallet,company},inside);
    if(/^contests?(_|$)/.test(action)) return require(__hooks+'/contests.js').execute(action,d,{...context,catalog,vehicle:vehicleFor});
    if (role === 'driver' && ['program_join','join_campaign','redeem','garage_redeem'].includes(action) && !savedVehicle(actor.id)) {
      fail('Cadastre seu carro em Perfil → Garagem para continuar.');
    }
    if(action==='vehicle_get'||action==='vehicle_save'){
      let car=savedVehicle(actor.id);
      if(action==='vehicle_save'){
        const data={owner:actor.id,brand:clean(d.brand),model:clean(d.model),color:clean(d.color),body:clean(d.body)};
        if(!data.brand||!data.model||!/^#[0-9a-f]{6}$/i.test(data.color)||!['suv','hatch','sedan','pickup'].includes(data.body))fail('Confira marca, modelo, carroceria e cor.');
        const before=vehicleName(car);
        car=car?patch(car,data):make('hub_vehicles',data);
        // A charge imported after the swap still belongs to the car that made it.
        if(before!==vehicleName(car))audit('veiculo.trocado',car,{before});
      }
      return {catalog,vehicle:car?{drive:catalog[vehicleName(car)]||'',brand:car.getString('brand'),model:car.getString('model'),color:car.getString('color'),body:car.getString('body')}:null};
    }
    const published=s=>s.getBool('published')&&!s.getBool('deleted');
    const validateOffer=(r,o,m,s)=>o&&m&&s&&published(s)&&m.getBool('active')&&m.getString('station')===s.id&&r.getString('station_id')===s.id&&o.getString('merchant')===m.id&&o.getString('until')>=today()&&r.getString('status')==='active'&&find('programs',r.getString('program')).getString('status')==='active'&&(!r.getString('company')||find('companies',r.getString('company')).getString('status')==='active');
    if(action==='reward_delete'){
      operator();
      const reward=owned('rewards',d.id);
      const offer=first('hub_offers','reward={:r}',{r:reward.id});
      if(offer&&!isAdmin)throw new ForbiddenError('A gestão administra as ofertas de parceiros.');
      if(first('redemptions','reward={:r}',{r:reward.id})){
        patch(reward,{status:'inactive'});
        audit('beneficio.arquivado',reward);
        return {archived:true};
      }
      audit('beneficio.excluido',reward);
      if(offer)app.delete(offer);
      app.delete(reward);
      return {archived:false};
    }
    if(action==='merchant_delete'){
      if(!isAdmin)throw new ForbiddenError('Somente a administração pode remover parceiros.');
      const merchant=find('hub_merchants',d.id);
      if(first('hub_offers','merchant={:m}',{m:merchant.id}))fail('Remova as ofertas deste parceiro primeiro. Se há vales emitidos, pause o comércio para preservar o histórico.');
      if(first('hub_merchant_staff','merchant={:m}',{m:merchant.id}))fail('Pause o comércio para preservar os vínculos de acesso.');
      if(loyalty.shopCard(context,merchant))fail('Pause o comércio para preservar o cartão fidelidade dos clientes.');
      audit('comercio.excluido',merchant);
      app.delete(merchant);
      return {ok:true};
    }
    if(action==='demo_unlink'){
      operator();
      const dr=owned('drivers',d.id);
      if(!dr.getString('user')||dr.getString('external_id')!=='flashub-demo-'+dr.getString('user'))fail('Este vínculo não é de demonstração.');
      const wallets=list('wallets','driver={:d}',{d:dr.id});
      if(first('sessions','driver={:d}',{d:dr.id})||wallets.some(w=>w.getFloat('balance')!==0||w.getString('scope')!=='operator'||first('points','wallet={:w}',{w:w.id})||first('redemptions','wallet={:w}',{w:w.id})))fail('Há movimentações neste vínculo. O histórico foi preservado.');
      audit('demo.desvinculado',dr);
      wallets.forEach(w=>app.delete(w));
      app.delete(dr);
      return {ok:true};
    }
    if (action === 'operator_brands') {
      const networks = list('station_operators', 'status = "active"');
      const key = r => r.getString('name').trim().toLowerCase();
      const companies = list('companies', 'status = "active"');
      const brands = [];
      companies.forEach(company => {
        const linked = company.getString('station_operator');
        const matches = networks.filter(n => linked ? n.id === linked : key(n) === key(company));
        if (matches.length !== 1) return;
        const network = matches[0];
        brands.push({
          id: network.id, company: company.id, name: network.getString('name'),
          color: network.getString('color'), logo: network.getString('logo'),
          description: network.getString('description')
        });
      });
      return { brands };
    }
    if(action==='hub_list'){
      const manage=isAdmin&&d.manage===true;
      const merchants=[],offers=[],byId={},stations={};
      list('hub_merchants','id!=""').forEach(m=>{
        const id=m.getString('station'),s=stations[id]||(stations[id]=find('map_stations',id));
        byId[m.id]=m;
        if(manage||(published(s)&&m.getBool('active')))merchants.push({id:m.id,name:m.getString('name'),address:m.getString('address'),active:m.getBool('active'),station:id,place:s.getString('name'),city:s.getString('city'),street:s.getString('address')});
      });
      list('hub_offers','id!=""').forEach(o=>{
        const r=find('rewards',o.getString('reward')),m=byId[o.getString('merchant')],s=stations[r.getString('station_id')];
        const live=!!validateOffer(r,o,m,s);
        if(manage||live)offers.push({id:o.id,reward:r.id,merchant:m.id,terms:o.getString('terms'),until:o.getString('until'),theme:o.getString('theme'),photo:o.getString('photo'),live});
      });
      const linked={},operators=[];
      const include=row=>{
        const id=row.getString('company');
        if(!id||linked[id])return;
        linked[id]=true;
        const company=first('companies','id={:id} && status="active"',{id});
        if(company)operators.push({id,name:company.getString('name')});
      };
      list('drivers','user={:u}',{u:actor.id}).forEach(include);
      list('wallets','user={:u} && scope="operator"',{u:actor.id}).forEach(include);
      operators.sort((a,b)=>a.name.localeCompare(b.name));
      return {merchants,offers,operators};
    }
    if(['merchant_save','offer_save','offer_toggle'].includes(action)){
      if(!isAdmin)throw new ForbiddenError('Apenas a administração pode gerenciar benefícios locais.');
      if(action==='offer_toggle'){
        const o=find('hub_offers',d.id),r=find('rewards',o.getString('reward'));
        patch(r,{status:d.active===true?'active':'inactive'});audit('beneficio.status',r);return {ok:true};
      }
      const station=find('map_stations',d.station);
      if(action==='merchant_save'){
        const old=d.id?find('hub_merchants',d.id):null;
        if(old&&old.getString('station')!==station.id)fail('Cadastre outro vínculo para uma unidade diferente.');
        const data={station:station.id,name:clean(d.name),address:clean(d.address),active:d.active===true};
        if(!data.name||!data.address||(!old&&!published(station)))fail('Informe o comércio, endereço e eletroposto publicado.');
        const m=old?patch(old,data):make('hub_merchants',data);
        audit('comercio.salvo',m);return {id:m.id};
      }
      const m=find('hub_merchants',d.merchant),p=find('programs',d.program);
      if(m.getString('station')!==station.id||!published(station)||!m.getBool('active')||p.getString('status')!=='active')fail('Confira o ponto, comércio e programa ativos.');
      const photo=clean(d.photo),until=clean(d.until),terms=clean(d.terms),theme=clean(d.theme);
      if(!/^\d{4}-\d\d-\d\d$/.test(until)||until<today()||!isFinite(Date.parse(until))||new Date(until).toISOString().slice(0,10)!==until||!terms||!clean(d.name))fail('Preencha o nome, as regras e uma validade vigente.');
      if(!['lime','sky','sun','iris'].includes(theme)||photo.length>180000||(photo&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(photo)))fail('Revise o estilo e a foto.');
      if(!Number.isSafeInteger(num(d.points))||!Number.isSafeInteger(num(d.stock))||num(d.stock)<1)fail('Informe pontos inteiros e estoque positivo.');
      const r=make('rewards',{station_id:station.id,company:p.getString('company'),program:p.id,name:clean(d.name),description:clean(d.description),points_cost:num(d.points),cost:num(d.cost),stock:num(d.stock),financier:clean(d.financier)||m.getString('name'),status:'active'});
      const o=make('hub_offers',{reward:r.id,merchant:m.id,terms,until,theme,photo,settle:d.settle==='on'||d.settle===true});
      audit('beneficio.criado',o,{station:station.id,reward:r.id});return {id:o.id};
    }
    if(action==='garage_save'){
      if(!isAdmin)throw new ForbiddenError('Somente a administração pode editar o catálogo.');
      const old=d.id?find('garage_items',d.id):null;
      const designs={gate:['wood','stone','cement'],texture:['panels','factory','loft','gallery'],light:['solid'],badge:['bolt','shield','leaf','crown','star','flame','gem'],cover:['circuit','horizon','orbit','grid','wave']};
      const name=clean(d.name),color=clean(d.color).toLowerCase(),kind=clean(d.kind),design=clean(d.design);
      if(!name||name.length>60||!Array.isArray(designs[kind])||!designs[kind].includes(design)||!/^#[0-9a-f]{6}$/.test(color))fail('Confira o nome, a categoria e o visual.');
      if(color==='#c2ef32'&&['solid','bolt','circuit'].includes(design))fail('Este é o visual padrão. Escolha outra cor ou modelo.');
      if(!Number.isSafeInteger(d.cost)||d.cost<0)fail('O preço deve ser um número inteiro de pontos.');
      if(old&&old.getInt('version')!==d.version)fail('O item mudou. Atualize o catálogo.');
      if(old&&['kind','design','color'].some(k=>old.getString(k)!==({kind,design,color})[k])&&first('garage_inventory','item = {:i}',{i:old.id}))fail('Este visual já foi resgatado. Cadastre um novo item para mudar o desenho.');
      const duplicate=first('garage_items','kind={:kind} && design={:design} && color={:color}',{kind,design,color});
      if(duplicate&&duplicate.id!==d.id)fail('Já existe um item com este visual.');
      const fields={name,kind,design,color,cost:d.cost,active:d.active===true,version:old?d.version+1:1};
      const saved=old?patch(old,fields):make('garage_items',fields);
      audit('garagem.catalogo',saved,fields);
      return {id:saved.id};
    }
    if(['garage_list','garage_redeem','garage_equip'].includes(action)){
      const managing=isAdmin&&action==='garage_list'&&d.manage===true;
      const items=list('garage_items','id != ""');
      const ownedRows=list('garage_inventory','user={:u}',{u:actor.id});
      const wallets=managing?[]:list('wallets','user={:u} && scope="general"',{u:actor.id}).sort((a,b)=>a.id.localeCompare(b.id));
      wallets.forEach(expire);
      const balance=()=>wallets.reduce((sum,w)=>sum+w.getFloat('balance'),0);
      if(action!=='garage_list'){
        const item=items.find(i=>i.id===d.item);
        const kind=item?item.getString('kind'):d.kind;
        if(!['badge','cover','light','texture','gate'].includes(kind)||(!item&&(d.item||action==='garage_redeem')))fail('Item indisponível.');
        let ownership=item&&ownedRows.find(o=>o.getString('item')===item.id);
        if(item&&!ownership){
          if(action!=='garage_redeem'||!item.getBool('active'))fail('Este item não está disponível.');
          const cost=item.getInt('cost');
          if(d.version!==item.getInt('version')||d.cost!==cost)fail('O preço ou o item mudou. Atualize e confira antes de resgatar.');
          if(cost>balance())fail('Pontos insuficientes no Flashub Rewards.');
          ownership=make('garage_inventory',{user:actor.id,item:item.id,paid:cost});
          let remaining=cost;
          for(const w of wallets){
            const debit=Math.min(remaining,w.getFloat('balance'));
            if(debit<=0)continue;
            make('points',{wallet:w.id,amount:-debit,reason:'Personalização · '+item.getString('name'),key:'garage:'+ownership.id+':'+w.id});
            patch(w,{balance:w.getFloat('balance')-debit});remaining-=debit;
          }
          if(remaining>0)fail('Saldo indisponível.');
          ownedRows.push(ownership);
          audit('garagem.resgate',ownership,{item:item.id,cost});
        }
        for(const row of ownedRows){
          const visual=items.find(i=>i.id===row.getString('item'));
          if(visual&&visual.getString('kind')===kind&&row.getBool('equipped')!==(row===ownership))patch(row,{equipped:row===ownership});
        }
      }
      const available=[];
      items.forEach(item=>{
        const entry=ownedRows.find(o=>o.getString('item')===item.id);
        if(!managing&&!entry&&!item.getBool('active'))return;
        available.push({id:item.id,name:item.getString('name'),kind:item.getString('kind'),design:item.getString('design'),color:item.getString('color'),
          cost:item.getInt('cost'),version:item.getInt('version'),active:item.getBool('active'),owned:!!entry,equipped:!!entry&&entry.getBool('equipped'),
          locked:managing&&!!first('garage_inventory','item={:i}',{i:item.id})});
      });
      return {items:available,balance:balance()};
    }
    const prizeView=r=>Object.assign(JSON.parse(r.getString('rules')),{
      id:r.id,published:r.getBool('published'),version:r.getInt('version')
    });
    if(action==='prizes_list'){
      const rows=list('ranking_prizes',isAdmin&&d.manage===true?'id != ""':'published = true');
      return {prizes:rows.map(prizeView).filter(p=>!p.optin).sort((a,b)=>a.start.localeCompare(b.start)),now:new Date().toISOString()};
    }
    if(action==='prize_save'){
      if(!isAdmin)throw new ForbiddenError('Apenas administradores podem configurar premiações.');
      const old=d.id?find('ranking_prizes',d.id):null;
      if(old&&prizeView(old).optin)fail('Edite esta disputa na tela de disputas.');
      if(old&&old.getInt('version')!==d.version)fail('As regras foram atualizadas. Reabra a premiação.');
      if(old&&old.getBool('published')&&Date.parse(prizeView(old).start)<=Date.now())fail('As regras já estão em vigor.');
      const title=clean(d.title),start=Date.parse(d.start),end=Date.parse(d.end);
      const metrics=['kwh','charges','units','co2','economy'];
      if(!title||title.length>90)fail('Informe o nome da premiação.');
      if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)fail('Confira as datas de início e fim.');
      if(d.published===true&&end<=Date.now())fail('O fim da premiação deve estar no futuro.');
      if(!metrics.includes(d.metric)||!Array.isArray(d.ties))fail('Selecione a classificação e os desempates.');
      const primary=['economy','co2'].includes(d.metric)?'kwh':d.metric;
      if(d.ties.length>2||d.ties.some((v,i)=>!['kwh','charges','units'].includes(v)||v===primary||d.ties.indexOf(v)!==i))fail('Escolha critérios de desempate diferentes.');
      const cents=d.cents;
      if(!Array.isArray(cents)||!cents.length||cents.some(v=>!Number.isSafeInteger(v)||v<=0)||!Number.isSafeInteger(cents.reduce((a,b)=>a+b,0)))fail('Preencha cada colocação com um valor válido.');
      if(clean(d.note).length>1800)fail('Use até 1.800 caracteres nas instruções.');
      if(!['ev','hybrid'].includes(d.drive))fail('Escolha a motorização da disputa.');
      const rules=JSON.stringify({drive:d.drive,title,start:new Date(start).toISOString(),end:new Date(end).toISOString(),metric:d.metric,ties:d.ties,cents,note:clean(d.note)});
      if(rules.length>12000)fail('Reduza o número de colocações ou o tamanho das instruções.');
      const fields={rules,published:d.published===true,version:old?d.version+1:1};
      const saved=old?patch(old,fields):make('ranking_prizes',fields);
      audit(fields.published?'premiacao.publicada':'premiacao.rascunho',saved,{rules,version:fields.version});
      return {prize:prizeView(saved)};
    }
    if(action==='rankings') {
      const myVehicle = vehicleFor(actor.id);
      let drive = d.drive || catalog[myVehicle] || 'all';
      let prize=null;
      if(d.prize){
        const row=first('ranking_prizes','id = {:id} && published = true',{id:clean(d.prize)});
        if(!row)fail('Premiação indisponível.');
        prize=prizeView(row);
        if(prize.optin)fail('Premiação indisponível.');
        drive=prize.drive;
        if(!['ev','hybrid'].includes(drive))fail('Disputa sem categoria definida.');
        if(Date.parse(prize.start)>Date.now())return {upcoming:true,total:0,entries:[],me:null,prize};
        const cut=Math.min(Date.now(),Date.parse(prize.end));
        const previous=Date.parse(prize.start)-1;
        d={offset:d.offset,scope:'global',metric:prize.metric,start:prize.start,end:new Date(cut).toISOString(),
          prevStart:new Date(previous-(cut-Date.parse(prize.start))).toISOString(),prevEnd:new Date(previous).toISOString()};
      }
      if(!['ev','hybrid','all'].includes(drive))fail('Categoria inválida.');
      const scope=['global','operator','regional'].includes(d.scope)?d.scope:'global';
      const metric=['kwh','units','co2','economy','charges'].includes(d.metric)?d.metric:'kwh';
      const start=clean(d.start);const end=clean(d.end);
      const prevStart=clean(d.prevStart);const prevEnd=clean(d.prevEnd);
      const utc=value=>new Date(value).getTime();
      if(!Number.isFinite(utc(start))||!Number.isFinite(utc(end))||utc(start)>utc(end))fail('Período inválido.');
      // The rules read date fields in UTC with a space between date and time.
      const stamp=value=>new Date(value).toISOString().replace('T',' ');
      const CO2_PER_KWH=0.9;const ECONOMY_PER_KWH=3.0;
      const actorState=actor.getString('state');
      const networks=[];
      let actorCompany=actor.getString('company');
      if(scope==='operator'){
        const ids=list('drivers','user = {:u}',{u:actor.id}).map(dr=>dr.getString('company'));
        if(actorCompany)ids.unshift(actorCompany);
        ids.forEach(id=>{
          if(!id||networks.some(n=>n.id===id))return;
          const company=find('companies',id);
          if(company)networks.push({id,name:company.getString('name')});
        });
        if(d.network&&!networks.some(n=>n.id===d.network))fail('Rede não vinculada à sua conta.');
        actorCompany=d.network||(networks[0]||{}).id;
      }
      if(scope==='regional'&&!actorState)return {entries:[],me:null,total:0,needsRegion:true};
      if(scope==='operator'&&!actorCompany)return {entries:[],me:null,total:0,needsCompany:true};
      const allDrivers=list('drivers','id != ""');
      const driverMap={};allDrivers.forEach(dr=>{driverMap[dr.id]={user:dr.getString('user'),name:dr.getString('name'),company:dr.getString('company')};});
      const userCache={};
      const getUser=(id)=>{if(!id)return null;if(!(id in userCache)){try{userCache[id]=find('users',id);}catch(_){userCache[id]=null;}}return userCache[id];};
      const scoreOf=(p)=>{if(metric==='kwh')return p.kwh;if(metric==='units')return Object.keys(p.units).length;if(metric==='co2')return p.kwh*CO2_PER_KWH;if(metric==='economy')return p.kwh*ECONOMY_PER_KWH;return p.charges;};
      const tieOf=(p)=>{if(metric==='units')return p.kwh;if(metric==='charges')return p.kwh;return p.charges;};
      const fetchSessions=(s,e)=>{let f='status = "confirmed" && occurred >= {:s} && occurred <= {:e}';const p={s:stamp(s),e:stamp(e)};if(scope==='operator'){f+=' && company = {:c}';p.c=actorCompany;}return list('sessions',f,p);};
      const partsFrom=(sessions)=>{
        const parts={};
        const ensure=(key,userId,dr)=>{if(!parts[key]){let name='',avatar='',state='',publicProfile=false;if(userId){const u=getUser(userId);if(u){name=u.getString('name');avatar=u.getString('avatar');state=u.getString('state');publicProfile=u.getBool('public_profile');}}else{name=dr?dr.name:'';}parts[key]={key,userId:userId||'',name,avatar,state,publicProfile,kwh:0,units:{},charges:0};}return parts[key];};
        sessions.forEach(s => {
          const dr = driverMap[s.getString('driver')];
          if (!dr) return;
          const userId = dr.user;
          const vehicle = s.getString('rank_vehicle');
          if (drive !== 'all' && catalog[vehicle] !== drive) return;
          if (prize && (!userId || !getUser(userId) || getUser(userId).getString('role') !== 'driver')) return;
          const p = ensure(userId || ('d:' + s.getString('driver')), userId, dr);
          if (!p.last || s.getString('occurred') > p.last) {
            p.last = s.getString('occurred');
            p.vehicle = vehicle;
          }
          p.kwh += s.getFloat('kwh');
          p.charges++;
          const unit = s.getString('unit');
          if (unit) p.units[unit] = true;
        });
        let arr=Object.values(parts);
        if(scope==='regional')arr=arr.filter(p=>p.state.trim().toUpperCase()===actorState.trim().toUpperCase());
        // Remove floating-point noise before comparing aggregated energy.
        arr.forEach(p=>{p.kwh=Number(p.kwh.toFixed(9));});
        const compare=(a,b)=>{
          const delta=scoreOf(b)-scoreOf(a);
          if(delta||!prize)return delta||tieOf(b)-tieOf(a);
          for(const criterion of prize.ties){
            const value=p=>criterion==='units'?Object.keys(p.units).length:p[criterion];
            const diff=value(b)-value(a);
            if(diff)return diff;
          }
          return 0;
        };
        arr.sort((a,b)=>compare(a,b)||a.key.localeCompare(b.key));
        arr.forEach((p,i)=>{
          const same=i>0&&compare(arr[i-1],p)===0;
          p.position=same?arr[i-1].position:i+1;
          if(same){p.tied=true;arr[i-1].tied=true;}
        });
        return arr;
      };
      const allSessions=fetchSessions(start,end);
      const cur=partsFrom(allSessions);
      const prev=prevStart&&prevEnd?partsFrom(fetchSessions(prevStart,Math.min(utc(prevEnd),utc(start)-1))):[];
      const prevPos={};prev.forEach((p,i)=>{prevPos[p.key]=p.position;});
      const meKey=actor.id;
      const toEntry=(p)=>{const pos=p.position;const prevPosition=prevPos[p.key]||null;const trend=!prevPosition?'new':prevPosition>pos?'up':prevPosition<pos?'down':'same';const isMe=p.userId===meKey;const showProfile=isMe||p.publicProfile;return {vehicle:showProfile?p.vehicle:'',drive:catalog[p.vehicle]||'',position:pos,tied:!!p.tied,tiebreak:prize?null:tieOf(p),tieScores:prize?prize.ties.map(k=>k==='units'?Object.keys(p.units).length:p[k]):[],key:showProfile?p.key:'anon-'+cur.indexOf(p),userId:showProfile?p.userId:'',name:showProfile?(p.name||'Participante'):'Participante anônimo',avatar:showProfile?p.avatar:'',score:scoreOf(p),isMe,prevPosition,trend};};
      // A long list arrives in pages of one hundred.
      const from=Number.isSafeInteger(d.offset)&&d.offset>0?d.offset:0;
      const entries=cur.slice(from,from+100).map(toEntry);
      const meIdx=cur.findIndex(p=>p.userId===meKey);
      const me=meIdx>=0?toEntry(cur[meIdx],meIdx):null;
      // Evolution series across the period: user cumulative score, position and leader score per bucket.
      const series=[];
      if(cur.length>0){
        
        const startMs=new Date(start).getTime();const endMs=new Date(end).getTime();const span=Math.max(1,endMs-startMs);
        const buckets=Math.min(12,Math.max(2,Math.ceil(span/86400000)));
        for(let b=1;b<=buckets;b++){
          const cut=startMs+Math.round(span*(b/buckets));
          const slice=allSessions.filter(s=>utc(s.getString('occurred').replace(' ','T'))<=cut);
          const arr=partsFrom(slice);
          const leader=arr[0]?scoreOf(arr[0]):0;
          let pos=0,meScore=0;const idx=arr.findIndex(p=>p.userId===meKey);
          if(idx>=0){pos=arr[idx].position;meScore=scoreOf(arr[idx]);}
          series.push({at:new Date(cut).toISOString(),position:pos,score:meScore,leader});
        }
      }
      const leader=cur.length?toEntry(cur[0]):null;
      return {drive,myVehicle,entries,me,prize,total:cur.length,leader,networks,network:actorCompany,start,end,updatedAt:new Date().toISOString(),series};
    }
    if(action==='enroll') {
      if(!actor.getBool('verified'))fail('Confirme seu e-mail antes de associar recargas e benefícios.');
      const email=actor.getString('email').toLowerCase();
      list('drivers','email = {:e} && user = ""',{e:email}).forEach(dr=>{
        patch(dr,{user:actor.id});
        list('wallets','driver = {:d} && scope = "operator"',{d:dr.id}).forEach(w=>patch(w,{user:actor.id}));
        const general=first('programs','scope = "general" && status = "active"');
        if(general){const old=first('wallets','driver = {:d} && program = {:p}',{d:dr.id,p:general.id});if(old){const w=wallet(dr,general);if(w.id!==old.id){list('points','wallet = {:w}',{w:old.id}).forEach(p=>patch(p,{wallet:w.id}));patch(w,{balance:w.getFloat('balance')+old.getFloat('balance')});app.delete(old);}}}
      });
      list('wallets','user = {:u} || driver.user = {:u}',{u:actor.id}).forEach(expire);
      return {ok:true};
    }
    if(action==='program_join') {
      if(!actor.getBool('verified'))fail('Confirme seu e-mail para participar de um programa de recompensas.');
      const p=find('programs',String(d.program||''));
      if(!p||p.getString('status')!=='active')fail('Programa indisponível.');
      const scope=p.getString('scope');
      if(scope==='general'){
        const w=first('wallets','user = {:u} && program = {:p}',{u:actor.id,p:p.id});
        if(!w){
          make('wallets',{company:'',user:actor.id,driver:'',program:p.id,scope:'general',balance:0});
          make('notifications',{company:'',user:actor.id,title:'Bem-vindo ao Flashub Rewards!',body:'Você está participando. Suas próximas recargas elegíveis pontuarão automaticamente.',read:false});
        }
        return {ok:true,enrolled:true,scope:'general'};
      }
      // Operator program: requires a driver record at that company (linkage).
      const co=find('companies',p.getString('company'));
      if(!co||co.getString('status')!=='active')fail('Operador indisponível.');
      let dr=first('drivers','company = {:c} && user = {:u}',{c:co.id,u:actor.id});
      if(!dr){dr=first('drivers','company = {:c} && email = {:e}',{c:co.id,e:actor.getString('email')});if(dr){if(dr.getString('user')&&dr.getString('user')!==actor.id)fail('Cadastro já associado a outra conta.');patch(dr,{user:actor.id});}else{dr=make('drivers',{company:co.id,user:actor.id,name:actor.getString('name')||actor.getString('email'),email:actor.getString('email'),phone:actor.getString('phone'),referral_code:$security.randomString(10).toUpperCase()});}}
      const w=first('wallets','driver = {:d} && program = {:p}',{d:dr.id,p:p.id});
      if(!w){
        make('wallets',{company:co.id,driver:dr.id,user:actor.id,program:p.id,scope:'operator',balance:0});
        make('notifications',{company:co.id,user:actor.id,title:'Vinculado ao operador',body:'Você agora participa do programa '+p.getString('name')+'.',read:false,kind:'connection',target:co.id});
      }
      return {ok:true,enrolled:true,scope:'operator',company:co.id};
    }
    if(action==='join_campaign') {
      if(role!=='driver')throw new ForbiddenError('A participação é exclusiva de motoristas.');
      if(!actor.getBool('verified'))fail('Confirme seu e-mail para participar.');
      const cp=find('campaigns',d.campaign);const co=find('companies',cp.getString('company'));if(cp.getString('status')!=='active'||co.getString('status')!=='active'||(cp.getString('starts')&&new Date(cp.getString('starts')).getTime()>Date.now())||(cp.getString('ends')&&new Date(cp.getString('ends')).getTime()<Date.now()))fail('Campanha indisponível ou fora da validade.');
      let dr=first('drivers','company = {:c} && user = {:u}',{c:co.id,u:actor.id});
      if(!dr){dr=first('drivers','company = {:c} && email = {:e}',{c:co.id,e:actor.getString('email')});if(dr&&dr.getString('user')&&dr.getString('user')!==actor.id)fail('Cadastro já associado.');if(dr)patch(dr,{user:actor.id});else dr=make('drivers',{company:co.id,user:actor.id,name:actor.getString('name')||actor.getString('email'),email:actor.getString('email'),phone:actor.getString('phone'),referral_code:$security.randomString(10).toUpperCase()});}
      const prior=first('participations','campaign = {:c} && driver = {:d}',{c:cp.id,d:dr.id});if(prior)return {ok:true};
      const count=list('participations','campaign = {:c}',{c:cp.id}).length;
      if(cp.getInt('participant_limit')&&count>=cp.getInt('participant_limit'))fail('Limite de participantes atingido.');
      let coupon='';if(d.code){const cu=first('coupons','code = {:c} && campaign = {:p}',{c:clean(d.code).toUpperCase(),p:cp.id});if(!cu||cu.getString('status')!=='active'||(cu.getString('expires')&&new Date(cu.getString('expires')).getTime()<Date.now())||(cu.getInt('limit')&&cu.getInt('uses')>=cu.getInt('limit')))fail('Cupom inválido ou esgotado.');coupon=cu.id;}
      make('participations',{company:co.id,campaign:cp.id,driver:dr.id,coupon,status:'pending'});
      if(d.referral){const ref=first('drivers','referral_code = {:code} && company = {:c}',{code:clean(d.referral).toUpperCase(),c:co.id});if(!ref||ref.id===dr.id)fail('Código de indicação inválido.');if(list('sessions','driver = {:d} && status = "confirmed"',{d:dr.id}).length)fail('Indicação disponível apenas antes da primeira recarga.');if(!first('referrals','referred = {:d}',{d:dr.id})&&!(invites.installed(app)&&first('invites','guest = {:u}',{u:actor.id})))make('referrals',{company:co.id,referrer:ref.id,referred:dr.id,status:'pending'});}
      return {ok:true};
    }
    if(action==='redeem') {
      if(!actor.getBool('verified'))fail('Confirme seu e-mail para resgatar.');
      const r=find('rewards',d.reward);const w=find('wallets',d.wallet);const dr=w.getString('driver')?find('drivers',w.getString('driver')):null;
      if(w.getString('user')!==actor.id&&(!dr||dr.getString('user')!==actor.id))throw new ForbiddenError('Carteira não autorizada.');
      if(w.getString('program')!==r.getString('program'))fail('Esta recompensa pertence a outra carteira.');
      if(r.getString('company')&&find('companies',r.getString('company')).getString('status')!=='active')fail('Operador indisponível.');
      const key='redeem:'+actor.id+':'+clean(d.key);if(!clean(d.key)||clean(d.key).length>100)fail('Chave de operação inválida.');const prior=first('redemptions','key = {:k}',{k:key});if(prior){if(prior.getString('reward')!==r.id||prior.getString('station_id')!==clean(d.station))fail('Operação de outro benefício.');return {ok:true,code:prior.getString('code')};}
      let receipt={};
      if(r.getString('station_id')){
        if(d.station!==r.getString('station_id'))fail('Benefício exclusivo de outro eletroposto.');
        const o=first('hub_offers','reward={:r}',{r:r.id});
        if(!o||!validateOffer(r,o,find('hub_merchants',o.getString('merchant')),find('map_stations',d.station)))fail('Benefício expirado ou parceiro indisponível.');
        const partner=find('hub_merchants',o.getString('merchant')),point=find('map_stations',d.station);
        receipt={station_id:point.id,merchant_id:partner.id,offer_until:o.getString('until'),offer_financier:r.getString('financier'),offer_settle:o.getBool('settle'),offer_place:[point.getString('name'),point.getString('address'),partner.getString('name'),partner.getString('address')].filter(Boolean).join(' · '),offer_terms:o.getString('terms')};
        if(Number(d.points)!==r.getInt('points_cost'))fail('O valor mudou. Confira o benefício novamente.');
      }
      expire(w);const cost=r.getInt('points_cost');if(r.getString('status')!=='active'||r.getInt('stock')<1)fail('Recompensa indisponível.');if(w.getFloat('balance')<cost)fail('Saldo de pontos insuficiente.');
      const red=make('redemptions',{...receipt,company:r.getString('company'),wallet:w.id,user:actor.id,reward:r.id,key,code:'EV-'+$security.randomString(8).toUpperCase(),points_cost:cost,cost:r.getFloat('cost'),status:'available'});
      make('points',{company:w.getString('company'),wallet:w.id,amount:-cost,key,reason:'Resgate: '+r.getString('name')});patch(w,{balance:w.getFloat('balance')-cost});patch(r,{stock:r.getInt('stock')-1});audit('recompensa.resgatada',red);make('notifications',{company:r.getString('company'),user:actor.id,title:'Benefício resgatado',body:r.getString('name')+' · código '+red.getString('code'),read:false,kind:'benefit',target:red.id});return {ok:true,code:red.getString('code')};
    }
    if(action==='company_save') {
      if(!isAdmin)throw new ForbiddenError('Acesso exclusivo da administração.');
      if(!clean(d.name))fail('Nome obrigatório.');const r=d.id?find('companies',d.id):make('companies',{name:d.name,status:'active'});
      if(d.station_operator!==undefined)r.set('station_operator',clean(d.station_operator));
      patch(r,{name:clean(d.name),document:clean(d.document),contact_email:clean(d.contact_email),status:['active','suspended','pending'].includes(d.status)?d.status:'active',general_rewards:true});
      if(!first('programs','company = {:c} && scope = "operator"',{c:r.id}))make('programs',{company:r.id,name:r.getString('name')+' Rewards',scope:'operator',status:'active',points_per_kwh:1,validity_days:365,referral_points:50});audit('empresa.atualizada',r);return {ok:true,id:r.id};
    }
    if(action==='setting_save') {
      if(!isAdmin)throw new ForbiddenError('Acesso exclusivo da administração.');if(!clean(d.name))fail('Chave obrigatória.');
      const data={name:clean(d.name),value:clean(d.value)};const r=d.id?patch(find('settings',d.id),data):make('settings',data);audit('configuracao.salva',r);return {ok:true};
    }
    if(action==='achievement_save') {
      if(!isAdmin)throw new ForbiddenError('Acesso exclusivo da administração.');if(!clean(d.name))fail('Nome obrigatório.');if(!['charges','energy','explorer'].includes(d.category))fail('Categoria inválida.');
      const data={category:d.category,level:num(d.level),threshold:num(d.threshold),name:clean(d.name),description:clean(d.description),points_reward:num(d.points_reward),status:d.status||'active'};
      const r=d.id?patch(find('achievements',d.id),data):make('achievements',data);audit('conquista.salva',r);return {ok:true,id:r.id};
    }
    if(action==='user_update') {
      if(isAdmin&&find('users',d.id).getString('role')==='merchant')fail('Gerencie o acesso do atendente em Benefícios.');
      if(!isAdmin)throw new ForbiddenError('Acesso exclusivo da administração.');const u=find('users',d.id);if(d.email&&clean(d.email).toLowerCase()!==u.getString('email').toLowerCase())fail('A alteração de e-mail exige confirmação pelo titular e não está disponível neste formulário.');if(!['driver','operator','admin'].includes(d.role))fail('Perfil inválido.');if(u.id===actor.id&&d.role!=='admin')fail('Você não pode remover seu próprio acesso administrativo.');if(d.role==='operator')find('companies',d.company);
      patch(u,{name:clean(d.name),role:d.role,company:d.role==='operator'?d.company:''});list('memberships','user = {:u}',{u:u.id}).forEach(m=>app.delete(m));if(d.role==='operator')make('memberships',{company:d.company,user:u.id,role:'owner'});audit('usuario.atualizado',u);return {ok:true};
    }
    if(action==='company_approve') {
      if(!isAdmin)throw new ForbiddenError('Acesso exclusivo da administração.');
      const r=find('companies',d.id);if(r.getString('status')!=='pending')fail('Apenas empresas pendentes podem ser aprovadas.');
      patch(r,{status:'active'});
      if(!first('programs','company = {:c} && scope = "operator"',{c:r.id}))make('programs',{company:r.id,name:r.getString('name')+' Rewards',scope:'operator',status:'active',points_per_kwh:1,validity_days:365,referral_points:50});
      const u=first('users','company = {:c} && role = "operator"',{c:r.id});
      if(u)make('notifications',{company:r.id,user:u.id,title:'Empresa aprovada',body:'Seu cadastro foi aprovado. Bem-vindo ao Flashub!',read:false});
      audit('empresa.aprovada',r);return {ok:true};
    }
    if(action==='user_create') {
      if(!isAdmin)throw new ForbiddenError('Acesso exclusivo da administração.');if(!['operator','admin'].includes(d.role))fail('Perfil inválido.');if(d.role==='operator')find('companies',d.company);
      const u=new Record(app.findCollectionByNameOrId('users'));u.set('name',clean(d.name));u.set('email',clean(d.email).toLowerCase());u.set('role',d.role);u.set('company',d.role==='operator'?d.company:'');u.set('verified',true);u.setPassword($security.randomString(32));app.save(u);
      if(d.role==='operator')make('memberships',{company:d.company,user:u.id,role:'owner'});audit('usuario.criado',u);return {ok:true};
    }
    operator();
    if(action==='record_save') {
      const allowed={units:['name','address','description','chargers','power','hours','status'],chargers:['name','unit','power','connector','status'],segments:['name','type','days','min_sessions','min_value','tag'],missions:['name','description','program','target_sessions','points','status']};
      const fields=allowed[d.collection];if(!fields)fail('Coleção não autorizada.');if(!clean(d.name))fail('Nome obrigatório.');
      const data={company:cid};fields.forEach(k=>{if(d[k]!==undefined)data[k]=d[k];});
      if(d.collection==='chargers')validateRel('units',d.unit);if(d.collection==='missions')validateRel('programs',d.program);
      ['chargers','power','days','min_sessions','min_value','target_sessions','points'].forEach(k=>{if(data[k]!==undefined)data[k]=num(data[k]);});
      if(d.collection==='missions'&&(num(d.target_sessions)<1||num(d.points)<1))fail('A missão precisa de uma meta e um bônus maiores que zero.');
      const r=d.id?patch(owned(d.collection,d.id),data):make(d.collection,data);audit(d.collection+'.salvo',r);return {ok:true,id:r.id};
    }
    if(action==='driver_save') {
      if(!clean(d.name))fail('Nome obrigatório.');const data={company:cid,name:clean(d.name),email:clean(d.email).toLowerCase(),phone:clean(d.phone),external_id:clean(d.external_id),tags:clean(d.tags)};
      const prev=d.id?owned('drivers',d.id):null;if(prev&&prev.getString('user')&&data.email!==prev.getString('email'))fail('O e-mail de um motorista associado a uma conta não pode ser alterado pelo operador.');
      const r=prev?patch(prev,data):make('drivers',{...data,referral_code:$security.randomString(10).toUpperCase()});audit('motorista.salvo',r);return {ok:true,id:r.id};
    }
    if(action==='campaign_save') {
      if(!clean(d.name))fail('Nome obrigatório.');if(d.starts&&d.ends&&new Date(d.ends)<=new Date(d.starts))fail('O encerramento deve ser posterior ao início.');
      const prev=d.id?owned('campaigns',d.id):null;const budget=num(d.budget);if(prev&&budget<prev.getFloat('spent'))fail('O orçamento não pode ser menor que o custo já utilizado.');
      const data={company:cid,name:clean(d.name),description:clean(d.description),objective:d.objective||'special',audience:clean(d.audience),unit:validateRel('units',d.unit),segment:validateRel('segments',d.segment),starts:d.starts?new Date(d.starts).toISOString():'',ends:d.ends?new Date(d.ends).toISOString():'',budget,participant_limit:num(d.participant_limit),max_uses:num(d.max_uses),reward_points:num(d.reward_points),incentive_cost:num(d.incentive_cost),eligibility:clean(d.eligibility),status:d.status||'draft'};
      const r=prev?patch(prev,data):make('campaigns',{...data,spent:0});audit('campanha.salva',r);return {ok:true,id:r.id};
    }
    if(action==='campaign_status') {const r=owned('campaigns',d.id);if(!['paused','active','ended'].includes(d.status))fail('Status inválido.');patch(r,{status:d.status});audit('campanha.'+d.status,r);return {ok:true};}
    if(action==='coupon_create') {const cp=owned('campaigns',d.campaign);const code=(clean(d.code)||'EV-'+$security.randomString(8)).toUpperCase();if(!/^[A-Z0-9-]{3,40}$/.test(code))fail('O código deve ter 3 a 40 letras, números ou hífens.');const r=make('coupons',{company:cid,campaign:cp.id,code,expires:d.expires?new Date(d.expires).toISOString():cp.getString('ends'),limit:num(d.limit),uses:0,status:'active'});audit('cupom.criado',r);return {ok:true,code};}
    if(action==='program_save') {let r=isAdmin&&d.id?find('programs',d.id):isAdmin&&d.scope==='general'?first('programs','scope = "general"'):first('programs','company = {:c} && scope = "operator"',{c:cid});if(!r)fail('Programa não encontrado.');patch(r,{name:clean(d.name)||r.getString('name'),points_per_kwh:num(d.points_per_kwh),validity_days:num(d.validity_days),referral_points:num(d.referral_points),tiers:clean(d.tiers),status:d.status||'active'});audit('programa.configurado',r);return {ok:true};}
    if(action==='reward_save') {if(d.id&&!isAdmin&&first('hub_offers','reward={:r}',{r:d.id}))throw new ForbiddenError('A gestão administra as ofertas de parceiros.');const p=find('programs',d.program);if(!isAdmin&&p.getString('company')!==cid)throw new ForbiddenError('Programa não autorizado.');if(!clean(d.name)||!clean(d.financier))fail('Nome e financiador são obrigatórios.');const data={company:p.getString('company'),program:p.id,name:clean(d.name),description:clean(d.description),points_cost:Math.ceil(num(d.points_cost)),cost:num(d.cost),stock:Math.floor(num(d.stock)),financier:clean(d.financier),status:d.status||'active'};const prev=d.id?owned('rewards',d.id):null;if(prev&&prev.getString('station_id'))fail('Use a gestão de benefícios locais.');if(prev&&prev.getString('program')!==p.id)fail('O programa de uma recompensa existente não pode ser alterado.');const r=prev?patch(prev,data):make('rewards',data);audit('recompensa.salva',r);return {ok:true};}
    if(action==='redemption_status') {operator();const r=owned('redemptions',d.id);if(r.getString('merchant_id') && !isAdmin)throw new ForbiddenError('Use o balcão do comércio ou encaminhe à gestão.');if(r.getString('status')!=='available')fail('Este resgate já foi processado.');if(d.status==='used'){if(r.getString('station_id')&&r.getString('station_id')!==d.station)fail('Confirme o eletroposto correto.');if(r.getString('offer_until')&&r.getString('offer_until')<today())fail('Vale vencido.');patch(r,{status:'used',settlement:r.getBool('offer_settle')?'pending':''});}else if(d.status==='reversed'){const w=find('wallets',r.getString('wallet'));make('points',{company:w.getString('company'),wallet:w.id,amount:r.getInt('points_cost'),key:'reversal:'+r.id,reason:'Estorno de resgate'});patch(w,{balance:w.getFloat('balance')+r.getInt('points_cost')});const reward=find('rewards',r.getString('reward'));patch(reward,{stock:reward.getInt('stock')+1});patch(r,{status:'reversed'});}else fail('Status inválido.');audit('resgate.'+d.status,r);return {ok:true};}
    if(action==='referral_reject') {const r=owned('referrals',d.id);if(r.getString('status')!=='pending')fail('Indicação já processada.');patch(r,{status:'rejected'});audit('indicacao.rejeitada',r);return {ok:true};}
    if(action==='import_sessions') {
      if(!Array.isArray(d.rows)||d.rows.length<1||d.rows.length>500)fail('Importe de 1 a 500 linhas por arquivo.');let imported=0,duplicates=0,unmatched=0;const affectedUsers={};
      d.rows.sort((a,b)=>new Date(a.occurred).getTime()-new Date(b.occurred).getTime()).forEach((row,index)=>{
        const external=clean(row.external_id);if(!external)fail('Linha '+(index+1)+': identificador de sessão obrigatório.');if(first('sessions','company = {:c} && external_id = {:e}',{c:cid,e:external})){duplicates++;return;}
        const date=new Date(row.occurred);if(!isFinite(date.getTime())||date.getTime()>Date.now()+300000||!/(Z|[+-]\d{2}:?\d{2})$/.test(clean(row.occurred)))fail('Linha '+(index+1)+': data inválida, futura ou sem fuso horário.');
        let dr=null;const identity=clean(row.driver_id);if(identity){const matches=list('drivers','company = {:c} && (id = {:i} || external_id = {:i} || email = {:i})',{c:cid,i:identity});if(matches.length===1)dr=matches[0];}
        let unit='';if(row.unit){const units=list('units','company = {:c} && (id = {:i} || name = {:i})',{c:cid,i:clean(row.unit)});if(units.length!==1)fail('Linha '+(index+1)+': unidade não encontrada ou nome ambíguo. Use o ID da unidade.');unit=units[0].id;}
        const status=row.status==='cancelled'?'cancelled':'confirmed';if(!['confirmed','cancelled'].includes(row.status))fail('Linha '+(index+1)+': status deve ser confirmed ou cancelled.');
        if(network.twin(context,{kwh:num(row.kwh),at:date.getTime(),unit,driver:dr?dr.id:''})){duplicates++;return;}
        register({external,dr,unit,date,kwh:row.kwh,amount:row.amount,status});imported++;if(!dr)unmatched++;else if(status==='confirmed'&&dr.getString('user'))affectedUsers[dr.getString('user')]=true;
      });
      Object.keys(affectedUsers).forEach((uid)=>{try{app.attempt(()=>syncAchievements(app,uid));}catch(err){$app.logger().error('achievement sync failed','user',uid,'err',String(err));}});
      const marker=make('audit_logs',{company:cid,actor:actor.id,action:'recargas.importadas',entity:'sessions',details:{imported,duplicates,unmatched}});return {ok:true,imported,duplicates,unmatched,id:marker.id};
    }
    if(action==='cancel_session') {
      undo(owned('sessions',d.id));return {ok:true};
    }
    if(action==='station_price_log') {
      if(!isAdmin)throw new ForbiddenError('Acesso exclusivo da administração.');
      const s=find('map_stations',String(d.station));
      const h=make('station_price_history',{station:s.id,operator:s.getString('station_operator'),price_per_kwh:s.getFloat('price_per_kwh'),parking_fee:s.getString('parking_fee'),activation_fee:s.getString('activation_fee'),other_fees:s.getString('other_fees'),source:s.getString('price_source')||'manual',notes:clean(d.notes),changed_by:actor.id});
      return {ok:true,id:h.id};
    }
    if(action==='station_duplicate') {
      if(!isAdmin)throw new ForbiddenError('Acesso exclusivo da administração.');
      const src=find('map_stations',String(d.id));
      const copyFields=['station_operator','operator_name','operator_color','cep','description','phone','address','city','state','country','latitude','longitude','power_kw','individual_power','connector','technology','num_chargers','num_connectors','available_connectors','occupied_connectors','unavailable_connectors','available','occupied','price_per_kwh','parking_fee','activation_fee','other_fees','currency','is_free','price_source','price_notes','status','hours','website','navigation_url','observations','sponsored','featured'];
      const data={};copyFields.forEach(n=>{const v=src.get(n);if(v!==null&&v!==undefined&&v!=='')data[n]=v;});
      data.name=(src.getString('name')||'Eletroposto')+' (cópia)';
      data.published=false;data.source='manual';data.source_id='dup_'+src.id+'_'+$security.randomString(6);data.reliability='confirmed';
      data.origin='manual';data.deleted=false;
      const dup=make('map_stations',data);audit('eletroposto.duplicado',dup);return {ok:true,id:dup.id};
    }
    if(action==='station_import') {
      if(!isAdmin)throw new ForbiddenError('Acesso exclusivo da administração.');
      const rows=Array.isArray(d.rows)?d.rows:[];
      if(rows.length<1||rows.length>5000)fail('Importe de 1 a 5000 eletropostos por arquivo.');
      const filename=clean(d.filename)||'importacao.csv';
      const col=app.findCollectionByNameOrId('map_stations');
      const validStatus=['available','occupied','offline','maintenance','unknown'];
      const validTech=['','AC','DC','AC/DC'];
      let imported=0,duplicates=0,errors=0;
      const errorRows=[];
      // Pre-load existing source_ids and name+coord keys for dedup (bounded scan).
      const existingIds=app.findRecordsByFilter('map_stations','source_id != ""','',0,0,{});
      const idSet={};existingIds.forEach(r=>{idSet[r.getString('source_id')]=true;});
      const existingByName=app.findRecordsByFilter('map_stations','id != ""','',0,0,{});
      const nameCoordSet={};existingByName.forEach(r=>{const k=(r.getString('name')||'').toLowerCase()+'|'+Number(r.getFloat('latitude')).toFixed(5)+'|'+Number(r.getFloat('longitude')).toFixed(5);nameCoordSet[k]=true;});
      rows.forEach((row,index)=>{
        const name=clean(row.name);
        const lat=Number(row.latitude);const lon=Number(row.longitude);
        if(!name){errors++;errorRows.push({row:index+2,error:'Nome ausente'});return;}
        if(!isFinite(lat)||lat<-90||lat>90||!isFinite(lon)||lon<-180||lon>180){errors++;errorRows.push({row:index+2,error:'Coordenadas inválidas'});return;}
        const tech=String(row.technology||'').toUpperCase();
        if(tech&&!validTech.includes(tech)){errors++;errorRows.push({row:index+2,error:'Tecnologia inválida'});return;}
        const status=String(row.status||'available').toLowerCase();
        if(!validStatus.includes(status)){errors++;errorRows.push({row:index+2,error:'Status inválido'});return;}
        const sourceId=clean(row.source_id);
        const dedupKey=sourceId||(name.toLowerCase()+'|'+lat.toFixed(5)+'|'+lon.toFixed(5));
        if((sourceId&&idSet[sourceId])||nameCoordSet[dedupKey]){duplicates++;return;}
        // Never silently overwrite: only create new stations. Existing valid data is preserved.
        const data={name,operator_name:clean(row.operator_name),operator_color:'',address:clean(row.address),city:clean(row.city),state:clean(row.state),country:clean(row.country)||'Brasil',cep:clean(row.cep),latitude:lat,longitude:lon,power_kw:Number(row.power_kw)||0,individual_power:Number(row.individual_power)||0,connector:clean(row.connector),technology:tech,num_chargers:Number(row.num_chargers)||0,num_connectors:Number(row.num_connectors)||0,price_per_kwh:Number(row.price_per_kwh)||0,parking_fee:clean(row.parking_fee),activation_fee:clean(row.activation_fee),other_fees:clean(row.other_fees),currency:'BRL',is_free:/^(true|1|sim)$/i.test(String(row.is_free).trim()) && !(Number(row.price_per_kwh)>0),price_source:'manual',price_notes:'',status,hours:clean(row.hours),website:clean(row.website),phone:clean(row.phone),source:'manual',source_id:sourceId||('imp_'+$security.randomString(8)),reliability:'confirmed',sponsored:false,featured:false,published:true,origin:'manual',deleted:false};
        try{app.attempt(()=>make('map_stations',data));idSet[data.source_id]=true;nameCoordSet[dedupKey]=true;imported++;}catch(err){errors++;errorRows.push({row:index+2,error:String(err)});}
      });
      const summary={filename,total:rows.length,imported,duplicates,errors,errorRows:errorRows.slice(0,50)};
      const imp=make('station_imports',{filename,status:'completed',total:rows.length,imported,duplicates,errors,summary,actor:actor.id});
      audit('eletropostos.importados',imp);return {ok:true,imported,duplicates,errors,total:rows.length,id:imp.id};
    }
    fail('Operação não reconhecida.');
  }
};
