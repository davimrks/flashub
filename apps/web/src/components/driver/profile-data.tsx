import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useRevalidator } from 'react-router';
import { Camera, CarFront, Check, ChevronRight, KeyRound, LogOut, Mail, MapPin, MapPinned, Phone, Trash2, UserRound } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { errorText, evAction, type EvRecord } from '@/lib/ev';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { completion, fieldProblem, phoneMask, stateCode, states } from '@/lib/profile-fields';
import { drives, fetchRankings, shortScore, type RankingEntry } from '@/lib/rankings';
import type { WorkspaceData } from '@/lib/workspace-data';
import { avatarUrl, portrait } from './driver-photo';
import { useArrival, useToast } from './use-profile';
import { modelLabel, type Vehicle } from './vehicle';

type Field = 'name' | 'phone' | 'city' | 'state';
const fields: Record<Field, { label: string; icon: typeof Phone; auto: string; saved: string }> = {
	name: { label: 'Nome', icon: UserRound, auto: 'name', saved: 'Nome salvo.' },
	phone: { label: 'Telefone', icon: Phone, auto: 'tel-national', saved: 'Telefone salvo.' },
	city: { label: 'Cidade', icon: MapPin, auto: 'address-level2', saved: 'Cidade salva.' },
	state: { label: 'Estado', icon: MapPinned, auto: 'address-level1', saved: 'Estado salvo.' },
};

