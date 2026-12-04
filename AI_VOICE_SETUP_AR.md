# ربط الصوت والذكاء الاصطناعي Gemini — مزرعتي للأرانب

## الحالة الحالية
- مفتاح تفعيل الذكاء الاصطناعي موجود ومفعّل في `index.html` عبر `window.MAZRAATI_AI_ENABLED = true`.
- التطبيق يرسل الأسئلة غير المغطاة بالأوامر المحلية إلى `/api/voice` عبر `askMazraatiAI`.
- ملف Cloudflare Worker موجود في `cloudflare-worker.mjs`، وسير النشر هو `.github/workflows/deploy-ai-worker.yml`.
- لا نعدّ Gemini متصلاً حتى ينجح نشر Worker، وفحص `/health`، ثم سؤال حقيقي من هاتف Android وسماع الرد.

## أسرار GitHub المطلوبة
من إعدادات المستودع: **Settings → Secrets and variables → Actions**، أضف:
1. `CLOUDFLARE_API_TOKEN` — رمز نشر Workers.
2. `CLOUDFLARE_ACCOUNT_ID` — معرّف حساب Cloudflare.
3. `GEMINI_API_KEY` — مفتاح Gemini من Google AI Studio.

لا ترسل هذه المفاتيح في المحادثة ولا تضعها في ملفات التطبيق أو المستودع كنص عادي.

## النشر
1. افتح **Actions** في المستودع.
2. اختر **Deploy Mazraati Gemini Voice Worker**.
3. اختر **Run workflow** على الفرع `fix/dev40-home-ai-routing`.
4. بعد نجاح النشر، افتح سجل التشغيل وخذ عنوان Worker الذي ينتهي بـ `.workers.dev`.

## ربط التطبيق واختباره
- عند أول سؤال لا تجيب عنه الأوامر المحلية، سيطلب تطبيق Android عنوان الخدمة. أدخل عنوان Worker مع المسار `/api/voice`، مثال: `https://اسم-العامل.اسم-الحساب.workers.dev/api/voice`.
- افحص `https://اسم-العامل.اسم-الحساب.workers.dev/health`؛ يجب أن يظهر `ok: true`.
- اختبر سؤالاً مفتوحاً عن بيانات المزرعة، وتحقق من الإجابة المكتوبة والمنطوقة عبر السماعة.
- لا يُعتبر الصوت والذكاء الاصطناعي منجزين قبل اختبار الميكروفون والسماعة فعلياً على الهاتف.

## الأمان
مفتاح Gemini محفوظ في Cloudflare Worker كـ Secret ولا يُرسل إلى الهاتف. المساعد يجيب عن الأسئلة اعتماداً على سياق المزرعة، ولا ينفذ عمليات بيع أو شراء أو تعديل سجلات.
