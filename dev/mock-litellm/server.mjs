// Mock einer LiteLLM-Admin-API für lokale Entwicklung und Demos.
// Implementiert nur die Endpunkte, die das Dashboard verwendet – mit den
// Antwortformaten von LiteLLM (v1.7x – v1.11x). Zustand liegt im Speicher.
//
// Start: node dev/mock-litellm/server.mjs   (Port 4000, Key: sk-mock-master-key)

import http from 'node:http';

const PORT = Number(process.env.MOCK_PORT ?? 4000);
const MASTER_KEY = process.env.MOCK_MASTER_KEY ?? 'sk-mock-master-key';

// ---------------------------------------------------------------- Stammdaten
const models = [
  { model_name: 'gpt-4o', provider: 'openai', model: 'openai/gpt-4o', in: 2.5e-6, out: 10e-6, cacheRead: 1.25e-6, maxIn: 128000, maxOut: 16384, caps: ['vision', 'function_calling', 'prompt_caching', 'response_schema'] },
  { model_name: 'gpt-4o-mini', provider: 'openai', model: 'openai/gpt-4o-mini', in: 0.15e-6, out: 0.6e-6, cacheRead: 0.075e-6, maxIn: 128000, maxOut: 16384, caps: ['vision', 'function_calling', 'prompt_caching'] },
  { model_name: 'claude-sonnet', provider: 'anthropic', model: 'anthropic/claude-sonnet-4-5', in: 3e-6, out: 15e-6, cacheRead: 0.3e-6, cacheWrite: 3.75e-6, maxIn: 200000, maxOut: 64000, caps: ['vision', 'function_calling', 'prompt_caching', 'reasoning', 'pdf_input', 'computer_use'] },
  { model_name: 'claude-haiku', provider: 'anthropic', model: 'anthropic/claude-haiku-4-5', in: 1e-6, out: 5e-6, cacheRead: 0.1e-6, cacheWrite: 1.25e-6, maxIn: 200000, maxOut: 64000, caps: ['vision', 'function_calling', 'prompt_caching'] },
  { model_name: 'mistral-large', provider: 'mistral', model: 'mistral/mistral-large-latest', in: 2e-6, out: 6e-6, maxIn: 128000, maxOut: 8192, caps: ['function_calling'] },
  { model_name: 'text-embedding-3-small', provider: 'openai', model: 'openai/text-embedding-3-small', in: 0.02e-6, out: 0, maxIn: 8191, mode: 'embedding', caps: [] },
  { model_name: 'llama-3-70b-local', provider: 'ollama', model: 'ollama/llama3:70b', in: 0, out: 0, maxIn: 8192, maxOut: 4096, caps: [], custom: true },
];

const teams = [
  { team_id: 'team-marketing', team_alias: 'Marketing', max_budget: 500, budget_duration: '30d', spend: 0, models: ['gpt-4o', 'gpt-4o-mini', 'claude-haiku'], metadata: { guardrails: ['pii-masking'] }, model_max_budget: { 'gpt-4o': { budget_limit: 200, time_period: '30d' } } },
  { team_id: 'team-engineering', team_alias: 'Engineering', max_budget: 2000, budget_duration: '30d', spend: 0, models: [], metadata: { guardrails: ['prompt-injection'] }, model_max_budget: {} },
  { team_id: 'team-support', team_alias: 'Kundensupport', max_budget: 300, budget_duration: '30d', spend: 0, models: ['gpt-4o-mini', 'claude-haiku'], metadata: { guardrails: ['pii-masking', 'toxicity-filter'] }, model_max_budget: {} },
  { team_id: 'team-research', team_alias: 'Research', max_budget: null, budget_duration: null, spend: 0, models: [], metadata: {}, model_max_budget: {} },
];

const users = [
  { user_id: 'u-anna', user_email: 'anna@example.com', user_role: 'internal_user', max_budget: 150, budget_duration: '30d', teams: ['team-marketing'] },
  { user_id: 'u-ben', user_email: 'ben@example.com', user_role: 'internal_user', max_budget: 400, budget_duration: '30d', teams: ['team-engineering'] },
  { user_id: 'u-clara', user_email: 'clara@example.com', user_role: 'internal_user', max_budget: null, budget_duration: null, teams: ['team-engineering', 'team-research'] },
  { user_id: 'u-david', user_email: 'david@example.com', user_role: 'internal_user_viewer', max_budget: 50, budget_duration: '7d', teams: ['team-support'] },
  { user_id: 'u-admin', user_email: 'admin@example.com', user_role: 'proxy_admin', max_budget: null, budget_duration: null, teams: [] },
].map((u) => ({ ...u, spend: 0, models: [], model_max_budget: {}, key_count: 0 }));

