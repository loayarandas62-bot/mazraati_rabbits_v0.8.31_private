export interface Env {
  GEMINI_API_KEY: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

const SYSTEM_INSTRUCTION =
  "أنت مساعد تطبيق مزرعتي. التزم باللغة العربية الفصحى الواضحة والمباشرة في جميع الردود، وأكد استلام الطلب بوضوح.";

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
