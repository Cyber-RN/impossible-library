import { verifyModelIntegrity } from './ollama-integrity.js';

async function chat(messages, model = 'llama3.1', temperature = 0.8) {
  await verifyModelIntegrity(model);
  const response = await fetch('http://127.0.0.1:11434/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(120000),
    body: JSON.stringify({
      model,
      messages,
      stream: false,
      options: { temperature },
    }),
  });

  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
  const data = await response.json();
  if (!data?.message?.content) throw new Error('Ollama returned an invalid response.');
  return data.message.content;
}

async function getModels() {
  const response = await fetch('http://127.0.0.1:11434/api/tags', {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Ollama returned HTTP ${response.status}`);
  const data = await response.json();
  return (data.models || []).map(m => m.name);
}

export { chat, getModels };
