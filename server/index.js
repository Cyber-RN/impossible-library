import https from 'https';
import { readFileSync } from 'fs';
import express from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { join, dirname } from 'path';
import pool from './db.js';
import { createConversation, getConversations, saveMessage, getHistory, deleteMessage, renameConversation, clearConversation } from './memory.js';
import { extractMemories, saveMemories, loadMemories, touchMemories, deleteMemory, addMemory, decayMemories } from './longterm.js';
import { chat, getModels } from './llm.js';
import { chatMistral } from './mistral.js';
import { chatOpenAI } from './openai.js';
import { readConfig, writeConfig } from './config.js';
import { initDb } from './db.js';
import { saveCodexEntry, getCodexEntries, deleteCodexEntry, promoteToMemory } from './codex.js';
import { startAutonomousLoop, stopAutonomousLoop, runAutonomousCycle } from './autonomous.js';

process.on('uncaughtException', (err) => console.error('CRASH:', err));
process.on('unhandledRejection', (reason) => console.error('REJECTION:', reason));

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let tlsOptions;
try {
  tlsOptions = {
    cert: readFileSync(join(__dirname, 'certs/cert.pem')),
    key:  readFileSync(join(__dirname, 'certs/key.pem')),
  };
} catch {
  console.error('TLS certificates not found. Run from the project root:');
  console.error('  mkdir server\\certs');
  console.error('  mkcert -cert-file server/certs/cert.pem -key-file server/certs/key.pem <your-local-ip> localhost 127.0.0.1');
  process.exit(1);
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const SESSION_TOKEN = crypto.randomBytes(32).toString('hex');

function getCookie(req, name) {
  const cookies = req.headers.cookie || '';
  const match = cookies.split(';').find(c => c.trim().startsWith(name + '='));
  return match ? decodeURIComponent(match.trim().slice(name.length + 1)) : null;
}

function requireAuth(req, res, next) {
  if (req.path === '/login' || req.path === '/login.html') return next();
  if (getCookie(req, 'session') === SESSION_TOKEN) return next();
  res.redirect('/login.html');
}

const app = express();
app.use(express.json());
app.use(requireAuth);
app.use(express.static(join(__dirname, '../public')));

app.post('/login', loginLimiter, (req, res) => {
  const { password } = req.body;
  const config = readConfig();
  if (password === config.password) {
    res.setHeader('Set-Cookie', `session=${SESSION_TOKEN}; HttpOnly; Secure; Path=/; SameSite=Strict`);
    res.json({ ok: true });
  } else {
    res.status(401).json({ error: 'incorrect' });
  }
});

app.get('/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'session=; HttpOnly; Path=/; Max-Age=0');
  res.redirect('/login.html');
});

app.get('/config', (req, res) => {
  const config = readConfig();
  res.json({
    model: config.model,
    temperature: config.temperature,
    systemPrompt: config.systemPrompt,
    autonomousEnabled: config.autonomousEnabled,
    autonomousIntervalHours: config.autonomousIntervalHours,
    loreModel: config.loreModel,
    loreSystemPrompt: config.loreSystemPrompt,
    hasMistralKey: !!config.mistralApiKey,
    flintModel: config.flintModel,
    flintSystemPrompt: config.flintSystemPrompt,
    hasOpenAIKey: !!config.openaiApiKey,
  });
});

app.post('/config', (req, res) => {
  const { model, temperature, systemPrompt, password, currentPassword,
          autonomousEnabled, autonomousIntervalHours,
          loreModel, loreSystemPrompt, mistralApiKey,
          flintModel, flintSystemPrompt, openaiApiKey } = req.body;
  const config = readConfig();

  const updates = {};
  if (model !== undefined) updates.model = model;
  if (temperature !== undefined) updates.temperature = parseFloat(temperature);
  if (systemPrompt !== undefined) updates.systemPrompt = systemPrompt;
  if (autonomousEnabled !== undefined) updates.autonomousEnabled = autonomousEnabled;
  if (autonomousIntervalHours !== undefined) updates.autonomousIntervalHours = parseInt(autonomousIntervalHours);
  if (loreModel !== undefined) updates.loreModel = loreModel;
  if (loreSystemPrompt !== undefined) updates.loreSystemPrompt = loreSystemPrompt;
  if (mistralApiKey !== undefined) updates.mistralApiKey = mistralApiKey;
  if (flintModel !== undefined) updates.flintModel = flintModel;
  if (flintSystemPrompt !== undefined) updates.flintSystemPrompt = flintSystemPrompt;
  if (openaiApiKey !== undefined) updates.openaiApiKey = openaiApiKey;
  if (password && currentPassword) {
    if (currentPassword !== config.password) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    updates.password = password;
  }

  const next = writeConfig(updates);
  res.json({ ok: true });
});

app.get('/models', async (req, res) => {
  const models = await getModels();
  res.json(models);
});

