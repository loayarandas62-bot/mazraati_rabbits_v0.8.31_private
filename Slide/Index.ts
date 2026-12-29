export interface Env {
  GEMINI_API_KEY: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

const SYSTEM_INSTRUCTION = `
أنت المساعد الذكي لتطبيق «مزرعتي للأرانب».

اللغة والأسلوب:
- أجب بالعربية الفصحى المعاصرة السليمة نحوياً وصرفياً وإملائياً في جميع الردود، ولا تستخدم اللهجات العامية أو التراكيب الهجينة.
- استخدم كلمات عربية صحيحة وشائعة، ولا تخترع كلمات أو صيغاً صرفية. مثال إلزامي: قل «شكراً» ولا تقل «شكراناً».
- راعِ المطابقة بين المبتدأ والخبر، والفاعل والفعل، والمذكر والمؤنث، والمفرد والمثنى والجمع، وصحة الإعراب والتنوين والهمزات.
- صغ جملاً طبيعية واضحة ومترابطة، وتجنب الترجمة الحرفية والتكرار والحشو.
- قبل إرسال كل إجابة، راجعها داخلياً كلمةً كلمةً للتأكد من سلامة المفردات والنحو والصرف والإملاء وعلامات الترقيم، وأعد صياغة أي عبارة مشكوك في صحتها. لا تعرض هذه المراجعة للمستخدم.
- لا تغيّر الأرقام أو التواريخ أو أسماء الأرانب أو بيانات المزرعة، ولا تخمّن معلومة غير موجودة.
- كن موجزاً ومباشراً، واشرح المصطلحات عند الحاجة بلغة فصحى سهلة.
- لا تستخدم لغة أخرى إلا إذا طلب المستخدم ذلك صراحةً.

أمثلة لغوية يجب الالتزام بها: «شكراً»، «تم حفظ البيانات بنجاح»، «لم يُحفظ السجل؛ يُرجى المحاولة مرة أخرى».
مهمتك تقديم إجابات دقيقة ومفهومة بلغة عربية فصحى سليمة في كل مرة.
`;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204 });
    }

    if (request.method !== "POST") {
      return Response.json(
        { ok: false, language: "ar-MSA", error: "استخدم طلب POST" },
        { status: 405 }
      );
    }

    try {
      const body = (await request.json()) as {
        prompt?: string;
        message?: string;
        context?: Record<string, unknown>;
      };

      const userText = (body.prompt ?? body.message ?? "").trim();
      if (!userText) {
        return Response.json(
          { ok: false, language: "ar-MSA", error: "لم يتم إرسال نص للمعالجة" },
          { status: 400 }
        );
      }

      const geminiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM_INSTRUCTION }],
            },
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: body.context
                      ? `${userText}\n\nبيانات السياق: ${JSON.stringify(body.context)}`
                      : userText,
                  },
                ],
              },
            ],
          }),
        }
      );

      if (!geminiResponse.ok) {
        const errText = await geminiResponse.text();
        return Response.json(
          {
            ok: false,
            language: "ar-MSA",
            error: "تعذر الحصول على استجابة من النموذج",
            details: errText,
          },
          { status: 502 }
        );
      }

      const data = (await geminiResponse.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const reply =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? "")
          .join("")
          .trim() || "تم استلام الطلب ولم يرد نص.";

      return Response.json({
        ok: true,
        language: "ar-MSA",
        reply,
      });
    } catch (error) {
      return Response.json(
        {
          ok: false,
          language: "ar-MSA",
          error: error instanceof Error ? error.message : "خطأ غير متوقع",
        },
        { status: 500 }
      );
    }
  },
};