const keys = [
  { token: 'a1f3c9e0b7d24e5fa1f3c9e0b7d24e5f', key_alias: 'marketing-website-bot', team_id: 'team-marketing', user_id: 'u-anna', max_budget: 100, metadata: {} },
  { token: 'b2e4d0f1c8e35f6ab2e4d0f1c8e35f6a', key_alias: 'eng-copilot', team_id: 'team-engineering', user_id: 'u-ben', max_budget: 800, metadata: { guardrails: ['prompt-injection', 'secret-detection'] } },
  { token: 'c3f5e1a2d9f46a7bc3f5e1a2d9f46a7b', key_alias: 'eng-ci-pipeline', team_id: 'team-engineering', user_id: 'u-clara', max_budget: null, metadata: {} },
  { token: 'd4a6f2b3eaa57b8cd4a6f2b3eaa57b8c', key_alias: 'support-assistant', team_id: 'team-support', user_id: 'u-david', max_budget: 250, metadata: {} },
  { token: 'e5b7a3c4fbb68c9de5b7a3c4fbb68c9d', key_alias: 'research-notebook', team_id: 'team-research', user_id: 'u-clara', max_budget: null, metadata: {} },
  { token: 'f6c8b4d5acc79daef6c8b4d5acc79dae', key_alias: null, team_id: null, user_id: 'u-admin', max_budget: 20, metadata: {} },
].map((k) => ({ ...k, key_name: `sk-...${k.token.slice(-4)}`, spend: 0, budget_duration: k.max_budget ? '30d' : null, models: [], model_max_budget: {}, blocked: false, created_at: '2026-09-01T10:00:00Z' }));

const guardrails = [
  { guardrail_id: 'gr-1', guardrail_name: 'pii-masking', litellm_params: { guardrail: 'presidio', mode: 'pre_call', default_on: false }, guardrail_info: { description: 'Maskiert personenbezogene Daten (Namen, E-Mails, IBAN) vor dem Modellaufruf.' }, guardrail_definition_location: 'db' },
  { guardrail_id: 'gr-2', guardrail_name: 'prompt-injection', litellm_params: { guardrail: 'lakera_v2', mode: 'pre_call', default_on: false }, guardrail_info: { description: 'Erkennt Prompt-Injection- und Jailbreak-Versuche.' }, guardrail_definition_location: 'config' },
  { guardrail_id: 'gr-3', guardrail_name: 'toxicity-filter', litellm_params: { guardrail: 'aporia', mode: ['pre_call', 'post_call'], default_on: false }, guardrail_info: { description: 'Blockiert toxische oder beleidigende Inhalte in Ein- und Ausgabe.' }, guardrail_definition_location: 'db' },
  { guardrail_id: 'gr-4', guardrail_name: 'secret-detection', litellm_params: { guardrail: 'hide-secrets', mode: 'pre_call', default_on: false }, guardrail_info: { description: 'Entfernt API-Keys und Passwörter aus Prompts.' }, guardrail_definition_location: 'config' },
  { guardrail_id: 'gr-5', guardrail_name: 'content-moderation', litellm_params: { guardrail: 'openai_moderation', mode: 'during_call', default_on: true }, guardrail_info: {}, guardrail_definition_location: 'config' },
];

