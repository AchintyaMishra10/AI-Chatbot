// Isolate inference so starting a new chat can stop a running model.
import {
  pipeline,
  env,
  TextStreamer,
} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
let generator;
self.onmessage = async ({ data }) => {
  try {
    generator ??= await pipeline('text-generation', 'onnx-community/Qwen2.5-0.5B-Instruct', {
      device: 'wasm',
      dtype: 'q8',
      progress_callback: (e) => {
        if (e.status === 'progress' && e.file.endsWith('.onnx')) {
          const mb = Math.floor(e.loaded / 1e6);
          if (mb !== self.lastMB) postMessage({ progress: 'Loading model · ' + mb + ' / 512 MB' });
          self.lastMB = mb;
        }
      },
    });
    postMessage({ progress: 'Writing on this device…' });
    const streamer = new TextStreamer(generator.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (chunk) => postMessage({ chunk }),
    });
    const result = await generator(data, { max_new_tokens: 512, do_sample: false, streamer });
    const text = result[0].generated_text.at(-1).content.trim();
    if (!text) throw Error('Empty reply');
    postMessage({ text });
  } catch (e) {
    postMessage({
      error:
        'Device AI could not load or finish. Check your connection and free memory, or select Cloud AI.',
    });
  }
};
