// Experimental Gemini Live voice mode. Loaded only in the isolated dev164 test branch.
(() => {
  const button = document.getElementById("liveVoiceBtn");
  if (!button) return;
  let session = null;
  let transport = null;
  let mediaStream = null;
  let audioElement = null;
  let starting = false;
  let stopping = false;
  let receiveTask = null;
  const label = button.querySelector(".assistant-label");
  const originalLabel = label?.textContent || "احكي معي";

  function setStatus(text, active) {
    if (label) label.textContent = text;
    button.dataset.active = active ? "true" : "false";
    button.setAttribute("aria-label", active ? "إنهاء المحادثة الصوتية المباشرة" : "بدء المحادثة الصوتية المباشرة");
  }

  function liveEndpoint() {
    const configured = localStorage.getItem("mazraatiAiEndpoint") || "https://mazraati-gemini-ai.loayarandas62.workers.dev/api/voice";
    const url = new URL(configured);
    url.pathname = "/api/live-session";
    url.search = "";
    url.hash = "";
    return url.toString();
  }

  async function stopLiveConversation() {
    if (stopping) return;
    stopping = true;
    setStatus("جارٍ إنهاء المحادثة…", true);
    try {
      try { await session?.cancel?.(); } catch (error) { console.warn("live-session-cancel", error); try { await session?.detach?.(); } catch (_) {} }
      try { await transport?.close?.(); } catch (error) { console.warn("live-transport-close", error); }
      if (mediaStream) mediaStream.getTracks().forEach(track => track.stop());
      if (audioElement) {
        audioElement.pause();
        audioElement.srcObject = null;
        audioElement.remove();
      }
      session = null;
      transport = null;
      mediaStream = null;
      audioElement = null;
      if (receiveTask) {
        await Promise.race([receiveTask.catch(() => {}), new Promise(resolve => setTimeout(resolve, 500))]);
      }
    } finally {
      receiveTask = null;
      stopping = false;
      starting = false;
      setStatus(originalLabel, false);
    }
  }

  async function startLiveConversation() {
    if (starting || stopping) return;
    starting = true;
    setStatus("أجهّز المحادثة المباشرة…", true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("المتصفح لا يتيح تشغيل الميكروفون المباشر. حدّث Android System WebView أو استخدم نسخة التطبيق الحديثة.");
      }
      const sdk = await import("https://esm.sh/@google/genai@3.7.0");
      const response = await fetch(liveEndpoint(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: "ar", context: window.MazraatiLiveContext?.() || {} }),
        cache: "no-store"
      });
      const credentials = await response.json().catch(() => ({}));
      if (!response.ok || !credentials.interactionId || !credentials.authToken) {
        throw new Error(credentials.error || "تعذر تهيئة خدمة Gemini Live.");
      }

      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      audioElement = document.createElement("audio");
      audioElement.autoplay = true;
      audioElement.playsInline = true;
      audioElement.setAttribute("aria-hidden", "true");
      audioElement.style.display = "none";
      document.body.appendChild(audioElement);

      const client = new sdk.GoogleGenAI({ apiKey: credentials.authToken, apiVersion: "v1beta" });
      transport = new sdk.InteractionWebRTCTransport({ mediaStream, audioElement });
      session = await client.interactions.connect(
        credentials.interactionId,
        { transport, api_version: "v1beta" },
        { timeout_ms: 30000 }
      );
      starting = false;
      setStatus("محادثة مباشرة — اضغط للإيقاف", true);
      receiveTask = (async () => {
        try {
          for await (const event of session.receive()) {
            if (event?.event_type === "interaction.requires_reconnection") {
              setStatus("انقطع الاتصال؛ أوقف المحادثة وأعد تشغيلها", true);
              break;
            }
            if (event?.event_type === "interaction.completed") break;
          }
        } catch (error) {
          if (!stopping) {
            console.error("gemini-live-receive", error);
            setStatus("تعذر استمرار الاتصال — اضغط للإيقاف", true);
          }
        }
      })();
    } catch (error) {
      console.error("gemini-live-start", error);
      await stopLiveConversation();
      alert("تعذر بدء المحادثة الصوتية المباشرة: " + String(error?.message || error));
    } finally {
      starting = false;
    }
  }

  // Dedicated live-conversation button; leave the existing farm-aware one-turn microphone untouched.
  document.addEventListener("click", event => {
    if (event.target?.closest?.("#liveVoiceBtn") !== button) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    if (session || mediaStream) void stopLiveConversation();
    else void startLiveConversation();
  }, true);

  window.MazraatiLiveVoice = {
    stop: stopLiveConversation,
    isActive: () => Boolean(session || mediaStream || starting)
  };
})();
