/** The two pretend networks of the demonstration, connected through the same door a real one would use, and the page that commands them. */
import { join } from 'node:path';
import { createNetwork } from './ocpi-network.mjs';

const brl = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
const kwh = (n) => n.toLocaleString('pt-BR');
/** A made-up number that passes the check digits. */
const doc = '529.982.247-25';

export async function startNetworks({ folder, host, port }) {
	const violeta = createNetwork({ host, port, party: 'VIO', name: 'Rede Violeta', places: ['Alameda', 'Hospital', 'Shopping'], file: join(folder, 'rede-violeta.json'), page: (call) => page(call) });
	const aurora = createNetwork({ host, port: port + 1, party: 'AUR', name: 'Rede Aurora', places: ['Posto Lagoa', 'Posto Mirante'], file: join(folder, 'rede-aurora.json') });
	const networks = {
		violeta: { net: violeta, name: 'Rede Violeta', people: { teste: ['Motorista Teste', 'VIO-1001'], novo: ['Motorista Novo', 'VIO-1002'], ninguem: ['Pessoa que não está na lista', 'VIO-9999'] } },
		aurora: { net: aurora, name: 'Rede Aurora', people: { teste: ['Motorista Teste', 'AUR-2001'], ninguem: ['Pessoa que não está na lista', 'AUR-9999'] } },
	};
	const client = (code) => ({ uid: 'APP-' + code, contract: code });
	await Promise.all([violeta.listen(), aurora.listen()]);

	const running = new Map();
	let last = 'Nada enviado ainda.';
	/** Forty minutes of recharge in some seconds. */
	async function charge(id, person, place, total) {
		const { net, name, people } = networks[id];
		if (running.has(id)) return;
		const started = await net.charge.start({ client: client(people[person][1]), place });
		running.set(id, true);
		last = name + ': a recarga de ' + people[person][0] + ' começou em ' + net.places[place] + '.';
		const step = Math.round((total / 12) * 100) / 100;
		let done = 0;
		const timer = setInterval(async () => {
			try {
				if (++done <= 12) return await net.charge.grow(started.id, done < 12 ? step : Math.max(0, Math.round((total - step * 11) * 100) / 100));
				clearInterval(timer);
				running.delete(id);
				const { cdr } = await net.charge.finish(started.id);
				last = name + ': registro final de ' + kwh(cdr.total_energy) + ' kWh enviado. Recibo: ' + net.places[place] + ', ' + brl.format(new Date(cdr.end_date_time)) + ', ' + kwh(cdr.total_energy) + ' kWh.';
			} catch (error) {
				clearInterval(timer);
				running.delete(id);
				last = name + ': o envio falhou (' + error.message + ').';
			}
		}, 1000);
	}
	const actions = {
		charge: ({ network, person, place, total }) => charge(network, person, Number(place), Number(total) || 24.6),
		async strange({ network, person }) {
			const { net, name, people } = networks[network];
			await net.publish(net.record({ client: client(people[person][1]), kwh: 180, minutes: 6 }));
			last = name + ': 180 kWh em 6 minutos. Deve ficar em conferência.';
		},
		async credit({ network }) {
			const { net, name } = networks[network];
			const undone = new Set(net.state.cdrs.map((c) => c.credit_reference_id).filter(Boolean));
			const target = net.state.cdrs.filter((c) => !c.credit && !undone.has(c.id) && c.total_energy < 150).pop();
			if (!target) { last = 'Não há recarga para cancelar.'; return; }
			await net.credit(target);
			last = name + ': cancelou a recarga de ' + kwh(target.total_energy) + ' kWh.';
		},
		power({ network }) {
			const { net, name } = networks[network];
			net.control.down = net.control.silent = !net.control.down;
			last = name + (net.control.down ? ': fora do ar. As recargas ficam guardadas nela.' : ': voltou. O Flashub busca o que faltou.');
		},
	};
	async function page({ req, res, url, body }) {
		if (req.method === 'POST') {
			if (req.headers['content-type'] !== 'application/json' || !actions[body.do] || !networks[body.network]) return res.writeHead(400).end();
			await actions[body.do](body);
			return res.writeHead(204).end();
		}
		if (url.pathname === '/estado') {
			res.writeHead(200, { 'content-type': 'application/json' });
			return res.end(JSON.stringify({
				last, networks: Object.fromEntries(Object.entries(networks).map(([id, { net }]) => [id, { down: net.control.down, busy: running.has(id) }])),
				mails: violeta.state.mails.slice(0, 5).map((m) => ({ to: m.to, subject: m.subject, at: brl.format(new Date(m.at)) })),
			}));
		}
		res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
		res.end(html(networks));
	}

	return {
		networks,
		close: () => Promise.all([violeta.close(), aurora.close()]),
		/** Puts both on the air, the way a person would in the panel. Only does what is missing. */
		async connect({ request, list, save, admin, driver, driverEmail, newcomerEmail }) {
			const act = (token, action, body = {}) => request('/api/ev/action', { token, body: { action, ...body } });
			const call = (action, company) => request('/api/ev/network', { token: admin, body: { action, company } });
			for (const [id, { net, name }] of Object.entries(networks)) {
				const [company] = await list('companies', 'name = "' + name + '"');
				if (!(await list('programs', 'company = "' + company.id + '" && scope = "operator"')).length) await save('programs', { company: company.id, scope: 'operator', name, status: 'active', points_per_kwh: 1, validity_days: 365, referral_points: 30 });
				const { link } = await act(admin, 'network_panel', { company: company.id });
				if (link?.stage === 'live' && net.state.hub) continue;
				if (link?.stage === 'live') await act(admin, 'network_stop', { company: company.id });
				await act(admin, 'network_save', { company: company.id, url: net.versions, key: net.state.invite, agreement: true });
				const shaken = await call('handshake', company.id);
				if (!shaken.ok) throw Error(name + ': ' + shaken.message);
				await net.publish(net.record({ client: client('TESTE'), kwh: 5.2, minutes: 12 }));
				await act(admin, 'network_start_live', { company: company.id });
				await act(admin, 'network_clients_save', { company: company.id, rows: id === 'violeta'
					? [{ name: 'Motorista Teste', email: driverEmail, doc, code: 'VIO-1001' }, { name: 'Motorista Novo', email: newcomerEmail, code: 'VIO-1002' }]
					: [{ name: 'Motorista Teste', email: 'outro.email@demo.test', doc, code: 'AUR-2001' }] });
				if (id === 'violeta') {
					await act(driver, 'network_connect', { company: company.id });
					await net.publish(net.record({ client: client('VIO-1001'), place: 1, kwh: 22.4, minutes: 35 }));
					await net.publish(net.record({ client: client('VIO-1001'), kwh: 180, minutes: 6 }));
				}
				await net.publish(net.record({ client: client(id === 'violeta' ? 'VIO-9999' : 'AUR-9999'), kwh: 17.35, end: Date.now() - 36e5 }));
			}
		},
	};
}

