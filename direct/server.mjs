import { createServer } from 'node:http';
import { getLlama, LlamaChatSession, ChatMLChatWrapper } from 'node-llama-cpp';

const origin = process.env.CHAT_ORIGIN || 'https://mishirji-chat.onrender.com';
const llama = await getLlama({ gpu: false, build: 'never' });
const model = await llama.loadModel({ modelPath: './model.gguf', useMmap: false });
const context = await model.createContext({ contextSize: 3072, batchSize: 32, threads: 2 });
const sequence = context.getSequence();
let busy = false;
let remaining = 20;
setInterval(() => {
  remaining = 20;
}, 60000).unref();

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  const end = (code, message = '') => res.writeHead(code).end(message);
  if (req.method === 'GET' && req.url === '/health') return end(200, 'ready');
  if (req.headers.origin !== origin || req.url !== '/chat') return end(403);
  if (req.method === 'OPTIONS') return end(204);
  if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') return end(400);
  let messages;
  try {
    let body = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 35000) return end(413);
    }
    messages = JSON.parse(body).messages;
    if (
      !Array.isArray(messages) ||
      messages.length > 39 ||
      messages.at(-1)?.role !== 'user' ||
      !messages.every(
        (m) =>
          ['user', 'assistant'].includes(m?.role) &&
          typeof m.text === 'string' &&
          m.text.trim() &&
          m.text.length <= 8000,
      )
    )
      return end(400);
  } catch {
    return end(400);
  }
  if (busy || remaining <= 0) return end(429);
  busy = true;
  remaining--;
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  const timeout = setTimeout(() => controller.abort(), 150000);
  let session;
  try {
    const last = messages.pop().text;
    let budget = 2550 - model.tokenize(last).length;
    if (budget < 0) return end(413);
    const history = [];
    for (const m of messages.reverse()) {
      budget -= model.tokenize(m.text).length + 10;
      if (budget < 0) break;
      history.unshift(
        m.role === 'user' ? { type: 'user', text: m.text } : { type: 'model', response: [m.text] },
      );
    }
    if (history[0]?.type === 'model') history.shift();
    session = new LlamaChatSession({ contextSequence: sequence, chatWrapper: new ChatMLChatWrapper() });
    session.setChatHistory([
      {
        type: 'system',
        text: 'You are Mishirji, a helpful assistant. Answer the user directly and concisely. Write the requested content. You cannot browse, send messages or take external actions.',
      },
      ...history,
    ]);
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    const emit = (obj) => res.write(JSON.stringify(obj) + '\n');
    await session.prompt(last, {
      signal: controller.signal,
      maxTokens: 384,
      temperature: 0.25,
      topK: 40,
      topP: 0.9,
      onTextChunk: (chunk) => {
        if (!controller.signal.aborted) emit({ chunk });
      },
    });
    emit({ done: true });
    res.end();
  } catch {
    if (!res.headersSent) end(503);
    else res.end();
  } finally {
    clearTimeout(timeout);
    session?.dispose();
    try {
      await sequence.clearHistory();
    } catch {
      process.exit(1);
    }
    busy = false;
  }
});
server.requestTimeout = 15000;
server.listen(Number(process.env.PORT || 9081), '0.0.0.0', () => console.log('Chat ready'));
