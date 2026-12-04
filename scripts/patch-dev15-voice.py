from pathlib import Path
import json
root=Path(".")
app=root/"app.js"; s=app.read_text(encoding="utf-8")
old=" const native=window.MazraatiSpeechRecognition;\n if(native&&window.Capacitor?.isNativePlatform?.()){"
new=""" const native=window.MazraatiSpeechRecognition;
 const nativeRuntime=window.Capacitor?.isNativePlatform?.()===true||['android','ios'].includes(window.Capacitor?.getPlatform?.());
 const androidDevice=/Android/i.test(String(window.navigator?.userAgent||''));
 if(androidDevice&&(!native||!nativeRuntime)){alert('محرك التعرف الصوتي الداخلي غير متصل بالتطبيق. أوقفت نافذة Google الخارجية؛ يلزم بناء نسخة أندرويد بمحرك الصوت المدمج.');return}
 if(native&&nativeRuntime){"""
assert old in s
s=s.replace(old,new,1)
old=" if(/ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على/.test(t)){"
new=""" if(/^(?:صباح الخير|صباح النور|مساء الخير|السلام عليكم|وعليكم السلام|مرحبا|اهلا(?: وسهلا)?|اهلين|كيف حالك)(?:\\s|$)/.test(t)){speakVoiceAnswer('صباح النور! أنا مساعد مزرعتي. كيف أساعدك في متابعة الأرانب اليوم؟');return}
 if(/ابحث عن|دور على|فتش عن|فتشلي عن|دورلي على/.test(t)){"""
assert old in s
app.write_text(s.replace(old,new,1),encoding="utf-8")
pkg=root/"package.json"; p=json.loads(pkg.read_text(encoding="utf-8")); assert p["version"]=="0.8.32-dev.15"; p["version"]="0.8.32-dev.16"; pkg.write_text(json.dumps(p,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
html=root/"index.html"; h=html.read_text(encoding="utf-8"); assert "0.8.32-dev.15" in h; html.write_text(h.replace("0.8.32-dev.15","0.8.32-dev.16"),encoding="utf-8")
sw=root/"sw.js"; w=sw.read_text(encoding="utf-8"); assert "v58" in w; sw.write_text(w.replace("v58","v59"),encoding="utf-8")
tests=root/"tests"/"voice-assistant.test.cjs"; t=tests.read_text(encoding="utf-8"); assert "v58" in t; t=t.replace("v58","v59")
t += """
\ntest('Android blocks Google Web Speech fallback when native recognition is missing', () => {
  assert.match(app, /androidDevice&&\\(!native\\|\\|!nativeRuntime\\)/);
  assert.match(app, /محرك التعرف الصوتي الداخلي غير متصل بالتطبيق/);
  assert.match(app, /native\\.start\\(\\{language:'ar-SA',maxResults:3,popup:false/);
});
test('voice assistant responds to an Arabic greeting', () => {
  assert.match(app, /صباح الخير\\|صباح النور\\|مساء الخير/);
});
"""
tests.write_text(t,encoding="utf-8")
(root/"RELEASE_NOTES_0.8.32_DEV16_AR.md").write_text("# تحديث dev.16 — منع نافذة Google الخارجية وتحسين التحية الصوتية\n- على Android لا يعود التطبيق إلى Web Speech API عند غياب محرك Capacitor؛ تظهر رسالة واضحة بدلاً من نافذة Google.\n- إبقاء التعرف الأصلي مع popup=false.\n- إضافة رد مباشر على «صباح الخير».\n- رفع النسخة إلى 0.8.32-dev.16 وتحديث ذاكرة التخزين المؤقت.\n- يلزم اختبار APK على الهاتف؛ نجاح البناء لا يثبت دقة التعرف الفعلية.\n",encoding="utf-8")


# Keep the source's version-sensitive regression assertions aligned with dev16.
for test_path in (root / "tests").glob("*.test.cjs"):
    test_text = test_path.read_text(encoding="utf-8")
    test_text = test_text.replace("v58", "v59")
    test_text = test_text.replace("styles.css?v=0.8.32-dev.15", "styles.css?v=0.8.32-dev.16")
    test_text = test_text.replace("app.js?v=0.8.32-dev.15", "app.js?v=0.8.32-dev.16")
    test_text = test_text.replace("assert.equal(pkg.version, '0.8.32-dev.15')", "assert.equal(pkg.version, '0.8.32-dev.16')")
    test_text = test_text.replace('assert.equal(pkg.version, "0.8.32-dev.15")', 'assert.equal(pkg.version, "0.8.32-dev.16")')
    test_path.write_text(test_text, encoding="utf-8")

    test_text = test_text.replace("dev\\.15", "dev\\.16")
    test_path.write_text(test_text, encoding="utf-8")


android_workflow = root / ".github" / "workflows" / "android-apk.yml"
android_text = android_workflow.read_text(encoding="utf-8")
assert "0.8.32-dev.15" in android_text
android_workflow.write_text(android_text.replace("0.8.32-dev.15", "0.8.32-dev.16"), encoding="utf-8")
