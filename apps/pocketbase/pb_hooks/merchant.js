function execute(action, data, context) {
  const {actor, role, list, first, find, make, patch, fail, audit, clean, today, app} = context;
  const loyalty = require(__hooks + '/loyalty.js');
  const manager = role === 'admin';
  if (!manager && role !== 'merchant') throw new ForbiddenError('Acesso exclusivo da loja ou da gestão.');

  function grants() {
    return manager
      ? list('hub_merchant_staff','id != ""')
      : list('hub_merchant_staff','user = {:u} && active = true',{u:actor.id});
  }
  function permittedShop(id) {
    if (!manager && !first('hub_merchant_staff','user={:u} && merchant={:m} && active=true',{u:actor.id,m:id})) {
      throw new ForbiddenError('Você não tem acesso a esta loja.');
    }
    return find('hub_merchants',id);
  }
  function receiptView(r) {
    const stored = r.getString('status');
    const until = r.getString('offer_until');
    return {
      id:r.id, code:r.getString('code'), station:r.getString('station_id'), place:r.getString('offer_place'),
      terms:r.getString('offer_terms'), until,
      status:stored==='available' && until && until<today() ? 'expired' : stored,
      cost:r.getFloat('cost'), financier:r.getString('offer_financier'),
      settlement:r.getString('settlement'), issued:r.getString('created'),
    };
  }

  if (action==='merchant_access') {
    if (!manager) throw new ForbiddenError('Apenas a gestão pode conceder ou revogar acessos.');
    const shop=permittedShop(clean(data.merchant));
    if (data.id) {
      const grant=find('hub_merchant_staff',data.id);
      if(grant.getString('merchant')!==shop.id) fail('O vínculo pertence a outra loja.');
      if(typeof data.owner==='boolean'&&grant.getBool('owner')!==data.owner){
        patch(grant,{owner:data.owner});
        audit(data.owner?'comercio.responsavel_definido':'comercio.responsavel_removido',grant,{merchant:shop.id});
      }
      const active=typeof data.active==='boolean'?data.active:grant.getBool('active');
      if(grant.getBool('active')!==active){
        patch(grant,{active});
        audit(active?'comercio.acesso_restaurado':'comercio.acesso_revogado',grant,{merchant:shop.id});
      }
      return {ok:true};
    }
    const email=clean(data.email).toLowerCase(), name=clean(data.name);
    if(!name || name.length>100 || email.length>254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('Informe nome e e-mail do caixa.');
    let user=first('users','email={:e}',{e:email});
    if(user && user.getString('role')!=='merchant') fail('O endereço já pertence a outro perfil. Use o e-mail do caixa.');
    if(!user){
      user=new Record(app.findCollectionByNameOrId('users'));
      user.set('email',email);
      user.set('name',name);
      user.set('role','merchant');
      user.setPassword($security.randomString(40));
      app.save(user);
    }
    const old=first('hub_merchant_staff','merchant={:m} && user={:u}',{m:shop.id,u:user.id});
    if(!old || !old.getBool('active')){
      const grant=old?patch(old,{active:true}):make('hub_merchant_staff',{merchant:shop.id,user:user.id,active:true});
      audit('comercio.convite',grant,{merchant:shop.id});
    }
    return {ok:true,email};
  }

  if(action==='merchant_desk'){
    const access=grants();
    const shops=(manager ? list('hub_merchants','id != ""') : [...new Set(access.map(r=>r.getString('merchant')))].map(id=>find('hub_merchants',id)))
      .map(shop=>({id:shop.id,name:shop.getString('name'),station:shop.getString('station'),address:shop.getString('address'),active:shop.getBool('active'),owner:manager||access.some(r=>r.getString('merchant')===shop.id&&r.getBool('owner'))}));
    if(!data.merchant) return {shops};
    const shop=permittedShop(clean(data.merchant));
    const station=find('map_stations',shop.getString('station'));
    const params={m:shop.id};
    const offers=list('hub_offers','merchant={:m}',params).map(offer=>{
      const reward=find('rewards',offer.getString('reward'));
      const receipts=list('redemptions','merchant_id={:m} && reward={:r}',{...params,r:reward.id});
      return {
        id:offer.id,name:reward.getString('name'),stock:reward.getInt('stock'),until:offer.getString('until'),
        status:reward.getString('status'),settle:offer.getBool('settle'),
        issued:receipts.length, used:receipts.filter(r=>r.getString('status')==='used').length,
        reversed:receipts.filter(r=>r.getString('status')==='reversed').length,
      };
    });
    const rows=app.findRecordsByFilter('redemptions','merchant_id={:m}','-created',100,0,params).map(receiptView)
      .concat(loyalty.shopHolders(context,shop).map(h=>loyalty.shopReceipt(context,shop,h)))
      .sort((a,b)=>Date.parse(b.issued.replace(' ','T'))-Date.parse(a.issued.replace(' ','T'))).slice(0,100);
    const settlement=list('redemptions','merchant_id={:m} && settlement!=""',params).map(receiptView);
    const staff=manager ? access.filter(r=>r.getString('merchant')===shop.id).map(r=>{
      const u=find('users',r.getString('user'));
      return {id:r.id,name:u.getString('name'),email:u.getString('email'),active:r.getBool('active'),owner:r.getBool('owner')};
    }) : [];
    return {shops,stationName:station.getString('name'),offers,rows,settlement,staff,loyalty:!!loyalty.shopCard(context,shop)?.getBool('active')};
  }

  const shop=permittedShop(clean(data.merchant));
  if(action==='merchant_settle'){
    if(!manager) throw new ForbiddenError('A conciliação é exclusiva da gestão.');
    const r=first('redemptions','merchant_id={:m} && id={:id}',{m:shop.id,id:clean(data.id)});
    if(!r || r.getString('status')!=='used') fail('O vale precisa estar utilizado nesta loja.');
    if(r.getString('settlement')==='reconciled')return {ok:true};
    if(r.getString('settlement')!=='pending')fail('Este vale não tem repasse pendente.');
    patch(r,{settlement:'reconciled'});
    audit('comercio.repasse_conciliado',r,{merchant:shop.id,cost:r.getFloat('cost')});
    return {ok:true};
  }
  if(action!=='merchant_lookup' && action!=='merchant_consume')fail('Operação de balcão inválida.');
  const code=clean(data.code).toUpperCase();
  if(!/^EV-[A-Z0-9]{8}$/.test(code)) fail('Informe o código completo do vale.');
  const r=first('redemptions','merchant_id={:m} && code={:c}',{m:shop.id,c:code});
  if(!r){
    const holder=loyalty.findShopPrize(context,shop,code);
    if(holder){
      const receipt=loyalty.shopReceipt(context,shop,holder);
      if(action==='merchant_lookup')return {receipt};
      if(!shop.getBool('active'))fail('Esta loja está desativada.');
      if(receipt.status!=='available')return {consumed:false,receipt};
      loyalty.use(context,holder,{merchant:shop.id});
      return {consumed:true,receipt:loyalty.shopReceipt(context,shop,holder)};
    }
  }
  if(!r)fail('Vale não encontrado nesta loja. Confira o código, o comércio e o ponto.');
  const receipt=receiptView(r);
  if(action==='merchant_lookup')return {receipt};
  if(!shop.getBool('active'))fail('Esta loja está desativada.');
  if(receipt.station!==shop.getString('station') || data.station!==receipt.station) fail('Confirme o eletroposto indicado no vale.');
  if(receipt.status!=='available')return {consumed:false,receipt};
  if(!receipt.until)fail('Vale antigo sem validade registrada. Encaminhe à gestão.');
  patch(r,{status:'used',settlement:r.getBool('offer_settle')?'pending':''});
  audit('resgate.used',r,{merchant:shop.id,station:receipt.station});
  make('notifications',{company:r.getString('company'),user:r.getString('user'),title:'Vale utilizado',body:receipt.place,read:false,kind:'benefit',target:r.id});
  return {consumed:true,receipt:receiptView(r)};
}
module.exports={execute};
