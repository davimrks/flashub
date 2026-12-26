/**
 * Server-only Integrated AI plumbing: the platform model credentials, the
 * streaming proxy, chat-history persistence, and image storage.
 *
 * Never import this from a component or hook — it holds the API key that bills
 * this site, and the build fails on a client import anyway. UI talks to
 * `@/api/integrated-ai-api`, which calls the resource route that calls this.
 *
 * Everything here is provisioned by the platform: model credentials, and
 * the environment variables below. Never ask the visitor or the site owner for
 * an OpenAI / Gemini / Anthropic key.
 */
import { REQUIRE_LOGIN } from '@/constants/ai-assistant.config';
import { apiError } from '@/lib/api.server';
import logger from '@/lib/logger.server';
import { personOf, rulesServer } from '@/lib/supabase.server';
import { clientIdentifier, createRateLimiter } from '@/lib/rate-limit.server';

export type ContentBlock =
	| { type: 'text'; text: string }
	| { type: 'image'; image: string };

/** What the model API accepts and returns as prior turns. */
type HistoryMessage = {
	role: 'user' | 'assistant' | 'tool';
	content: string;
	images?: string[];
	tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[];
	tool_call_id?: string;
	agent_name?: string;
};

type StreamEvent = {
	type: string;
	data: Record<string, unknown> & { content?: string };
	metadata?: { agent_name?: string };
};

type StoredMessage = {
	role: 'user' | 'assistant';
	content: ContentBlock[] | StreamEvent[];
};

/** Turns beyond this are dropped from the prompt, oldest first. */
const MAX_HISTORY_MESSAGES = 60;

const MAX_IMAGES_PER_MESSAGE = 5;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

/** Ceiling on one message's text, so a pasted novel can't run up the model bill. */
export const MAX_MESSAGE_BYTES = 256 * 1024;

/** Model calls are the expensive endpoint, so they get a tighter budget than `/api/*` at large. */
const ASSISTANT_WINDOW_SECONDS = 60;
const ASSISTANT_MAX_REQUESTS = 10;

/** Kept in history because the transcript has to read back the way it streamed. */
const HISTORY_EVENT_TYPES = new Set(['reasoning', 'content', 'tool_use', 'tool_result', 'error']);

/** Streamed a token at a time, so consecutive frames of these types are merged before storing. */
const SQUASHABLE_EVENT_TYPES = new Set(['content', 'reasoning', 'error']);

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const IMAGE_SIGNATURES: { mime: string; matches: (bytes: Uint8Array) => boolean }[] = [
	{
		mime: 'image/jpeg',
		matches: bytes => bytes.length >= 3 && bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF,
	},
	{
		mime: 'image/png',
		matches: bytes => bytes.length >= 8
			&& bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47
			&& bytes[4] === 0x0D && bytes[5] === 0x0A && bytes[6] === 0x1A && bytes[7] === 0x0A,
	},
	{
		mime: 'image/webp',
		matches: (bytes) => {
			const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));

			return bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
		},
	},
];

const requireEnv = (name: string): string => {
	const value = process.env[name];

	if (!value) {
		throw new Error(`${name} is not set — was Integrated AI enabled for this site?`);
	}

	return value;
};

/**
 * Per-client budget for model calls, on top of the shared `/api/*` limiter.
 * Returns false when the caller has spent it and the route should answer 429.
 */
export const consumeAssistantRateLimit = createRateLimiter({
	maxRequests: ASSISTANT_MAX_REQUESTS,
	windowSeconds: ASSISTANT_WINDOW_SECONDS,
});

/**
 * The person behind the request, or `null` when the request carries no session. Throws 401 for a broken session and 403 for
 * an unverified e-mail: anyone can register, so this check is what keeps throwaway accounts from spending model credits.
 */
export const resolveChatUserId = async (request: Request): Promise<string | null> => {
	if (!request.headers.get('authorization')) return null;

	const person = await personOf(request);

	if (!person) {
		throw apiError(401, 'Your session has expired. Please sign in again.');
	}

	if (!person.user.verified) {
		throw apiError(403, 'Please verify your email to use the assistant. Check your inbox for the verification link.');
	}

	return person.user.id;
};

/**
 * Who may talk to the assistant at all, enforced here rather than in the
 * resource route: the route is yours to edit, and an edit that dropped this
 * check would expose this site's model credentials as an open proxy.
 *
 * Returns null for an allowed anonymous visitor, which happens only while
 * `REQUIRE_LOGIN` is false.
 */
