const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('cloudflare-worker.mjs', 'utf8');
const deployment = fs.readFileSync('.github/workflows/deploy-ai-worker.yml', 'utf8');
const context = { module: { exports: {} }, fetch: async () => new Response('{}'), console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
vm.createContext(context);
vm.runInContext(source.replace('export default', 'module.exports ='), context);
const worker = context.module.exports;

test('Gemini worker has an explicit Wrangler script name and entrypoint', () => {
  assert.match(deployment, /wrangler secret put GEMINI_API_KEY --name mazraati-gemini-ai/);
  assert.match(deployment, /wrangler deploy cloudflare-worker\.mjs --name mazraati-gemini-ai/);
  assert.match(deployment, /CLOUDFLARE_API_TOKEN/);
  assert.match(deployment, /CLOUDFLARE_ACCOUNT_ID/);
  assert.match(deployment, /GEMINI_API_KEY/);
  assert.match(deployment, /wrangler whoami/);
});

test('Gemini upstream calls have a bounded 18-second timeout and one retry', () => {
  assert.match(source, /AbortSignal\.timeout\(18000\)/);
  assert.match(source, /for \(let attempt = 0; attempt < 2; attempt\+\+\)/);
});

test('health endpoint answers without requiring an API key', async () => {
  const response = await worker.fetch(new Request('https://worker.example/health'), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, service: 'mazraati-gemini-ai' });
});

test('voice endpoint rejects missing API key and invalid request bodies safely', async () => {
  const missingKey = await worker.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'مرحبا' })
  }), {});
  assert.equal(missingKey.status, 503);

  const invalid = await worker.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{'
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(invalid.status, 400);
});

test('veterinary conversation mode also answers general topics without restricting the user to rabbits', async () => {
  let upstreamBody = null;
  const mockFetch = async (_url, options) => {
    upstreamBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'أكيد، خلّينا نحكي بالموضوع.' }] }, finishReason: 'STOP' }] }), { status: 200 });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'كيف أتعلم اللغة الإنجليزية؟', context: { consultationMode: 'veterinary' } })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 200);
  const prompt = upstreamBody.systemInstruction.parts[0].text;
  assert.match(prompt, /تجيب عن أي موضوع عام/);
  assert.match(prompt, /هذا الوضع لا يقيّد الحوار بالطب البيطري/);
  assert.match(prompt, /لا تصف دواءً أو جرعة/);
  assert.match(upstreamBody.contents[0].parts[0].text, /كيف أتعلم اللغة الإنجليزية/);
});

test('voice endpoint retries one temporary Gemini failure then reports its status', async () => {
  let attempts = 0;
  const mockFetch = async () => { attempts++; return new Response(JSON.stringify({ error: { status: 'UNAVAILABLE' } }), { status: 503 }); };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'قل مرحباً' })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 502);
  assert.equal(attempts, 2);
  assert.deepEqual(await response.json(), {
    error: 'Gemini provider request failed', provider_status: 503, provider_code: 'UNAVAILABLE'
  });
});

test('voice endpoint returns a safe timeout type when upstream fetch fails', async () => {
  const mockFetch = async () => { const error = new Error('timeout'); error.name = 'TimeoutError'; throw error; };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'مرحبا' })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: 'Gemini connection failed', provider_code: 'TimeoutError' });
});

