# ربط الصوت بـ Google Gemini — مزرعتي للأرانب

## ما الذي يفعله الربط؟
- يرسل التطبيق سؤال المستخدم وملخص بيانات المزرعة إلى Cloudflare Worker.
- يتصل Worker بواجهة Google Gemini Interactions API باستخدام مفتاح محفوظ كسِر، ولا يُرسل المفتاح إلى الهاتف.
- يعيد الإجابة إلى التطبيق لتُنطق عبر خدمة الصوت الموجودة.
- المساعد يجيب عن الأسئلة فقط ولا ينفذ بيعاً أو شراءً أو تعديلاً للسجلات.

## الأسرار المطلوبة في GitHub
من إعدادات المستودع افتح Secrets and variables ثم Actions، وأضف الأسرار التالية:
1. `CLOUDFLARE_API_TOKEN` — رمز Cloudflare API بصلاحية نشر Workers.
2. `CLOUDFLARE_ACCOUNT_ID` — معرّف حساب Cloudflare.
3. `GEMINI_API_KEY` — مفتاح Gemini من Google AI Studio.

لا تضع مفتاح Gemini في ملفات التطبيق أو في المحادثة أو في مستودع GitHub كنص عادي.

## النشر
بعد حفظ الأسرار، افتح Actions وشغّل **Deploy Mazraati Gemini Voice Worker** يدوياً على الفرع `dev17`.
عند نجاح النشر سيظهر عنوان Worker في سجل خطوة Deploy Worker. أضف إليه `/api/voice` ليصبح عنوان الخدمة الذي يحتاجه التطبيق.

## الفحص
افتح عنوان Worker مع المسار `/health`. يجب أن يعيد:
`{"ok":true,"service":"mazraati-gemini-ai"}`

## ملاحظات
- النموذج الافتراضي مضبوط على `gemini-3.8-flash` عبر Gemini Interactions API.
- هذا التعديل يجهّز الكود وسير النشر فقط؛ لا يعني أن Worker نُشر أو أن المفتاح أُضيف.
- يلزم اختبار السؤال الصوتي والسماعة على هاتف Android بعد النشر.
