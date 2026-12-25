import { mailtoHref, whatsappUrl } from '../lib/contact-links.ts';

/**
 * How people reach Flashub. These two are models. Write the real ones here and the buttons
 * start to work on every page. The WhatsApp number takes the area code: '(11) 91234-5678'.
 */
const email = 'contato@seudominio.com.br';
const whatsapp = '(00) 00000-0000';

const digits = whatsapp.replace(/\D/g, '');

export const contact = [
	{
		name: 'E-mail',
		value: email,
		action: 'Escrever',
		/** Empty while the address is still the model. */
		href: email.endsWith('@seudominio.com.br') ? '' : mailtoHref({ email, subject: 'Dúvida sobre o Flashub' }),
	},
	{
		name: 'WhatsApp',
		value: whatsapp,
		action: 'Abrir conversa',
		href: /[1-9]/.test(digits) ? whatsappUrl({ phone: digits.length > 11 ? digits : '55' + digits, text: 'Olá! Tenho uma dúvida sobre o Flashub.' }) : '',
	},
];
