/**
 * Lets many programs share the one session of the test database. Each group of messages (a query from start to end) runs
 * alone, and whoever opens a transaction keeps the database until it ends, so two connections never mix.
 */
import { createServer } from 'node:net';

const SSL = 80877103, GSS = 80877104, CANCEL = 80877102, START = 196608;

export async function openWire({ db, port = 0, host = '127.0.0.1' }) {
	const waiting = [];
	const sockets = new Set();
	let owner = null;
	/** Resolves when it is this connection's turn. Inside its own transaction the turn is already taken. */
	const turn = (socket) => (owner === socket ? Promise.resolve() : new Promise((go) => { waiting.push({ socket, go }); next(); }));
	function next() {
		if (owner) return;
		const first = waiting.shift();
		if (first) { owner = first.socket; first.go(); }
	}
	const leave = () => { owner = null; next(); };

	const server = createServer((socket) => {
		let bytes = Buffer.alloc(0), group = [], started = false, line = Promise.resolve();
		sockets.add(socket);
		socket.setNoDelay(true);
		const run = (messages) => {
			line = line.then(async () => {
				if (socket.destroyed) return;
				await turn(socket);
				try {
					for (const message of messages) await db.runExclusive(() => db.execProtocolRawStream(message, { onRawData: (data) => { if (socket.writable) socket.write(Buffer.from(data)); } }));
				} finally {
					if (!db.isInTransaction()) leave();
				}
			}).catch((error) => socket.destroy(error));
		};
		socket.on('data', (data) => {
			bytes = Buffer.concat([bytes, data]);
			for (;;) {
				if (bytes.length < (started ? 5 : 8)) return;
				const size = started ? 1 + bytes.readInt32BE(1) : bytes.readInt32BE(0);
				if (bytes.length < size) return;
				const message = new Uint8Array(bytes.subarray(0, size)), type = started ? String.fromCharCode(bytes[0]) : bytes.readInt32BE(4);
				bytes = bytes.subarray(size);
				if (type === SSL || type === GSS) socket.write('N');
				else if (type === CANCEL || type === 'X') return socket.end();
				else if (type === START) { started = true; run([message]); }
				else {
					group.push(message);
					// `Q` is a whole query; the others end in `S`, or in `H` when more is coming.
					if (type === 'Q' || type === 'S') { run(group); group = []; }
				}
			}
		});
		socket.on('error', () => {});
		socket.on('close', () => {
			sockets.delete(socket);
			// Somebody left in the middle: what was not saved goes back.
			line = line.then(async () => { if (owner === socket) { if (db.isInTransaction()) await db.exec('rollback'); leave(); } }).catch(() => {});
		});
	});
	await new Promise((done, fail) => { server.once('error', fail); server.listen(port, host, done); });
	return {
		port: server.address().port,
		async close() { for (const socket of sockets) socket.destroy(); await new Promise((done) => server.close(done)); },
	};
}
