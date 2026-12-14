# dev131 approved assistant and microphone protection

## Approval
The user tested the dev131 microphone and smart assistant on an Android device and explicitly reported that both work perfectly and are accepted.

## Protected behavior
- Keep the approved Gemini endpoint exactly as pinned in `app.js`.
- Preserve native/browser Arabic microphone recognition, its timeout and cancellation behavior.
- Preserve Arabic voice replies, the existing speech locale fallback order, and the manual stop control.
- Keep spoken transcript text out of the visible app interface.
- Keep Gemini-proposed farm actions behind explicit user confirmation and local validation.
- Preserve the assistant's general-purpose scope and truthful reporting instructions.

## Change control
Treat the assistant and microphone implementation as approved and frozen. Do not refactor, replace, optimize, or otherwise change their behavior in later builds without the user's explicit approval. If an approved change is necessary, isolate it in a separate branch, add/update regression tests, run the full project checks, build a separate APK, and require the user's phone retest before accepting the change.

This protection does not certify unrelated app features and does not modify or replace the approved dev129 APK.