function DataRow({ field, value, onSave }: { field: Field; value: string; onSave: (value: string) => Promise<void> }) {
	const { label, icon: Icon, auto } = fields[field];
	const [open, setOpen] = useState(false);
	const [text, setText] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const row = useRef<HTMLButtonElement>(null);
	const input = useRef<HTMLInputElement & HTMLSelectElement>(null);
	useEffect(() => { if (open) input.current?.focus(); }, [open]);
	const close = () => { setOpen(false); setError(''); requestAnimationFrame(() => row.current?.focus()); };
	async function save(event: FormEvent) {
		event.preventDefault();
		const next = text.trim();
		const problem = fieldProblem(field, next);
		if (problem) { setError(problem); input.current?.focus(); return; }
		if (next === value) return close();
		setBusy(true);
		setError('');
		// What was typed stays on the screen if this fails.
		try { await onSave(next); close(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
	}
	const shown = field === 'state' ? states[stateCode(value) as keyof typeof states] || value : value;
	const id = 'pf-' + field;
	if (!open) return (
		<button ref={row} className="pf-row" data-item={field} onClick={() => { setText(field === 'state' ? stateCode(value) : field === 'phone' ? phoneMask(value) : value); setOpen(true); }}>
			<Icon size={21} aria-hidden="true" /><span><small>{label}</small><b>{shown || 'Ainda não informado'}</b></span><i>{value ? 'Mudar' : 'Adicionar'}</i>
		</button>
	);
	const control = { id, ref: input, value: text, 'aria-invalid': !!error, 'aria-describedby': error ? id + '-error' : undefined, autoComplete: auto };
	return (
		<form className="pf-edit" onSubmit={save} onKeyDown={e => { if (e.key === 'Escape') close(); }}>
			<label htmlFor={id}>{label}</label>
			{field === 'state'
				? <select {...control} onChange={e => setText(e.target.value)}><option value="">Escolha o estado</option>{Object.entries(states).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select>
				: <input {...control} onChange={e => setText(field === 'phone' ? phoneMask(e.target.value) : e.target.value)} type={field === 'phone' ? 'tel' : 'text'} placeholder={field === 'phone' ? '(00) 00000-0000' : undefined} enterKeyHint="done" />}
			{error && <p id={id + '-error'} role="alert">{error}</p>}
			<div><button className="pf-btn pf-dark" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button><button type="button" className="pf-btn" onClick={close}>Cancelar</button></div>
		</form>
	);
}

function Face({ url }: { url: string }) {
	return <span className="pf-photo">{url ? <img src={url} alt="" /> : <UserRound size={30} aria-hidden="true" />}</span>;
}

export function ProfileData({ workspace }: { workspace: WorkspaceData }) {
	const revalidator = useRevalidator();
	const { logout } = useAuth();
	const [person, setPerson] = useState(workspace.user as EvRecord);
	const [car, setCar] = useState<Vehicle | null>();
	const [me, setMe] = useState<RankingEntry | null>(null);
	const [sending, setSending] = useState('');
	const { say, node } = useToast();
	useArrival(true);
	useEffect(() => { if (workspace.user) setPerson(workspace.user); }, [workspace.user]);
	useEffect(() => {
		let open = true;
		evAction('vehicle_get').then(r => { if (open) setCar(r.vehicle as Vehicle | null); }, () => {});
		// Without the ranking the preview shows only how the name appears.
		fetchRankings({ scope: 'global', metric: 'kwh', preset: '30d' }).then(r => { if (open) setMe(r.me); }, () => {});
		return () => { open = false; };
	}, []);

	async function update(change: Record<string, unknown>) {
		setPerson(await pb.collection('users').update<EvRecord>(person.id, change));
		revalidator.revalidate();
	}
	async function save(field: Field, value: string) {
		const before = String(person[field] || '');
		await update({ [field]: value });
		say(fields[field].saved, () => { update({ [field]: before }).then(() => say('Voltou como estava.'), e => say(errorText(e))); });
	}
	async function photo(file?: File) {
		if (!file) return;
		setSending('photo');
		try { await update({ avatar: await portrait(file) }); say('Foto salva.'); } catch (e) { say(errorText(e)); } finally { setSending(''); }
	}
	const seen = person.public_profile !== false;
	async function show(value: boolean) {
		setPerson(p => ({ ...p, public_profile: value }));
		try { await update({ public_profile: value }); } catch (e) { setPerson(p => ({ ...p, public_profile: !value })); say(errorText(e)); }
	}
	async function mail(type: 'verify' | 'password') {
		setSending(type);
		try {
			await (type === 'verify' ? pb.collection('users').requestVerification(person.email) : pb.collection('users').requestPasswordReset(person.email));
			say(type === 'verify' ? 'Enviamos o link de confirmação. Confira seu e-mail.' : 'Enviamos o link para trocar a senha. Confira seu e-mail.');
		} catch (e) { say(errorText(e)); } finally { setSending(''); }
	}
	const filled = completion(person);
	const url = avatarUrl(person);
	const place = [person.city, stateCode(person.state) || person.state].filter(Boolean).join(', ');
	const tag = person.verified
		? <em className="pf-tag" data-good><Check size={15} aria-hidden="true" />Confirmado</em>
		: <button className="pf-btn" disabled={sending === 'verify'} onClick={() => void mail('verify')}>{sending === 'verify' ? 'Enviando…' : 'Confirmar'}</button>;
	const line = (icon: ReactNode, text: string) => <>{icon}<span><b>{text}</b></span><ChevronRight size={20} aria-hidden="true" /></>;
	return (
		<div className="pf-two">
			<div className="pf-stack">
				<section className="pf-pass on-dark">
					<div>
						<label className="pf-camera"><Face url={url} /><span><Camera size={16} aria-hidden="true" /></span><span className="sr-only">{url ? 'Trocar foto' : 'Adicionar foto'}</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={sending === 'photo'} onChange={e => { void photo(e.target.files?.[0]); e.target.value = ''; }} /></label>
						<div><h2>{person.name || 'Motorista'}</h2><p>{sending === 'photo' ? 'Salvando a foto…' : place || 'Cidade ainda não informada'}</p></div>
					</div>
					<p><b>{filled.text}</b><span>{filled.done} de {filled.total}</span></p>
					<div className="pf-meter" aria-hidden="true"><i style={{ transform: 'scaleX(' + filled.done / filled.total + ')' }} /></div>
				</section>
				<section className="pf-card">
					<h2>Como os outros veem você</h2>
					<div className="pf-asme on-dark">{me && <strong>{me.position}º</strong>}<Face url={seen ? url : ''} /><b>{seen ? person.name || 'Participante' : 'Participante anônimo'}</b>{me && <i>{shortScore('kwh', me.score)}</i>}</div>
					<div className="pf-switch">
						<span id="pf-seen"><b>Aparecer nos rankings</b><small>{seen ? 'Seu nome e sua foto ficam visíveis.' : 'Só a sua posição aparece, sem nome nem foto.'}</small></span>
						<button role="switch" aria-checked={seen} aria-labelledby="pf-seen" onClick={() => void show(!seen)}><i /></button>
					</div>
				</section>
			</div>
			<section className="pf-card pf-data">
				<h2>Seus dados</h2>
				{(Object.keys(fields) as Field[]).map(f => <DataRow key={f} field={f} value={String(person[f] || '')} onSave={value => save(f, value)} />)}
				<div className="pf-row" data-item="email"><Mail size={21} aria-hidden="true" /><span><small>E-mail</small><b>{person.email}</b></span>{tag}</div>
				<Link className="pf-row" to="/motorista?aba=perfil&veiculo=1"><CarFront size={21} aria-hidden="true" /><span><small>Carro</small><b>{car ? car.brand + ' ' + modelLabel(car.brand, car.model) : car === null ? 'Ainda não cadastrado' : 'Seu carro na garagem'}</b>{car?.drive && <small>{drives[car.drive]}</small>}</span><i>{car === null ? 'Cadastrar' : 'Trocar'}</i></Link>
				<p className="pf-fine">O e-mail confirmado encontra só os cadastros de motorista que são seus.</p>
				<h2>Conta</h2>
				<button className="pf-row" disabled={sending === 'password'} onClick={() => void mail('password')}>{line(<KeyRound size={21} aria-hidden="true" />, 'Trocar senha')}</button>
				<Link className="pf-row" to="/duvidas#contato"><Trash2 size={21} aria-hidden="true" /><span><b>Excluir conta</b><small>O pedido é feito pelos contatos do Flashub.</small></span><ChevronRight size={20} aria-hidden="true" /></Link>
				<Link className="pf-row" to="/login" replace onClick={logout}>{line(<LogOut size={21} aria-hidden="true" />, 'Sair da conta')}</Link>
			</section>
			{node}
		</div>
	);
}