// ---------------------------------------------------------- Nutzungsdaten
// Deterministischer Pseudo-Zufall, damit die Zahlen stabil bleiben.
function rng(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

const modelWeights = { 'gpt-4o': 1.0, 'gpt-4o-mini': 2.6, 'claude-sonnet': 0.9, 'claude-haiku': 1.4, 'mistral-large': 0.35, 'text-embedding-3-small': 1.8, 'llama-3-70b-local': 0.5 };
const keyTeam = Object.fromEntries(keys.map((k) => [k.token, k]));

/** Erzeugt Zeilen im Stil von LiteLLM_DailyUserSpend: (date, user, key, model) */
function dailyRows(date) {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  const r = rng(day * 7919);
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const weekendFactor = weekday === 0 || weekday === 6 ? 0.35 : 1;
  const trend = 1 + ((day % 365) / 365) * 0.6;
  const rows = [];
  for (const key of keys) {
    for (const m of models) {
      if (r() < 0.45) continue;
      const requests = Math.round((30 + r() * 360) * modelWeights[m.model_name] * weekendFactor * trend);
      if (!requests) continue;
      const prompt = Math.round(requests * (300 + r() * 1800));
      const completion = m.mode === 'embedding' ? 0 : Math.round(requests * (80 + r() * 600));
      const cacheRead = m.cacheRead ? Math.round(prompt * r() * 0.3) : 0;
      const failed = r() < 0.15 ? Math.ceil(requests * r() * 0.08) : 0;
      const spend = prompt * m.in + completion * m.out;
      rows.push({
        date, user_id: key.user_id, api_key: key.token, model: m.model, model_group: m.model_name, provider: m.provider,
        spend, prompt_tokens: prompt, completion_tokens: completion, cache_read_input_tokens: cacheRead,
        cache_creation_input_tokens: m.cacheWrite ? Math.round(cacheRead * 0.2) : 0,
        api_requests: requests, successful_requests: requests - failed, failed_requests: failed,
        total_response_time_ms: requests * Math.round(400 + r() * 2600), timed_requests: requests,
        endpoint: m.mode === 'embedding' ? '/v1/embeddings' : '/v1/chat/completions',
      });
    }
  }
  return rows;
}

const emptyMetrics = () => ({ spend: 0, prompt_tokens: 0, completion_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, total_tokens: 0, successful_requests: 0, failed_requests: 0, api_requests: 0, total_response_time_ms: 0, timed_requests: 0 });
function add(m, row) {
  for (const k of ['spend', 'prompt_tokens', 'completion_tokens', 'cache_read_input_tokens', 'cache_creation_input_tokens', 'successful_requests', 'failed_requests', 'api_requests', 'total_response_time_ms', 'timed_requests']) m[k] += row[k];
  m.total_tokens += row.prompt_tokens + row.completion_tokens;
}
function bucket(obj, id, row, metadata = {}) {
  obj[id] ??= { metrics: emptyMetrics(), metadata };
  add(obj[id].metrics, row);
}

function datesBetween(start, end) {
  const out = [];
  const d = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  const today = new Date().toISOString().slice(0, 10);
  while (d <= last) {
    const s = d.toISOString().slice(0, 10);
    if (s <= today) out.push(s);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

function dailyActivity(query, groupByTeam) {
  const { start_date, end_date, model } = query;
  const page = Number(query.page ?? 1);
  const pageSize = Number(query.page_size ?? 50);
  const dates = datesBetween(start_date, end_date);
  // Paginierung über Tage, um das Mergen im Backend zu testen.
  const totalPages = Math.max(1, Math.ceil(dates.length / Math.min(pageSize, 10)));
  const pageDates = dates.slice((page - 1) * Math.min(pageSize, 10), page * Math.min(pageSize, 10));
  const results = pageDates.map((date) => {
    const metrics = emptyMetrics();
    const breakdown = { models: {}, model_groups: {}, providers: {}, api_keys: {}, endpoints: {}, mcp_servers: {}, entities: {} };
    for (const row of dailyRows(date)) {
      if (model && row.model_group !== model && row.model !== model) continue;
      add(metrics, row);
      const key = keyTeam[row.api_key];
      bucket(breakdown.models, row.model, row);
      bucket(breakdown.model_groups, row.model_group, row);
      bucket(breakdown.providers, row.provider, row);
      bucket(breakdown.endpoints, row.endpoint, row);
      bucket(breakdown.api_keys, row.api_key, row, { key_alias: key.key_alias, team_id: key.team_id });
      if (groupByTeam) {
        if (key.team_id) bucket(breakdown.entities, key.team_id, row, { team_alias: teams.find((t) => t.team_id === key.team_id)?.team_alias });
      } else {
        const u = users.find((x) => x.user_id === row.user_id);
        bucket(breakdown.entities, row.user_id, row, { user_email: u?.user_email });
      }
    }
    return { date, metrics, breakdown };
  });
  return { results, metadata: { page, total_pages: totalPages, has_more: page < totalPages } };
}

// Aktuelle Ausgaben (laufende Budget-Periode) aus den letzten 30 Tagen ableiten.
(function computeSpend() {
  const end = new Date().toISOString().slice(0, 10);
  const start = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
  for (const date of datesBetween(start, end)) {
    for (const row of dailyRows(date)) {
      const key = keyTeam[row.api_key];
      key.spend += row.spend;
      const team = teams.find((t) => t.team_id === key.team_id);
      if (team) team.spend += row.spend;
      const user = users.find((u) => u.user_id === row.user_id);
      if (user) user.spend += row.spend;
    }
  }
  for (const u of users) u.key_count = keys.filter((k) => k.user_id === u.user_id).length;
})();

// ------------------------------------------------------------------ Server
function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function applyUpdate(target, body) {
  for (const field of ['max_budget', 'budget_duration', 'model_max_budget']) {
    if (field in body) target[field] = body[field];
  }
  if ('guardrails' in body) {
    target.metadata = { ...(target.metadata ?? {}), guardrails: body.guardrails };
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const q = Object.fromEntries(url.searchParams);
  const p = url.pathname;

  if (p.startsWith('/health')) return send(res, 200, 'I\'m alive!');
  if (req.headers.authorization !== `Bearer ${MASTER_KEY}`) {
    return send(res, 401, { error: { message: 'Authentication Error, Invalid proxy server token passed.', type: 'auth_error' } });
  }

  if (req.method === 'GET') {
    switch (p) {
      case '/user/daily/activity':
        if (!q.start_date || !q.end_date) return send(res, 400, { detail: { error: 'Please provide start_date and end_date' } });
        return send(res, 200, dailyActivity(q, false));
      case '/team/daily/activity':
        return send(res, 200, dailyActivity(q, true));
      case '/team/list':
        return send(res, 200, teams);
      case '/user/list': {
        const page = Number(q.page ?? 1), size = Number(q.page_size ?? 25);
        return send(res, 200, { users: users.slice((page - 1) * size, page * size), total: users.length, page, page_size: size, total_pages: Math.ceil(users.length / size) });
      }
      case '/key/list': {
        const page = Number(q.page ?? 1), size = Number(q.size ?? 10);
        const list = keys.slice((page - 1) * size, page * size);
        return send(res, 200, { keys: q.return_full_object === 'true' ? list : list.map((k) => k.token), total_count: keys.length, current_page: page, total_pages: Math.ceil(keys.length / size) });
      }
      case '/v2/guardrails/list':
      case '/guardrails/list':
        return send(res, 200, { guardrails });
      case '/model/info':
        return send(res, 200, {
          data: models.map((m, i) => ({
            model_name: m.model_name,
            litellm_params: { model: m.model, api_key: 'os.environ/SECRET_SHOULD_NOT_LEAK', ...(m.custom ? { input_cost_per_token: 0, output_cost_per_token: 0, api_base: 'http://ollama:11434' } : {}) },
            model_info: {
              id: `model-${i + 1}`, db_model: i % 2 === 0, litellm_provider: m.provider, mode: m.mode ?? 'chat',
              input_cost_per_token: m.in, output_cost_per_token: m.out, cache_read_input_token_cost: m.cacheRead ?? null,
              cache_creation_input_token_cost: m.cacheWrite ?? null, max_input_tokens: m.maxIn, max_output_tokens: m.maxOut ?? null,
              ...Object.fromEntries(m.caps.map((c) => [`supports_${c}`, true])),
            },
          })),
        });
    }
  }

  if (req.method === 'POST') {
    const body = await readBody(req);
    switch (p) {
      case '/team/update': {
        const t = teams.find((x) => x.team_id === body.team_id);
        if (!t) return send(res, 404, { detail: { error: `Team not found, passed team_id=${body.team_id}` } });
        applyUpdate(t, body);
        return send(res, 200, { team_id: t.team_id, data: t });
      }
      case '/user/update': {
        const u = users.find((x) => x.user_id === body.user_id);
        if (!u) return send(res, 404, { detail: { error: 'User not found' } });
        applyUpdate(u, body);
        return send(res, 200, u);
      }
      case '/key/update': {
        const k = keys.find((x) => x.token === body.key);
        if (!k) return send(res, 404, { detail: { error: 'Key not found' } });
        applyUpdate(k, body);
        return send(res, 200, k);
      }
    }
  }

  send(res, 404, { detail: 'Not Found' });
});

server.listen(PORT, () => {
  console.log(`🧪 Mock-LiteLLM läuft auf http://localhost:${PORT} (Key: ${MASTER_KEY})`);
});
