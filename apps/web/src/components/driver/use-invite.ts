import { useState } from 'react';
import type { WorkspaceData } from '@/lib/workspace-data';

/** The person's referral codes, one per network, starting with the one that pays more. */
export function listInvites({ records, user }: WorkspaceData) {
	return records.drivers
		.filter(d => d.user === user?.id)
		.map(d => {
			const program = records.programs.find(p => p.company === d.company && p.scope === 'operator');
			return { id: d.id, code: (d.referral_code as string) || '', name: program?.name || 'Programa da operadora', points: Number(program?.referral_points) || 0 };
		})
		.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'pt-BR'));
}

export function useInvite() {
	const [message, setMessage] = useState('');
	async function share(code: string) {
		const text = `Recarregue com mais benefícios! Meu código de indicação Flashub: ${code}`;
		const url = `${window.location.origin}/motorista?indicacao=${encodeURIComponent(code)}`;
		setMessage('');
		try {
			if (navigator.share) await navigator.share({ title: 'Flashub', text, url });
			else {
				await navigator.clipboard.writeText(`${text}\n${url}`);
				setMessage('Convite copiado. Agora é só enviar.');
			}
		} catch (e) {
			// Closing the share sheet is a choice, not a failure.
			if (!(e instanceof DOMException && e.name === 'AbortError')) setMessage('Não deu para compartilhar. Você pode copiar o código.');
		}
	}
	async function copy(code: string) {
		try {
			await navigator.clipboard.writeText(code);
			setMessage('Código copiado.');
		} catch {
			setMessage(`Seu código: ${code}`);
		}
	}
	return { message, share, copy };
}
