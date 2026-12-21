// All chat inference runs in this worker. Only the pinned public files leave the origin.
const runtime = 'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/esm/';
const weights =
  'https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF/resolve/657e078c94084481950a2d555a941481f715536b/LFM2.5-350M-Q4_K_M.gguf';
let engine;
const progress = (progress) => postMessage({ progress });

async function asset(cache, url, hash, type) {
  const key = '/offline-assets/' + hash;
  const cached = await cache.match(key);
  if (cached) return cached.blob();
  const response = await fetch(url, { credentials: 'omit' });
  if (!response.ok) throw Error('Download failed');
  const reader = response.body.getReader();
  let bytes = 0,
    mb = 0;
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    bytes += value.length;
    if (url === weights && Math.floor(bytes / 1e6) > mb) {
      mb = Math.floor(bytes / 1e6);
      progress('Saving model · ' + mb + ' / 229 MB');
    }
  }
  const blob = new Blob(chunks, { type });
  chunks.length = 0;
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  if (Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join('') !== hash)
    throw Error('Download did not match pinned file');
  await cache.put(key, new Response(blob));
  return blob;
}
async function start() {
  const cache = await caches.open('mishirji-model-v1');
  const js = await asset(
    cache,
    runtime + 'index.js',
    '39fe66c525981b00933f01f2d974cca051fd408cac27cf00720f8daf0421ac39',
    'application/javascript',
  );
  const wasm = await asset(
    cache,
    runtime + 'wasm/wllama.wasm',
    '4479bbad00e1d88b434c846313ceac3e47b4fb96107e691546e78ea3d99f62f5',
    'application/wasm',
  );
  const model = await asset(
    cache,
    weights,
    '7e6f72643caafc9a68256686638c4d7916f2cec76d1df478d4c3ddcd95a6aed4',
    'application/octet-stream',
  );
  progress('Opening the model on this device…');
  const { Wllama } = await import(URL.createObjectURL(js));
  const ai = new Wllama({ default: URL.createObjectURL(wasm) });
  await ai.loadModel([model], { n_threads: 1, n_ctx: 4096, n_batch: 64 });
  return ai;
}
self.onmessage = async ({ data }) => {
  try {
    engine ??= await start();
    postMessage({ ready: true });
    if (!data.length) return;
    let text = '';
    progress('Writing on this device…');
    const stream = await engine.createChatCompletion({
      messages: data,
      max_tokens: 384,
      temperature: 0.25,
      top_p: 0.9,
      stream: true,
    });
    for await (const item of stream) {
      const chunk = item.choices[0]?.delta?.content;
      if (chunk) {
        text += chunk;
        postMessage({ chunk });
      }
    }
    if (!text.trim()) throw Error('Empty reply');
    postMessage({ text: text.trim() });
  } catch (e) {
    postMessage({
      error: engine
        ? 'Try a shorter message or start a new chat.'
        : 'Could not load offline AI. Check free storage, memory and your connection, or use Direct chat.',
    });
  }
};