const requireChatAccess = async (request: Request): Promise<string | null> => {
	const userId = await resolveChatUserId(request);

	if (REQUIRE_LOGIN && !userId) {
		throw apiError(401, 'Please sign in or create an account to use the assistant.');
	}

	return userId;
};

const detectImageMime = (bytes: Uint8Array): string | null =>
	IMAGE_SIGNATURES.find(signature => signature.matches(bytes))?.mime ?? null;

/**
 * Stores images uploaded by the signed-in visitor and returns where each one is.
 *
 * The declared content type is ignored in favour of the file's own magic bytes,
 * so a renamed executable cannot ride in as a `.png`.
 */
export const uploadImages = async ({ request, images }: { request: Request; images: File[] }): Promise<string[]> => {
	const userId = await requireChatAccess(request) || 'visitante';

	if (images.length > MAX_IMAGES_PER_MESSAGE) {
		throw apiError(400, `Up to ${MAX_IMAGES_PER_MESSAGE} images per message`);
	}

	const uploads = images.map(async (image) => {
		if (image.size > MAX_IMAGE_BYTES) {
			throw apiError(400, `Images must be smaller than ${MAX_IMAGE_BYTES / (1024 * 1024)}MB`);
		}

		const bytes = new Uint8Array(await image.arrayBuffer());
		const mime = detectImageMime(bytes);

		if (!mime || !ALLOWED_IMAGE_MIME_TYPES.includes(mime)) {
			throw apiError(400, `Only ${ALLOWED_IMAGE_MIME_TYPES.join(', ')} images are supported`);
		}

		const [name] = await rulesServer().files.keep('copilot', userId, [new File([bytes], image.name || 'imagem', { type: mime })]);

		return ['copilot', userId, name].join('/');
	});

	return Promise.all(uploads);
};

/** Images of the conversation are references to the closed shelf of the person, never an address chosen by the browser. */
export const isOwnFileReference = (reference: string, userId: string): boolean => reference.startsWith('copilot/' + userId + '/') && !reference.includes('..');

const mapUserMessage = async (content: ContentBlock[]): Promise<HistoryMessage> => {
	const blocks = Array.isArray(content) ? content : [];
	const images = await Promise.all(blocks
		.filter((block): block is Extract<ContentBlock, { type: 'image' }> => block.type === 'image')
		.map(block => rulesServer().files.link('copilot', block.image)));

	return {
		role: 'user',
		content: blocks
			.filter((block): block is Extract<ContentBlock, { type: 'text' }> => block.type === 'text')
			.map(block => block.text)
			.join('\n'),
		...(images.length > 0 && { images }),
	};
};

const mapAssistantMessages = (events: StreamEvent[]): HistoryMessage[] => {
	const messages: HistoryMessage[] = [];

	for (const event of Array.isArray(events) ? events : []) {
		const agentName = event.metadata?.agent_name;
		const content = typeof event.data.content === 'string' ? event.data.content : '';

		if (event.type === 'tool_result') {
			messages.push({
				role: 'tool',
				tool_call_id: String(event.data.tool_call_id ?? ''),
				content,
				...(agentName && { agent_name: agentName }),
			});
			continue;
		}

		const toolCalls = event.type === 'tool_use'
			? (event.data.tool_calls as { id: string; name: string; input: unknown }[] | undefined)
			: undefined;

		messages.push({
			role: 'assistant',
			content,
			...(toolCalls && {
				tool_calls: toolCalls.map(toolCall => ({
					id: toolCall.id,
					type: 'function' as const,
					function: { name: toolCall.name, arguments: JSON.stringify(toolCall.input) },
				})),
			}),
			...(agentName && { agent_name: agentName }),
		});
	}

	return messages;
};

/** Prior turns for one user, oldest first, in the shape the model API expects. */
const getHistory = async (userId: string): Promise<HistoryMessage[]> => {
	const stored = await rulesServer().run<StoredMessage[]>('copilot_history', { user: userId, limit: MAX_HISTORY_MESSAGES });
	const turns = await Promise.all(stored.map(async ({ role, content }) =>
		role === 'user' ? [await mapUserMessage(content as ContentBlock[])] : mapAssistantMessages(content as StreamEvent[])));

	return turns.flat();
};

