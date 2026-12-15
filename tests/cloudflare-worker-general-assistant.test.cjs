const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

const workerUrl = pathToFileURL(path.join(__dirname, '..', 'cloudflare-worker.mjs')).href;

async function invokeWorker({ message, context = {}, geminiAnswer = 'Hello.' }) {
  const { default: worker } = await import(workerUrl);
  const originalFetch = global.fetch;
  let upstreamRequest = null;
  global.fetch = async (url, options) => {
    upstreamRequest = { url: String(url), options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: geminiAnswer }] } }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const request = new Request('https://assistant.example/api/voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'capacitor://localhost' },
      body: JSON.stringify({ message, context })
    });
    const response = await worker.fetch(request, {
      GEMINI_API_KEY: 'test-key',
      GEMINI_MODEL: 'gemini-test'
    });
    return { response, payload: await response.json(), upstreamRequest };
  } finally {
    global.fetch = originalFetch;
  }
}

test('general assistant forwards non-farm questions without converting them to rabbit topics', async () => {
  const result = await invokeWorker({
    message: 'أنت مساعد ذكي عام. سؤال المستخدم: اشرح لي الثقوب السوداء ببساطة.',
    context: { consultationMode: 'general', currentDate: '2026-12-15' },
    geminiAnswer: 'الثقب الأسود منطقة جاذبيتها شديدة جداً.'
  });
  assert.equal(result.response.status, 200);
  assert.match(result.payload.answer, /الثقب الأسود/);
  const prompt = result.upstreamRequest.body.systemInstruction.parts[0].text;
  assert.match(prompt, /أي موضوع عام/);
  assert.match(prompt, /لا تحصر الحوار بالمزرعة/);
  assert.match(prompt, /اللغة واللهجة اللتين يطلبهما المستخدم/);
  assert.match(result.upstreamRequest.body.contents[0].parts[0].text, /الثقوب السوداء/);
});

test('general assistant preserves requested language and dialect instructions for text and speech', async () => {
  const result = await invokeWorker({
    message: 'Please answer in Egyptian Arabic dialect. سؤال المستخدم: What is photosynthesis?',
    context: { consultationMode: 'general', recentConversation: [{ role: 'user', text: 'Use Egyptian Arabic.' }] }
  });
  const prompt = result.upstreamRequest.body.systemInstruction.parts[0].text;
  assert.match(prompt, /باللغة واللهجة اللتين يطلبهما المستخدم صراحةً/);
  assert.match(prompt, /لا تفرض العربية أو الفصحى أو لهجة افتراضية/);
  assert.match(prompt, /طابق اللغة واللهجة المطلوبتين في النص والصوت معاً/);
  const userPayload = result.upstreamRequest.body.contents[0].parts[0].text;
  assert.match(userPayload, /recentConversation/);
  assert.match(userPayload, /Use Egyptian Arabic/);
});

test('veterinary mode adds safe rabbit guidance but explicitly keeps general topics available', async () => {
  const result = await invokeWorker({
    message: 'سؤال المستخدم: اشرح لي نظرية النسبية.',
    context: { consultationMode: 'veterinary' }
  });
  const prompt = result.upstreamRequest.body.systemInstruction.parts[0].text;
  assert.match(prompt, /هذا الوضع لا يقيّد الحوار بالطب البيطري/);
  assert.match(prompt, /أجب عن أي موضوع يسأل عنه المستخدم بشكل طبيعي/);
  assert.match(prompt, /لا تصف أدوية أو جرعات/);
  assert.match(result.upstreamRequest.body.contents[0].parts[0].text, /نظرية النسبية/);
});

test('worker rejects malformed and empty requests before contacting Gemini', async () => {
  const { default: worker } = await import(workerUrl);
  const originalFetch = global.fetch;
  let called = false;
  global.fetch = async () => { called = true; throw new Error('should not call Gemini'); };
  try {
    const empty = await worker.fetch(new Request('https://assistant.example/api/voice', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: '  ' })
    }), { GEMINI_API_KEY: 'test-key' });
    assert.equal(empty.status, 400);
    assert.equal(called, false);
  } finally {
    global.fetch = originalFetch;
  }
});
