const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');

test('stopping spoken reply resets microphone state and permits the next question', () => {
  const helperStart = app.indexOf('async function stopVoicePlaybackAndReset()');
  const handlerStart = app.indexOf('async function handleVoiceButton(event)');
  const handlerEnd = app.indexOf("$('voiceBtn').addEventListener", handlerStart);
  assert.ok(helperStart >= 0 && handlerStart > helperStart && handlerEnd > handlerStart);
  const helper = app.slice(helperStart, handlerStart);
  const handler = app.slice(handlerStart, handlerEnd);
  assert.match(helper, /voicePlaybackGeneration\+\+/);
  assert.match(helper, /voiceRequestGeneration\+\+/);
  assert.match(helper, /voiceResponsePending=false/);
  assert.match(helper, /voiceOutputActive=false/);
  assert.match(helper, /button\.dataset\.voiceListening='false'/);
  assert.match(helper, /button\.dataset\.voiceStarting='false'/);
  assert.match(helper, /button\.dataset\.active='false'/);
  assert.match(helper, /MazraatiTextToSpeech/);
  assert.match(helper, /speechSynthesis\.cancel\(\)/);
  assert.match(handler, /await stopVoicePlaybackAndReset\(\)/);
});

test('an older speech completion cannot overwrite the new microphone state', () => {
  const start = app.indexOf('speakVoiceAnswer=async function(message)');
  const end = app.indexOf('function resumeVoiceConversation()', start);
  assert.ok(start >= 0 && end > start);
  const wrapper = app.slice(start, end);
  assert.match(wrapper, /const playbackGeneration=\+\+voicePlaybackGeneration/);
  assert.match(wrapper, /if\(playbackGeneration===voicePlaybackGeneration\)/);
  assert.match(wrapper, /resumeVoiceConversation\(\)/);
});

test('cancelled AI request cannot speak a stale answer after microphone stop', () => {
  const start = app.indexOf('async function askMazraatiAI(raw,context)');
  const end = app.indexOf('function handleVoiceCageCommand', start);
  assert.ok(start >= 0 && end > start);
  const handler = app.slice(start, end);
  assert.match(handler, /const requestGeneration=\+\+voiceRequestGeneration/);
  assert.match(handler, /activeVoiceAnswerController=controller/);
  assert.match(handler, /if\(requestGeneration!==voiceRequestGeneration\)return/);
  const speechStart = app.indexOf('async function speakVoiceAnswer(message)');
  const speechEnd = app.indexOf('// Keep a voice conversation open across answers', speechStart);
  const speech = app.slice(speechStart, speechEnd);
  assert.match(speech, /const playbackGeneration=voicePlaybackGeneration/);
  assert.match(speech, /if\(playbackGeneration!==voicePlaybackGeneration\)return/);
});
