export interface Env {
  GEMINI_API_KEY: string;
  GEMINI_MODEL?: string;
}

interface FarmSnapshot {
  updatedAt?: string;
  totalActive?: number;
  doesCount?: number;
  bucksCount?: number;
  kitsCount?: number;
  upcomingBirthsCount?: number;
  upcomingBirthsNext7d?: Array<{ doeName?: string; dueDate?: string }>;
  recentAlerts?: string[];
}

interface ChatRequestBody {
  contents: unknown[];
  farmSnapshot?: FarmSnapshot;
  stream?: boolean;
  source?: "voice" | "text" | "medical";
}

const BASE_SYSTEM_INSTRUCTION = `أنت المساعد الذكي لمزرعة "مزرعتي للأرانب". تتحدث باللغة العربية الطبيعية والواضحة وبأسلوب موجز ومناسب للاستماع الصوتي. قواعد أساسية:
1. استخدم "اللقطة الحية للمزرعة" المرفقة للإجابة فوراً دون استدعاء أدوات إضافية إذا كانت البيانات متوفرة فيها.
2. لا تستدعِ أداة إلا عند الحاجة لتفاصيل غير موجودة في اللقطة الحية أو عند طلب إجراء محدد.
3. عند حدوث خطأ في أي أداة أو نقص في البيانات، أخبر المستخدم بهدوء واقترح البديل دون اختلاق أرقام.
4. حافظ على الردود قصيرة وعملية (جملة إلى ثلاث جمل).
5. عند تقديم إرشادات طبية أو صحية للأرانب، قدّمها بوضوح ونبّه إلى مراجعة الطبيب البيطري عند الأعراض الخطيرة.`;

const FARM_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "get_upcoming_births",
        description: "Fetch detailed list of upcoming rabbit births within a specified number of days.",
        parameters: {
          type: "OBJECT",
          properties: {
            daysAhead: { type: "INTEGER", description: "Number of days ahead to check (default 7, max 60)." }
          },
          required: ["daysAhead"]
        }
      },
      {
        name: "get_farm_summary",
        description: "Fetch detailed farm counts and status when the live snapshot is missing or stale.",
        parameters: {
          type: "OBJECT",
          properties: {
            includeAlerts: { type: "BOOLEAN", description: "Whether to include recent health and task alerts." }
          }
        }
      },
      {
        name: "get_health_alerts",
        description: "Fetch active medical or care alerts for the farm.",
        parameters: {
          type: "OBJECT",
          properties: {
            severity: { type: "STRING", enum: ["all", "high", "normal"], description: "Filter alerts by severity." }
          }
        }
      },
      {
        name: "speak_medical_advice",
        description: "Route concise Arabic veterinary/care guidance to the medical assistant speaker.",
        parameters: {
          type: "OBJECT",
          properties: {
            topic: { type: "STRING", description: "Short topic name such as bloat, ear mites, or heat stress." },
            message: { type: "STRING", description: "Concise Arabic spoken guidance." },
            urgent: { type: "BOOLEAN", description: "True if urgent veterinary attention is recommended." }
          },
          required: ["topic", "message"]
        }
      }
    ]
  }
];

function formatSnapshot(snapshot?: FarmSnapshot): string {
  if (!snapshot) {
    return "\n\n[اللقطة الحية للمزرعة]: غير مرفقة في هذا الطلب.";
  }
  const births = (snapshot.upcomingBirthsNext7d ?? [])
    .slice(0, 5)
    .map((b) => `${b.doeName ?? "أم"} (${b.dueDate ?? "غير محدد"})`)
    .join("، ");
  const alerts = (snapshot.recentAlerts ?? []).slice(0, 5).join(" | ");

  return [
    "\n\n[اللقطة الحية للمزرعة]:",
    `- آخر تحديث: ${snapshot.updatedAt ?? "غير محدد"}`,
    `- الإجمالي النشط: ${snapshot.totalActive ?? "غير محدد"} (إناث: ${snapshot.doesCount ?? "-"}، ذكور: ${snapshot.bucksCount ?? "-"}، صغار: ${snapshot.kitsCount ?? "-"})`,
    `- ولادات قادمة: ${snapshot.upcomingBirthsCount ?? 0}${births ? ` — ${births}` : ""}`,
    `- تنبيهات حديثة: ${alerts || "لا توجد تنبيهات"}`
  ].join("\n");
}

function logEvent(data: Record<string, unknown>) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), service: "mazraati-worker", ...data }));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const requestId = crypto.randomUUID();
    const start = Date.now();

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization"
        }
      });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405, 
        headers: { "Content-Type": "application/json" }
      });
    }

    let body: ChatRequestBody;
    try {
      body = (await request.json()) as ChatRequestBody;
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    if (!env.GEMINI_API_KEY) {
      logEvent({ requestId, level: "error", msg: "Missing GEMINI_API_KEY" });
      return new Response(JSON.stringify({ error: "Server misconfigured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const model = env.GEMINI_MODEL || "gemini-2.5-flash";
    const useStream = body.stream !== false;
    const action = useStream ? "streamGenerateContent?alt=sse" : "generateContent";
    const upstreamUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:${action}`;

    const payload = {
      systemInstruction: {
        parts: [{ text: BASE_SYSTEM_INSTRUCTION + formatSnapshot(body.farmSnapshot) }]
      },
      contents: body.contents ?? [],
      tools: FARM_TOOLS,
      toolConfig: { functionCallingConfig: { mode: "AUTO" } },
      generationConfig: { temperature: 0.4, maxOutputTokens: 512 }
    };

    try {
      const upstream = await fetch(upstreamUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify(payload)
      });

      const latencyMs = Date.now() - start;
      logEvent({
        requestId,
        mode: useStream ? "sse" : "json",
        source: body.source ?? "unknown",
        hasSnapshot: Boolean(body.farmSnapshot),
        upstreamStatus: upstream.status,
        latencyMs
      });

      if (!upstream.ok) {
        const errText = await upstream.text();
        return new Response(
          JSON.stringify({ error: "Gemini upstream error", status: upstream.status, detail: errText }),
          {
            status: upstream.status,
            headers: {
              "Content-Type": "application/json",
              "Access-Control-Allow-Origin": "*",
              "X-Request-Id": requestId
            }
          }
        );
      }

      if (useStream && upstream.body) {
        return new Response(upstream.body, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "Access-Control-Allow-Origin": "*",
            "X-Request-Id": requestId
          }
        });
      }

      const data = await upstream.text();
      return new Response(data, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
          "X-Request-Id": requestId
        }
      });

    } catch (err) {
      logEvent({
        requestId,
        level: "error",
        msg: err instanceof Error ? err.message : String(err),
        latencyMs: Date.now() - start
      });

      return new Response(JSON.stringify({ error: "Worker proxy failure", requestId }), {
        status: 502,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
      });
    }
  }
};
