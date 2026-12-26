/** One pair of hands: runs a rule from start to end, waiting for each answer of the main thread. */
const { workerData, receiveMessageOnPort } = require('node:worker_threads');
const { createWorld } = require('./world.js');

const { port, signal, catalogue, doors } = workerData;
const flag = new Int32Array(signal);

function ask(request, limit = 120000) {
	Atomics.store(flag, 0, 0);
	port.postMessage(request);
	if (Atomics.wait(flag, 0, 0, limit) === 'timed-out') throw new Error('O banco de dados não respondeu.');
	const { message } = receiveMessageOnPort(port);
	if (message.error) throw Object.assign(new Error(message.error.message), message.error);
	return message.value;
}

const { $app } = createWorld({ ask, catalogue });
const doorOf = require(doors);

for (;;) {
	// Between two jobs the thread sleeps here, without spending the processor.
	const job = ask({ op: 'next' }, Infinity);
	let answer;
	try {
		answer = { value: doorOf[job.door]($app, job.input) };
	} catch (error) {
		const status = error.status || 500;
		answer = { error: { status, message: status === 500 ? 'Something went wrong while processing your request.' : error.message, data: error.data, ...(status === 500 && { detail: String(error.stack || error) }) } };
	}
	ask({ op: 'done', answer: JSON.parse(JSON.stringify(answer)) });
}
