import { createHash } from 'crypto';
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const BASELINE_PATH = join(__dirname, 'model-integrity.json');
const OLLAMA_BASE_URL = 'http://127.0.0.1:11434';

function readBaselines() {
  try {
    return JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

async function modelFingerprint(model) {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/show`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model }),
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) throw new Error(`Unable to inspect Ollama model ${model}.`);
  const data = await response.json();
  const definition = JSON.stringify({
    modelfile: data.modelfile ?? '',
    template: data.template ?? '',
    parameters: data.parameters ?? '',
    modelInfo: data.model_info ?? {},
  });

  return createHash('sha256').update(definition).digest('hex');
}

async function trustCurrentModel(model) {
  const baselines = readBaselines();
  baselines[model] = {
    fingerprint: await modelFingerprint(model),
    trustedAt: new Date().toISOString(),
  };
  writeFileSync(BASELINE_PATH, JSON.stringify(baselines, null, 2));
  return baselines[model];
}

async function verifyModelIntegrity(model) {
  const baseline = readBaselines()[model];
  if (!baseline?.fingerprint) {
    throw new Error(`No trusted integrity baseline exists for Ollama model ${model}.`);
  }

  const currentFingerprint = await modelFingerprint(model);
  if (currentFingerprint !== baseline.fingerprint) {
    throw new Error(`Ollama model integrity check failed for ${model}. Its definition or chat template changed.`);
  }
}

export { trustCurrentModel, verifyModelIntegrity };
