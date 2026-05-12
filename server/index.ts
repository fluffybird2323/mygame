import express from 'express';
import { getBase, upsertBase } from './db.js';

const app = express();
app.use(express.json({ limit: '2mb' }));

// GET /api/base/:playerId — load base state
app.get('/api/base/:playerId', (req, res) => {
  const { playerId } = req.params;
  const row = getBase.get(playerId);
  if (!row) {
    return res.status(404).json({ error: 'not_found' });
  }
  try {
    res.json({ state: JSON.parse(row.state), updatedAt: row.updated_at });
  } catch {
    res.status(500).json({ error: 'corrupt_state' });
  }
});

// PUT /api/base/:playerId — save base state
app.put('/api/base/:playerId', (req, res) => {
  const { playerId } = req.params;
  const { state } = req.body;
  if (!state || typeof state !== 'object') {
    return res.status(400).json({ error: 'missing_state' });
  }
  upsertBase.run(playerId, JSON.stringify(state));
  res.json({ ok: true });
});

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3001;
app.listen(PORT, () => {
  console.log(`[server] API listening on :${PORT}`);
});
