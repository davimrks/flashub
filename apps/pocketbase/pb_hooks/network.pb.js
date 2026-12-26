/// <reference path="../pb_data/types.d.ts" />
// Doors of the charging networks. The rules are in network.js; the calls to a network are in ocpi-client.js.

cronAdd('network-pull', '* * * * *', () => require(__hooks + '/ocpi-client.js').due($app));

// Actions that call a network or send an e-mail cannot hold the database while they wait.
routerAdd('POST', '/api/ev/network', (e) => {
	const auth = e.auth;
	const data = e.requestInfo().body || {};
	const action = String(data.action || '');
	const lib = require(__hooks + '/ev-lib.js');
	const client = require(__hooks + '/ocpi-client.js');
	if (!require(__hooks + '/network.js').installed($app)) throw new BadRequestError('As recargas automáticas ainda não estão disponíveis neste servidor.');

	if (action === 'start') {
		const inside = {};
		let result;
		$app.runInTransaction((tx) => { result = lib.execute(tx, tx.findRecordById('users', auth.id), 'network_start', data, inside); });
		if (inside.mail) {
			const { to, code, network } = inside.mail;
			const clean = (v) => v.replace(/[&<>"]/g, '');
			try {
				$app.newMailClient().send(new MailerMessage({
					from: { address: $app.settings().meta.senderAddress, name: $app.settings().meta.senderName }, to: [{ address: to }],
					subject: code + ' é o seu código do Flashub',
					html: '<p>Alguém pediu para conectar a sua conta da ' + clean(network) + ' ao Flashub.</p><p>Se foi você, digite este código no aplicativo:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">' + code + '</p><p>Ele vale por 10 minutos. Se não foi você, ignore este e-mail: nada muda na sua conta.</p>',
				}));
			} catch (error) {
				// The answer cannot tell whether the CPF is a client, so the failure stays in the log.
				$app.logger().error('network code e-mail', 'error', String(error));
			}
		}
		return e.json(200, result);
	}

	const role = auth.getString('role');
	const company = role === 'admin' ? String(data.company || '') : role === 'operator' ? auth.getString('company') : '';
	if (!company) throw new ForbiddenError('Acesso exclusivo do operador.');
	if ($app.findRecordById('companies', company).getString('status') !== 'active') throw new BadRequestError('Empresa suspensa. Entre em contato com a administração.');
	const link = $app.findRecordsByFilter('network_links', 'company = {:c}', '', 1, 0, { c: company })[0];
	if (!link) throw new BadRequestError('Comece informando o endereço e a chave da rede.');
	if (action === 'handshake') return e.json(200, client.handshake($app, link.id));
	if (action === 'pull') return e.json(200, client.pull($app, link.id));
	throw new BadRequestError('Operação não reconhecida.');
}, $apis.requireAuth('users'));

// ---------- What a network calls ----------
routerAdd('GET', '/api/ocpi/versions', (e) => require(__hooks + '/ocpi-server.js').answer(e, 'versions'));
routerAdd('GET', '/api/ocpi/{version}', (e) => require(__hooks + '/ocpi-server.js').answer(e, 'detail'));
for (const method of ['GET', 'POST', 'PUT', 'DELETE']) routerAdd(method, '/api/ocpi/{version}/credentials', (e) => require(__hooks + '/ocpi-server.js').answer(e, 'credentials'));
routerAdd('POST', '/api/ocpi/{version}/cdrs', (e) => require(__hooks + '/ocpi-server.js').answer(e, 'cdrs'), $apis.bodyLimit(500000));
routerAdd('GET', '/api/ocpi/{version}/cdrs/{id}', (e) => require(__hooks + '/ocpi-server.js').answer(e, 'cdr'));
for (const method of ['GET', 'PUT', 'PATCH']) routerAdd(method, '/api/ocpi/{version}/sessions/{country}/{party}/{id}', (e) => require(__hooks + '/ocpi-server.js').answer(e, 'session'), $apis.bodyLimit(500000));
