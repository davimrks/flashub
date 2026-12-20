import {DriverPhoto,avatarUrl,portrait} from './driver-photo';
import { useState } from 'react';
import { useRevalidator, Link } from 'react-router';
import { ArrowLeft, Mail, LogOut, ShieldCheck, Trophy } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { errorText } from '@/lib/ev';
import { Switch } from '@/components/ui/switch';
import type { WorkspaceData } from '@/lib/workspace-data';

export function ProfileDataForm({ workspace, onBack }: { workspace: WorkspaceData; onBack: () => void }) {
	const user = workspace.user;
	const revalidator = useRevalidator();
	const { logout } = useAuth();
	const [error, setError] = useState('');
	const [message, setMessage] = useState('');
	const [publicProfile, setPublicProfile] = useState(user?.public_profile !== false);
	const form = useFormSubmission({
		resetOnSuccess: false,
		submit: async (v) => {
			setError('');
			try {
				const avatar=await portrait(v.avatar);
    await pb.collection('users').update(user!.id, {
     ...(avatar?{avatar}:{}),
					name: v.name,
					phone: v.phone,
					city: v.city,
					state: v.state,
					public_profile: v.public_profile === 'true',
				});
				await pb.collection('users').authRefresh();
				setMessage('Seu perfil foi atualizado.');
				revalidator.revalidate();
			} catch (e) {
				setError(errorText(e));
				throw e;
			}
		},
	});

	async function mail(type: string) {
		try {
			if (type === 'verify') await pb.collection('users').requestVerification(user!.email);
			else await pb.collection('users').requestPasswordReset(user!.email);
			setMessage(type === 'verify' ? 'Link de confirmação enviado. Confira seu e-mail.' : 'Link de redefinição de senha enviado.');
		} catch (e) {
			setError(errorText(e));
		}
	}

	return (
		<div className="profile-center">
			<button className="profile-back" onClick={onBack}>
				<ArrowLeft size={16} /> Voltar ao perfil
			</button>
			<h1 className="page-title">Meus dados</h1>
			<p className="page-subtitle mb-6">Atualize seu contato, sua cidade e a visibilidade do perfil.</p>
			<section className="panel p-5">
				<form onSubmit={form.onSubmit} className="grid gap-4">
					<input {...form.honeypotProps} />
					<DriverPhoto current={avatarUrl(user)} required={user?.role==='driver'}/>
     <h2 className="section-title">Identificação e contato</h2>
     <label className="field">
						Nome completo
						<input name="name" autoComplete="name" defaultValue={user?.name} required />
					</label>
					<label className="field">
						Telefone
						<input name="phone" type="tel" placeholder="(00) 00000-0000" autoComplete="tel" defaultValue={user?.phone} />
					</label>
					<label className="field">
						E-mail
						<input value={user?.email || ''} disabled readOnly />
					</label>
					<h2 className="section-title">Onde você mora</h2><div className="grid gap-4 sm:grid-cols-2">
						<label className="field">
							Cidade
							<input name="city" autoComplete="address-level2" defaultValue={user?.city} placeholder="Sua cidade" />
						</label>
						<label className="field">
							Estado
							<input name="state" autoComplete="address-level1" defaultValue={user?.state} placeholder="Ex. SP" />
						</label>
					</div>
					<input type="hidden" name="public_profile" value={publicProfile ? 'true' : 'false'} />
					<h2 className="section-title">Privacidade</h2><div className="flex items-center justify-between rounded-lg border border-border p-3">
						<div>
							<p className="flex items-center gap-1.5 text-xs font-bold">
								<Trophy size={14} /> Perfil público no ranking
							</p>
							<p className="mt-1 text-[10px] text-muted-foreground">Mostra seu nome e foto nos rankings. Desative para aparecer como anônimo.</p>
						</div>
						<Switch aria-label="Perfil público no ranking" checked={publicProfile} onCheckedChange={setPublicProfile} />
					</div>
					<div className="flex items-center gap-2 text-[10px] text-muted-foreground">
						<ShieldCheck size={14} />
						{user?.verified ? 'E-mail confirmado' : 'E-mail aguardando confirmação'}
					</div>
					{error && <p className="error-box">{error}</p>}
					{message && <p className="success-box" role="status">{message}</p>}
					<button className="btn btn-primary" disabled={form.isSubmitting}>
						{form.isSubmitting ? 'Salvando...' : 'Salvar perfil'}
					</button>
				</form>
				<div className="mt-5 flex flex-wrap gap-2 border-t pt-5">
					{!user?.verified && (
						<button className="btn" onClick={() => mail('verify')}>
							<Mail size={14} /> Confirmar e-mail
						</button>
					)}
					<button className="btn" onClick={() => mail('password')}>
						Redefinir senha
					</button>
					<Link to="/login" onClick={logout} className="btn">
						<LogOut size={14} /> Sair da conta
					</Link>
				</div>
			</section>
			<p className="mt-5 text-[10px] leading-relaxed text-muted-foreground">
				O e-mail confirmado é usado para associar apenas os cadastros de motoristas que correspondem a você. Recargas sem identificação não são atribuídas à sua conta.
			</p>
		</div>
	);
}
