// Cadastro público de operador: cria a empresa como "pending" + o gestor
// (operator) + programa de fidelidade próprio. A administração aprova depois.
routerAdd('POST', '/api/ev/company-request', (e) => {
  const data = e.requestInfo().body || {};
  const clean = (v) => String(v || '').trim();
  const name = clean(data.name);
  const document = clean(data.document);
  const contact_email = clean(data.contact_email);
  const operatorName = clean(data.operator_name);
  const email = clean(data.email).toLowerCase();
  const phone = clean(data.phone);
  const password = String(data.password || '');
  if (name.length < 2) throw new BadRequestError('Informe o nome da empresa.');
  if (!operatorName) throw new BadRequestError('Informe o nome do responsável.');
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new BadRequestError('Informe um e-mail válido para o gestor.');
  if (password.length < 8) throw new BadRequestError('A senha deve ter no mínimo 8 caracteres.');
  let result;
  $app.runInTransaction((txApp) => {
    const make = (c, d) => { const r = new Record(txApp.findCollectionByNameOrId(c)); Object.keys(d).forEach(k => r.set(k, d[k])); txApp.save(r); return r; };
    const dupEmail = txApp.findRecordsByFilter('users', 'email = {:e}', '', 0, 0, {e: email});
    if (dupEmail.length) throw new BadRequestError('Já existe uma conta com este e-mail. Faça login ou use outro e-mail.');
    if (document) {
      const dupDoc = txApp.findRecordsByFilter('companies', 'document = {:d}', '', 0, 0, {d: document});
      if (dupDoc.length) throw new BadRequestError('Já existe um cadastro com este documento.');
    }
    const company = make('companies', { name, document, contact_email, status: 'pending', general_rewards: false });
    make('programs', { company: company.id, name: name + ' Rewards', scope: 'operator', status: 'active', points_per_kwh: 1, validity_days: 365, referral_points: 50 });
    const u = new Record(txApp.findCollectionByNameOrId('users'));
    u.set('name', operatorName);
    u.set('email', email);
    u.set('role', 'operator');
    u.set('company', company.id);
    u.set('phone', phone);
    u.set('verified', false);
    u.setPassword(password);
    txApp.save(u);
    make('memberships', { company: company.id, user: u.id, role: 'owner' });
    make('audit_logs', { company: company.id, actor: u.id, action: 'empresa.solicitada', entity: 'companies', entity_id: company.id, details: { name, document, contact_email, operator: email } });
    result = { ok: true };
  });
  return e.json(200, result);
});

routerAdd('POST', '/api/ev/action', (e) => {
  const auth=e.auth;
  if(!auth || auth.collection().name!=='users')throw new UnauthorizedError('Entre na sua conta para continuar.');
  const data=e.requestInfo().body || {};
  let result;
  $app.runInTransaction((txApp)=>{
    const actor=txApp.findRecordById('users',auth.id);
    result=require(__hooks+'/ev-lib.js').execute(txApp,actor,String(data.action||''),data);
  });
  return e.json(200,result);
}, $apis.requireAuth('users'));

// The page of an invitation opens before there is an account: it shows only a first name and the rule.
routerAdd('GET', '/api/ev/invite/{code}', (e) => {
  const invite = require(__hooks + '/invites.js').peek($app, e.request.pathValue('code'));
  if (!invite) throw new NotFoundError('Convite não encontrado.');
  return e.json(200, invite);
});

onRecordUpdate((e) => {
  const confirmed = e.record.getString('role') === 'driver' && e.record.getBool('verified') && !e.record.original().getBool('verified');
  e.next();
  if (!confirmed) return;
  const notice = new Record(e.app.findCollectionByNameOrId('notifications'));
  for (const [key, value] of Object.entries({ user: e.record.id, title: 'E-mail confirmado', body: 'Agora você pode resgatar benefícios e participar de campanhas.', read: false, kind: 'account', target: 'email' })) notice.set(key, value);
  e.app.save(notice);
}, 'users');

onRecordEnrich((e)=>{
  if(e.requestInfo.auth && e.requestInfo.auth.getString('role')==='admin')e.record.unhide('email');
  e.next();
},'users');

onRecordCreateRequest((e) => {
  if (!e.record.getString('role')) e.record.set('role', 'driver');
  if (e.record.getString('role') !== 'driver') return e.next();
  // OAuth creates the private record before the driver can supply a missing photo.
  if (e.requestInfo().context !== 'oauth2' && !e.record.getUnsavedFiles('avatar').length) throw new BadRequestError('Escolha uma foto de perfil.');
  e.record.set('public_profile', false);
  const body = e.requestInfo().body;
  const key = String(body.signup_vehicle || '');
  if (!key) return e.next();

  const { signupVehicle } = require(__hooks + '/progression.js');
  const car = signupVehicle(key, String(body.signup_color || ''));
  if (!car) throw new BadRequestError('Escolha um carro e uma cor disponíveis no catálogo.');
  const app = e.app;
  // PocketBase sends the create response after this transaction commits.
  app.runInTransaction(txApp => {
    e.app = txApp;
    try {
      e.next();
      const record = new Record(txApp.findCollectionByNameOrId('hub_vehicles'), { ...car, owner: e.record.id });
      txApp.save(record);
    } finally {
      e.app = app;
    }
  });
}, 'users');

onMailerRecordPasswordResetSend((e)=>{
  const link=$app.settings().meta.appURL+'/_/#/auth/confirm-password-reset/'+e.meta.token;
  e.message.from.name='Flashub';e.message.subject='Defina sua senha — Flashub';e.message.html='<h2>Acesse o Flashub</h2><p>Use o link abaixo para definir uma nova senha.</p><p><a href="'+link+'">Definir minha senha</a></p><p>Se você não solicitou esta alteração, ignore esta mensagem.</p>';e.next();
},'users');

onMailerRecordVerificationSend((e)=>{
  const link=$app.settings().meta.appURL+'/_/#/auth/confirm-verification/'+e.meta.token;
  e.message.from.name='Flashub';e.message.subject='Confirme seu e-mail — Flashub';e.message.html='<h2>Bem-vindo ao Flashub</h2><p>Confirme seu e-mail para associar recargas e utilizar benefícios com segurança.</p><p><a href="'+link+'">Confirmar meu e-mail</a></p>';e.next();
},'users');

onRecordUpdateRequest(e=>{
 if(e.record.getString('role')==='driver'&&!e.record.getString('avatar')&&!e.record.getUnsavedFiles('avatar').length&&(e.record.original().getString('avatar')||e.record.getString('name')!==e.record.original().getString('name')||e.record.getBool('public_profile')!==e.record.original().getBool('public_profile')))throw new BadRequestError('Cadastre sua foto para salvar o perfil.');
 e.next();
},'users');

// Google can register drivers only. Approved business roles are never set by client input.
onRecordAuthWithOAuth2Request(e => {
  if (e.providerName === 'google') {
    if (!e.oAuth2User || !e.oAuth2User.email) {
      throw new BadRequestError('Use uma conta Google com e-mail verificado.');
    }
    if (!e.record) {
      e.createData = {
        role: 'driver',
        public_profile: false,
        name: String(e.oAuth2User.name || '').trim(),
      };
    }
  }
  e.next();
}, 'users');