app.get('/conversations', async (req, res) => {
  const ai = req.query.ai || 'valravn';
  const conversations = await getConversations(ai);
  res.json(conversations);
});

app.post('/conversations', async (req, res) => {
  const { firstMessage, ai = 'valravn' } = req.body;
  const id = await createConversation(firstMessage, ai);
  res.json({ id });
});

app.get('/conversations/:id', async (req, res) => {
  const history = await getHistory(parseInt(req.params.id));
  res.json(history);
});

app.post('/chat', async (req, res) => {
  const { message, conversationId, ai = 'valravn' } = req.body;
  const config = readConfig();

  await saveMessage(conversationId, 'user', message);

  const [history, memories] = await Promise.all([
    getHistory(conversationId),
    loadMemories(ai),
  ]);

  const memoryBlock = memories.length > 0
    ? `\n\nWhat you remember about KC:\n${memories.map(m => `- ${m.content}`).join('\n')}`
    : '';

  if (memories.length > 0) {
    await touchMemories(memories.map(m => m.id));
  }

  const now = new Date().toLocaleString('en-US', { timeZone: 'America/Chicago', dateStyle: 'full', timeStyle: 'short' });

  const systemPrompt = ai === 'lore' ? config.loreSystemPrompt
    : ai === 'flint' ? config.flintSystemPrompt
    : config.systemPrompt;

  const messages = [
    { role: 'system', content: systemPrompt + `\n\nCurrent date and time: ${now}` + memoryBlock },
    ...history,
  ];

  let raw;
  if (ai === 'lore') {
    if (!config.mistralApiKey) return res.status(400).json({ error: 'Mistral API key not configured.' });
    raw = await chatMistral(messages, config.mistralApiKey, config.loreModel, config.temperature);
  } else if (ai === 'flint') {
    if (!config.openaiApiKey) return res.status(400).json({ error: 'OpenAI API key not configured.' });
    raw = await chatOpenAI(messages, config.openaiApiKey, config.flintModel || 'gpt-4.1', config.temperature);
  } else {
    raw = await chat(messages, config.model, config.temperature);
  }

  const reply = raw
    .replace(/^\s*(valravn|lore|flint|cigale|walter)\s*:/i, '')
    .replace(/\(V\s+alravn/gi, '(Valravn')
    .replace(/V\s+alravn/gi, 'Valravn')
    .replace(/\([^)]*\)/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/_{1,2}(.*?)_{1,2}/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const assistantId = await saveMessage(conversationId, 'assistant', reply);

  const aiLabel = ai === 'lore' ? 'Walter' : ai === 'flint' ? 'Flint' : 'Cigale';
  extractMemories(message, reply, aiLabel).then(facts => saveMemories(facts, ai)).catch(() => {});

  res.json({ reply, assistantId });
});

app.delete('/messages/:id', async (req, res) => {
  await deleteMessage(parseInt(req.params.id));
  res.json({ ok: true });
});

app.get('/memories', async (req, res) => {
  const ai = req.query.ai || 'valravn';
  const memories = await loadMemories(ai);
  res.json(memories);
});

app.post('/memories', async (req, res) => {
  const { content, ai = 'valravn' } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'Content required.' });
  await addMemory(content.trim(), ai);
  res.json({ ok: true });
});

app.delete('/memories/:id', async (req, res) => {
  await deleteMemory(parseInt(req.params.id));
  res.json({ ok: true });
});

app.post('/conversations/:id/rename', async (req, res) => {
  const { title } = req.body;
  await renameConversation(parseInt(req.params.id), title);
  res.json({ ok: true });
});

app.post('/clear/:id', async (req, res) => {
  await clearConversation(parseInt(req.params.id));
  res.json({ ok: true });
});

app.get('/codex', async (req, res) => {
  const entries = await getCodexEntries();
  res.json(entries);
});

app.delete('/codex/:id', async (req, res) => {
  await deleteCodexEntry(parseInt(req.params.id));
  res.json({ ok: true });
});

app.post('/codex/:id/remember', async (req, res) => {
  await promoteToMemory(parseInt(req.params.id));
  res.json({ ok: true });
});

app.post('/autonomous/run', async (req, res) => {
  runAutonomousCycle().catch(err => console.error('Manual cycle error:', err));
  res.json({ ok: true, message: 'Cycle started.' });
});

app.post('/restart', (req, res) => {
  res.json({ ok: true });
  setTimeout(() => process.exit(0), 300);
});

function runDecay() {
  const config = readConfig();
  decayMemories(config.decayAfterDays, config.decayMinReferences)
    .then(() => console.log('Memory decay complete.'))
    .catch(err => console.error('Decay error:', err));
}

initDb().catch(err => console.error('DB migration error:', err));
runDecay();
setInterval(runDecay, 24 * 60 * 60 * 1000);
startAutonomousLoop();

const server = https.createServer(tlsOptions, app).listen(3001, () => {
  console.log('The Impossible Library is open on https://localhost:3001');
});

server.on('error', (err) => console.error('Server error:', err));