const parseEvents = async (stream: ReadableStream<Uint8Array>): Promise<StreamEvent[]> => {
	const reader = stream.getReader();
	const decoder = new TextDecoder();
	const events: StreamEvent[] = [];
	let buffer = '';

	try {
		for (;;) {
			const { done, value } = await reader.read();

			if (done) {
				return events;
			}

			buffer += decoder.decode(value, { stream: true });

			const lines = buffer.split('\n');
			buffer = lines.pop() ?? '';

			for (const line of lines) {
				if (!line.startsWith('data: ')) {
					continue;
				}

				const payload = line.slice('data: '.length);

				if (payload === '[DONE]') {
					return events;
				}

				const event = JSON.parse(payload) as StreamEvent;

				if (event.type === 'error') {
					throw new Error(String(event.data.content ?? 'Model request failed'));
				}

				events.push(event);
			}
		}
	} finally {
		await reader.cancel().catch(() => {});
	}
};

/** Text arrives one token per frame; stored history keeps one frame per contiguous run. */
const squashEvents = (events: StreamEvent[]): StreamEvent[] => {
	const squashed: StreamEvent[] = [];

	for (const event of events) {
		const previous = squashed[squashed.length - 1];
		const isMergeable = previous
			&& previous.type === event.type
			&& SQUASHABLE_EVENT_TYPES.has(event.type);

		if (isMergeable) {
			squashed[squashed.length - 1] = {
				...previous,
				data: { ...previous.data, content: `${previous.data.content ?? ''}${event.data.content ?? ''}` },
			};
			continue;
		}

		squashed.push(event);
	}

	return squashed;
};

const saveTurn = (userId: string, messages: StoredMessage[]) => rulesServer().run('copilot_save', { user: userId, messages });

const encoder = new TextEncoder();

const sseFrame = (event: { type: string; data: Record<string, unknown> }): Uint8Array =>
	encoder.encode(`data: ${JSON.stringify(event)}\n\n`);

/**
 * Asks the model and returns the SSE stream to hand straight back to the
 * browser. The turn is persisted from a second copy of the stream, and a final
 * `completed` frame is emitted once that has settled — so a client that reloads
 * history right after the stream ends sees the turn it just had.
 *
 * Anonymous turns stream normally but are not stored: history is per user, and
 * there is no one to attribute them to. They are only reachable while
 * `REQUIRE_LOGIN` is false.
 *
 * The visitor is identified and charged against the per-client assistant budget
 * here, not in the calling route, so an edited route cannot spend this site's
 * model credits without a session or past the limit.
 */
export const streamAssistant = async ({
	request,
	systemPrompt,
	userMessage,
}: {
	request: Request;
	systemPrompt: string;
	userMessage: ContentBlock[];
}): Promise<ReadableStream<Uint8Array>> => {
	const userId = await requireChatAccess(request);

	if (!await consumeAssistantRateLimit(userId ?? clientIdentifier(request))) {
		throw apiError(429, 'Too many messages, please try again in a minute');
	}

	const history = userId ? await getHistory(userId) : [];
	const proxyEntranceId = process.env.PROXY_ENTRANCE_ID;

	const response = await fetch(`${requireEnv('INTEGRATED_AI_API_URL')}/generate`, {
		method: 'POST',
		headers: {
			'Accept': 'text/event-stream',
			'Content-Type': 'application/json',
			'Authorization': `Bearer ${requireEnv('INTEGRATED_AI_API_KEY')}`,
			...(proxyEntranceId && { 'X-Proxy-Entrance-Id': proxyEntranceId }),
		},
		body: JSON.stringify({
			website_id: process.env.WEBSITE_ID,
			history: [...history, await mapUserMessage(userMessage)],
			system_prompt: systemPrompt,
			stream: true,
			environment: process.env.NODE_ENV === 'production' ? 'prod' : 'dev',
		}),
	});

	if (!response.ok || !response.body) {
		const details = await response.text().catch(() => 'unknown error');

		throw new Error(`Model request failed with status ${response.status}: ${details}`);
	}

	const [clientStream, historyStream] = response.body.tee();

	const persisted = (async () => {
		const events = await parseEvents(historyStream);

		if (!userId) {
			return;
		}

		await saveTurn(userId, [
			{ role: 'user', content: userMessage },
			{ role: 'assistant', content: squashEvents(events.filter(event => HISTORY_EVENT_TYPES.has(event.type))) },
		]);
	})().catch((error: unknown) => {
		// The visitor already has their answer; only the transcript is lost.
		logger.error(`Failed to store assistant turn: ${error instanceof Error ? error.message : String(error)}`);
	});

	return clientStream.pipeThrough(
		new TransformStream<Uint8Array, Uint8Array>({
			async flush(controller) {
				await persisted;

				controller.enqueue(sseFrame({ type: 'completed', data: { content: '[COMPLETED]' } }));
			},
		}),
	);
};