const html = (networks) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rede simulada</title><style>
*{box-sizing:border-box}body{margin:0;background:#f7f0e2;color:#12201d;font:16px/1.5 Manrope,system-ui,sans-serif;font-variant-numeric:tabular-nums}main{max-width:1000px;margin:auto;padding:36px 20px 60px}h1{font-size:clamp(30px,5vw,44px);line-height:1.08;letter-spacing:-.05em;margin:0}em{font-family:Georgia,serif;font-weight:400}p{margin:8px 0;color:#4a5b52}.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px;margin-top:24px}section{background:#fffdf5;border-radius:24px;padding:24px;display:grid;gap:14px;align-content:start}h2{font-size:22px;letter-spacing:-.03em;margin:0}label{display:grid;gap:5px;font-weight:700;font-size:15px}select,input{min-height:48px;width:100%;border:1.5px solid #717c6a;border-radius:12px;background:#fff;color:inherit;font:inherit;padding:8px 12px}button{min-height:48px;border:0;border-radius:13px;background:#ece4d2;color:#12201d;font:inherit;font-weight:750;padding:8px 18px;cursor:pointer}button.go{background:#12201d;color:#d4ee88}button:disabled{opacity:.5}button:focus-visible{outline:3px solid #3a6518;outline-offset:2px}.now{background:#12201d;color:#f3f9e7;margin-top:24px}.now p{color:#f3f9e7;margin:0}li{padding:10px 0;border-top:1px solid #d9d0b8;overflow-wrap:anywhere}ul{list-style:none;margin:0;padding:0}li b{display:block;font-size:19px}</style>
<main><h1>Rede <em>simulada</em></h1><p>Aqui você faz o papel da rede de recarga. Deixe o Flashub aberto ao lado, em Perfil, Conexões. Tudo é fictício.</p>
<section class="now" role="status"><p id="last"></p></section><div class="g">${Object.entries(networks).map(([id, { net, name, people }]) => `<section data-net="${id}"><h2>${name}</h2>
<label>Quem recarrega<select name="person">${Object.entries(people).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
<label>Onde<select name="place">${net.places.map((p, i) => `<option value="${i}">${p}</option>`).join('')}</select></label>
<label>Energia, em kWh<input name="total" type="number" min="1" max="90" step="0.1" value="24.6"></label>
<button class="go" data-do="charge">Fazer uma recarga (13 segundos)</button><button data-do="credit">Cancelar a última recarga</button><button data-do="strange">Enviar energia impossível</button><button data-do="power">Derrubar a rede</button></section>`).join('')}
<section><h2>E-mails enviados</h2><p>Na demonstração, os e-mails param aqui. CPF fictício do Motorista Teste na Rede Aurora: <b>${doc}</b></p><ul id="mails"></ul></section></div></main>
<script>const $=s=>document.querySelector(s);async function draw(){const s=await fetch('/estado').then(r=>r.json());$('#last').textContent=s.last;for(const [id,n] of Object.entries(s.networks)){const b=$('[data-net='+id+']');b.querySelector('.go').disabled=n.busy||n.down;b.querySelector('[data-do=power]').textContent=n.down?'Religar a rede':'Derrubar a rede'}const u=$('#mails');u.replaceChildren(...(s.mails.length?s.mails:[{subject:'Nenhum ainda',to:'',at:''}]).map(m=>{const l=document.createElement('li'),b=document.createElement('b');b.textContent=m.subject;l.append(b,[m.to,m.at].filter(Boolean).join(', '));return l}))}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-do]');if(!b)return;const n=b.closest('[data-net]'),v=k=>n.querySelector('[name='+k+']').value;b.disabled=true;await fetch('/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({do:b.dataset.do,network:n.dataset.net,person:v('person'),place:v('place'),total:v('total')})}).catch(()=>{});b.disabled=false;draw()});draw();setInterval(draw,1000)</script></html>`;
