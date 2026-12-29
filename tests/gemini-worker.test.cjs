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
  assert.match(prompt, /باللغة واللهجة اللتين اختارهما/);
  assert.match(prompt, /لا تصف أدوية أو جرعات/);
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
  assert.equal(upstreamBody.generationConfig.maxOutputTokens, 640);
  assert.equal(upstreamBody.generationConfig.temperature, 0.35);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /لا تصف نفسك بطبيب أو مستشار/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /مساعد صوتي متعدد اللغات واللهجات/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /إذا كانت رسالته بالعربية فالأصل هو العربية الفصحى المعاصرة السليمة/);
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

test('Gemini supports broad knowledge, correct Arabic, rabbit weight history, and live weather', async () => {
  let upstreamBody = null;
  const calls = [];
  const mockFetch = async (url, options) => {
    calls.push(String(url));
    if (String(url).startsWith('https://geocoding-api.open-meteo.com/')) {
      return new Response(JSON.stringify({ results: [{ name: 'غزة', country: 'Palestine', latitude: 31.5, longitude: 34.45 }] }), { status: 200 });
    }
    if (String(url).startsWith('https://api.open-meteo.com/')) {
      return new Response(JSON.stringify({
        timezone: 'Asia/Gaza',
        current: { temperature_2m: 22, apparent_temperature: 23, relative_humidity_2m: 65, wind_speed_10m: 12, precipitation: 0, weather_code: 1 },
        daily: { time: ['2026-12-19'], temperature_2m_max: [25], temperature_2m_min: [17], precipitation_probability_max: [10] }
      }), { status: 200 });
    }
    upstreamBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'الطقس في غزة معتدل.' }] } }] }), { status: 200 });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'ما حالة الطقس اليوم في غزة؟', context: { userQuestion: 'ما حالة الطقس اليوم في غزة؟', weightFocus: { id: 'F1', weights: [{ value: 3950, date: '2026-11-27' }, { value: 4200, date: '2026-12-06' }, { value: 4350, date: '2026-12-11' }] } } })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 3);
  assert.match(upstreamBody.contents[0].parts[0].text, /Open-Meteo/);
  assert.match(upstreamBody.contents[0].parts[0].text, /temperature_2m/);
  const prompt = upstreamBody.systemInstruction.parts[0].text;
  assert.match(prompt, /المعرفة العامة/);
  assert.match(prompt, /العربية/);
  assert.match(prompt, /weightFocus/);
  assert.match(prompt, /الطقس/);
  assert.match(prompt, /لا تستخدم معرفة النموذج العامة لتخمين طقس اليوم/);
});

test('weather questions without a city use Gaza as a transparent default and fetch live data', async () => {
  let upstreamBody = null;
  const calls = [];
  const mockFetch = async (url, options = {}) => {
    const value = String(url);
    calls.push(value);
    if (value.startsWith('https://geocoding-api.open-meteo.com/')) {
      assert.match(value, /name=%D8%BA%D8%B2%D8%A9/);
      return new Response(JSON.stringify({ results: [{ name: 'غزة', country: 'Palestine', latitude: 31.5, longitude: 34.45 }] }), { status: 200 });
    }
    if (value.startsWith('https://api.open-meteo.com/')) {
      return new Response(JSON.stringify({
        timezone: 'Asia/Gaza',
        current: { time: '2026-12-30T01:00', temperature_2m: 22, apparent_temperature: 23, relative_humidity_2m: 65, wind_speed_10m: 12, precipitation: 0, weather_code: 1 },
        daily: { time: ['2026-12-30'], weather_code: [1], temperature_2m_max: [25], temperature_2m_min: [17], precipitation_probability_max: [10] }
      }), { status: 200 });
    }
    upstreamBody = JSON.parse(options.body);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'الطقس في غزة معتدل.' }] } }] }), { status: 200 });
  };
  const isolated = { module: { exports: {} }, fetch: mockFetch, console, URL, Response, TextEncoder, AbortSignal, setTimeout, clearTimeout };
  vm.createContext(isolated);
  vm.runInContext(source.replace('export default', 'module.exports ='), isolated);
  const response = await isolated.module.exports.fetch(new Request('https://worker.example/api/voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'كيف الطقس اليوم؟', context: { userQuestion: 'كيف الطقس اليوم؟' } })
  }), { GEMINI_API_KEY: 'test-key' });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 3);
  const contextText = upstreamBody.contents[0].parts[0].text;
  assert.match(contextText, /assumed_location/);
  assert.match(contextText, /"assumed_location":true/);
  assert.match(contextText, /condition_ar/);
  assert.match(upstreamBody.systemInstruction.parts[0].text, /غزة موقعاً افتراضياً/);
});

test('assistant prompt and app context include Arabic proofing, rabbit description, and complete female cage data', () => {
  const app = fs.readFileSync('app.js', 'utf8');
  assert.ok(source.includes('شكراً'));
  assert.ok(source.includes('راجع الإجابة داخلياً'));
  assert.ok(source.includes('rabbitFocus.description'));
  assert.ok(source.includes('femaleDistribution'));
  assert.ok(source.includes('لا تفترض سعة القفص'));
  assert.ok(app.includes("femaleDistribution:active.filter(r=>r.sex==='أنثى')"));
  assert.ok(app.includes('availableCages:[...new Set(active.map'));
  assert.ok(app.includes("description:r.description||''"));
  assert.ok(app.includes('rabbitFocus:mentionedRabbit?{id:mentionedRabbit.id,description:'));
  assert.ok(app.includes('selectedRabbit:rabbitContext?{id:rabbitContext.rabbit.id,description:'));
});