test('voice endpoint sends the prompt to Gemini GenerateContent and returns only its text answer', async () => {
  let upstreamUrl = '';
  let upstreamBody = null;
  const mockFetch = async (url, options) => {
    upstreamUrl = url;
    upstreamBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ candidates: [
      { content: { parts: [{ text: 'عدد الإناث ثلاث.' }] }, finishReason: 'STOP' }
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'capacitor://localhost' },
    body: JSON.stringify({ message: 'الأنثى رقم خمسة كم خلف لديها وهل هي حامل؟', context: { totals: { female: 3 }, selectedRabbit: { id: 'F005', offspring: { born: 6, currentlyActive: 2 }, matings: [{ date: '2026-12-01', due: '2026-12-31', outcome: 'بانتظار الفحص' }] } } })
  }), { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-3.5-flash-lite' });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'capacitor://localhost');
  assert.deepEqual(await response.json(), { answer: 'عدد الإناث ثلاث.' });
  assert.equal(upstreamUrl, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
  assert.match(upstreamBody.contents[0].parts[0].text, /الأنثى رقم خمسة كم خلف لديها وهل هي حامل/);
  assert.match(upstreamBody.contents[0].parts[0].text, /\"id\":\"F005\"/);
  assert.match(upstreamBody.contents[0].parts[0].text, /\"born\":6/);
  assert.match(upstreamBody.contents[0].parts[0].text, /"female":3/);
  assert.equal(upstreamBody.generationConfig.maxOutputTokens, 240);
  assert.equal(upstreamBody.generationConfig.temperature, 0.35);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /لا تصف نفسك بطبيب أو مستشار/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /العربية الفصحى المعاصرة السليمة والواضحة/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /تجنّب اللهجة المصطنعة أو المكسّرة أو خلط اللهجات/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /السؤال حتى لو صيغ بصورة غير مباشرة/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /من كلمتين إلى خمس كلمات/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /لا تصف دواءً أو جرعة/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /توقف الأرنب عن الأكل/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /أنت مساعد داخل تطبيق إدارة المزرعة ولست للاستشارة فقط/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /لا تدّع أن تعديلاً أو حفظاً أو بيعاً أو شراءً تم/);
  assert.doesNotMatch(upstreamBody.systemInstruction.parts[0].text, /لا تدّع أن الحفظ تم قبل تأكيده/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /selectedRabbit/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /الحمل غير مؤكد/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /في الحسابات المالية لا تخمّن/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /مجموع المبيعات ناقص مجموع المصاريف/);
});

test('voice endpoint retries a transient Gemini failure and succeeds when the next response is healthy', async () => {
  let attempts = 0;
  const mockFetch = async () => {
    attempts++;
    if (attempts === 1) return new Response(JSON.stringify({ error: { status: 'UNAVAILABLE' } }), { status: 503 });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'هسّا وصل الجواب.' }] } }] }), { status: 200 });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'سؤال تجريبي' })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 200);
  assert.equal(attempts, 2);
  assert.deepEqual(await response.json(), { answer: 'هسّا وصل الجواب.' });
});

test('voice endpoint rejects oversized payloads and disallowed methods', async () => {
  const tooLarge = await worker.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', body: 'x'.repeat(18001)
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(tooLarge.status, 413);
  const method = await worker.fetch(new Request('https://worker.example/api/voice', { method: 'GET' }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(method.status, 405);
});


test('Gemini receives farm data and action function declarations in AUTO mode', async () => {
  let firstBody = null;
  const mockFetch = async (_url, options) => {
    firstBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'أهلاً.' }] }, finishReason: 'STOP' }] }), { status: 200 });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'مرحباً', context: { totals: { active: 4 } } })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 200);
  assert.equal(firstBody.toolConfig.functionCallingConfig.mode, 'AUTO');
  const names = firstBody.tools.flatMap(tool => tool.functionDeclarations.map(fn => fn.name));
  assert.deepEqual(names, ['get_farm_data', 'propose_farm_action']);
  assert.deepEqual(await response.json(), { answer: 'أهلاً.' });
});

