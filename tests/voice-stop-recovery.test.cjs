const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = fs.readFileSync('app.js', 'utf8');

test('stopping spoken reply resets microphone state and permits the next question', () => {
  const start = app.indexOf('async function handleVoiceButton(event)');
  const end = app.indexOf("let veterinaryConsultationPending=false;", start);
  assert.ok(start >= 0 && end > start, 'voice button handler exists');
  const body = app.slice(start, end);
  const stopAt = body.indexOf("label.textContent=original;");
  assert.ok(stopAt > 0, 'stop branch restores the normal microphone label');
  const stopBranch = body.slice(body.indexOf('if((typeof voiceResponsePending'), stopAt + 1000);
  assert.match(stopBranch, /voicePlaybackGeneration\+\+/);
  assert.match(stopBranch, /voiceRequestGeneration\+\+/);
  assert.match(stopBranch, /voiceResponsePending=false/);
  assert.match(stopBranch, /voiceOutputActive=false/);
  assert.match(stopBranch, /button\.dataset\.voiceListening='false'/);
  assert.match(stopBranch, /button\.dataset\.voiceStarting='false'/);
  assert.match(stopBranch, /button\.dataset\.active='false'/);
  assert.match(stopBranch, /MazraatiTextToSpeech\?\.stop/);
  assert.match(stopBranch, /speechSynthesis\.cancel\(\)/);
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
