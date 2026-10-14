import pool from './db.js';
import { chat } from './llm.js';
import { readConfig } from './config.js';

async function extractMemories(userMessage, assistantReply, aiName = 'Cigale') {
  const prompt = `Given this exchange, extract any specific facts about the user worth remembering long-term: name, preferences, goals, important events, relationships, things they dislike. Do NOT extract information about other AI systems or AI companions mentioned in the conversation. Return ONLY a JSON array of strings, one fact per item. If nothing notable, return [].

User: ${userMessage}
${aiName}: ${assistantReply}

Return only valid JSON. No explanation.`;

  try {
    const config = readConfig();
    const raw = await chat([{ role: 'user', content: prompt }], config.model, config.temperature);
    const parsed = JSON.parse(raw.trim());
    if (Array.isArray(parsed)) return parsed.filter(s => typeof s === 'string' && s.length > 0);
  } catch (e) {}
  return [];
}

async function saveMemories(facts, ai = 'valravn') {
  for (const fact of facts) {
    await pool.query(
      'INSERT INTO memories (content, ai) VALUES ($1, $2)',
      [fact, ai]
    );
  }
}

async function loadMemories(ai = 'valravn') {
  const result = await pool.query(
    'SELECT id, content, created_at, last_referenced, reference_count FROM memories WHERE ai = $1 ORDER BY reference_count DESC, created_at DESC',
    [ai]
  );
  return result.rows;
}

async function touchMemories(ids) {
  if (ids.length === 0) return;
  await pool.query(
    `UPDATE memories SET last_referenced = NOW(), reference_count = reference_count + 1 WHERE id = ANY($1)`,
    [ids]
  );
}

async function deleteMemory(id) {
  await pool.query('DELETE FROM memories WHERE id = $1', [id]);
}

async function addMemory(content, ai = 'valravn') {
  await pool.query('INSERT INTO memories (content, ai) VALUES ($1, $2)', [content, ai]);
}

async function decayMemories(afterDays, minReferences) {
  await pool.query(
    `DELETE FROM memories
     WHERE reference_count < $1
     AND (
       (last_referenced IS NOT NULL AND last_referenced < NOW() - ($2 || ' days')::INTERVAL)
       OR
       (last_referenced IS NULL AND created_at < NOW() - ($2 || ' days')::INTERVAL)
     )`,
    [minReferences, afterDays]
  );
}

export { extractMemories, saveMemories, loadMemories, touchMemories, deleteMemory, addMemory, decayMemories };