test('get_farm_data executes read-only context lookup and returns the result to Gemini', async () => {
  const requests = [];
  const mockFetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    requests.push(body);
    if (requests.length === 1) return new Response(JSON.stringify({ candidates: [{
      content: { role: 'model', parts: [{ functionCall: { name: 'get_farm_data', args: { query: 'overview' } } }] }
    }] }), { status: 200 });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'لديك أربعة أرانب.' }] } }] }), { status: 200 });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'كم عدد الأرانب؟', context: { totals: { active: 4 }, serial: { lastUsed: 8 } } })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 200);
  assert.equal(requests.length, 2);
  const responsePart = requests[1].contents[2].parts[0].functionResponse;
  assert.deepEqual(responsePart.response, { totals: { active: 4 }, serial: { lastUsed: 8 }, currentDate: null });
  assert.deepEqual(await response.json(), { answer: 'لديك أربعة أرانب.', toolUsed: 'get_farm_data' });
});

test('propose_farm_action returns a validated proposal without saving or executing it', async () => {
  let calls = 0;
  const mockFetch = async (_url, options) => {
    calls++;
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{
      functionCall: { name: 'propose_farm_action', args: { action: 'add_expense', details: { item: 'علف', amount: 25 } } }
    }] } }] }), { status: 200 });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'سجل مصروف علف 25 شيكل', context: {} })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 200);
  assert.equal(calls, 1);
  assert.deepEqual(await response.json(), { actionProposal: { action: 'add_expense', details: { item: 'علف', amount: 25 } } });
});

test('propose_farm_action rejects an expense with an invalid amount', async () => {
  const mockFetch = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{
    functionCall: { name: 'propose_farm_action', args: { action: 'add_expense', details: { item: 'علف', amount: -1 } } }
  }] } }] }), { status: 200 });
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'سجل مصروف', context: {} })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 422);
  assert.equal((await response.json()).error, 'Invalid farm action proposal');
});


test('Gemini monthly finance tool accepts a real YYYY-MM month key', async () => {
  const mockFetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    if (!body.contents[1]?.parts?.[0]?.functionCall) return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'تم التحقق.' }] } }] }), { status: 200 });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'المصاريف 12.' }] } }] }), { status: 200 });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  let requestCount = 0;
  isolated.fetch = async (_url, options) => {
    requestCount++;
    const body = JSON.parse(options.body);
    if (requestCount === 1) return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'get_farm_data', args: { query: 'monthly_finance', month: '2026-12' } } }] } }] }), { status: 200 });
    assert.deepEqual(body.contents[2].parts[0].functionResponse.response, { found: true, month: '2026-12', totals: { expenses: 12 } });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'المصاريف 12.' }] } }] }), { status: 200 });
  };
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'كم المصاريف هذا الشهر؟', context: { finance: { months: { '2026-12': { expenses: 12 } } } } })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 200);
  assert.equal(requestCount, 2);
});

test('Gemini rejects malformed birth dates in proposed rabbit updates', async () => {
  const mockFetch = async () => new Response(JSON.stringify({
    candidates: [{
      content: {
        parts: [{
          functionCall: {
            name: 'propose_farm_action',
            args: { action: 'update_rabbit', details: { rabbit_id: 'F1', fields: { birth: '2026-1-4' } } }
          }
        }]
      }
    }]
  }), { status: 200 });
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'عدّل تاريخ الميلاد', context: { rabbits: [{ id: 'F1', sex: 'أنثى' }] } })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 422);
});


test('Gemini read tool can resolve the currently selected rabbit even when it is outside the first-page list', async () => {
  let calls = 0;
  const mockFetch = async (_url, options) => {
    calls++;
    const body = JSON.parse(options.body);
    if (calls === 1) return new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'get_farm_data', args: { query: 'rabbit', rabbit_id: 'F101' } } }] } }] }), { status: 200 });
    assert.deepEqual(body.contents[2].parts[0].functionResponse.response, { found: true, rabbit: { id: 'F101', sex: 'أنثى', status: 'سليم' } });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'الأنثى F101 سليمة.' }] } }] }), { status: 200 });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'كيف حالة هذه الأنثى؟', context: { rabbits: [], selectedRabbit: { id: 'F101', sex: 'أنثى', status: 'سليم' } } })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).toolUsed, 'get_farm_data');
});
