import { trustCurrentModel } from '../server/ollama-integrity.js';

const model = process.argv[2];
if (!model) {
  console.error('Usage: node tools/trust-ollama-model.js <model-name>');
  process.exit(1);
}

const baseline = await trustCurrentModel(model);
console.log(`Trusted ${model} at ${baseline.trustedAt}`);
