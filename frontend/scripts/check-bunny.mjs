// Run after npm run build. All provider and auth requests stay inside this fixture.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const mime = {'.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.svg':'image/svg+xml','.html':'text/html'};
const server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(dist,'.'+(path.extname(pathname)?pathname:'/index.html'));
  if(!file.startsWith(dist)){res.writeHead(403).end();return;}
  try{const bytes=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(bytes);}
  catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const context=await browser.newContext({permissions:['microphone']});
  const page=await context.newPage();
  const errors=[],warnings=[],turns=[],requests=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',m=>{if(m.type()==='warning')warnings.push(m.text());});
  await page.addInitScript(()=>{
    localStorage.setItem('token','fixture');
    localStorage.setItem('user',JSON.stringify({name:'QA',isEmailVerified:true}));
    window.draws=0;
    const original=WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements=function(...args){window.draws++;return original.apply(this,args);};
  });
  let socket,packets=0;
  const spokenPrompts=[];
  await page.routeWebSocket(/generativelanguage/,ws=>{
    socket=ws;
    ws.onMessage(raw=>{
      const message=JSON.parse(raw);
      if(message.setup)ws.send(JSON.stringify({setupComplete:{}}));
      if(message.realtimeInput?.audio)packets++;
      if(message.realtimeInput?.text)spokenPrompts.push(message.realtimeInput.text);
    });
  });
  await context.route(url=>url.origin!==origin||url.pathname.startsWith('/api/'),async route=>{
    const url=new URL(route.request().url());
    if(!url.pathname.includes('/api/'))return route.fulfill({body:'',contentType:'text/plain'});
    requests.push(url.pathname);
    let json={success:true,session:{_id:'fixture',transcript:[],mode:'system_design'}};
    if(url.pathname.endsWith('initial-question'))json={initialQuestion:'What would you cache?'};
    if(url.pathname.endsWith('live-token'))json={provider:'gemini_live',model:'models/test',token:'auth_tokens/test'};
    if(url.pathname.includes('/session/intro-test/')){
      const now=Date.now();
      const started=requests.some(path=>path.endsWith('/start-questions'));
      if(url.pathname.endsWith('initial-question'))json={
        initialQuestion:'Tell me about yourself.',serverTime:now,
        startedAt:new Date(now-117000),introEndsAt:new Date(now+3000)
      };
      if(url.pathname.endsWith('live-token')&&!started)json={provider:'fallback',reason:'introduction'};
      if(url.pathname.endsWith('start-questions'))json={
        turn:{speaker:'ai',text:'What goes on the main screen of your notes app?',section:'technical',timestamp:now}
      };
    }
    if(url.pathname.endsWith('transcript'))turns.push(route.request().postDataJSON());
    if(url.pathname.endsWith('stt'))json={text:'Use a TTL.'};
    if(url.pathname.endsWith('next-turn'))json={aiResponse:'How long?',speechText:'[cheerful] How long?',section:'deep_dive'};
    if(url.pathname.endsWith('tts'))json={fallback:true,cooldown:true};
    return route.fulfill({json});
  });
  await page.goto(origin+'/interview/room/fixture');
  await page.waitForFunction(()=>window.draws>20);
  for(const [width,height] of [[1280,800],[390,844]]){
    await page.setViewportSize({width,height});
    const sample=await page.evaluate(async()=>{
      const first=window.draws,start=performance.now();let frames=0;
      await new Promise(resolve=>{function tick(){frames++;if(performance.now()-start>2000)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
      return {fps:Math.round(frames*1000/(performance.now()-start)),drawsPerFrame:(window.draws-first)/frames,overflow:document.documentElement.scrollWidth>innerWidth};
    });
    console.log(width,height,sample);
    assert.equal(sample.overflow,false);
    if(width===1280 && process.env.BUNNY_PREVIEW)await page.locator('canvas').first().screenshot({path:process.env.BUNNY_PREVIEW});
  }
  const startBtn = page.getByRole('button', { name: 'Start voice' });
  await Promise.race([
    page.getByText('Live Voice', { exact: true }).waitFor(),
    startBtn.waitFor().then(() => startBtn.click()).catch(() => {}),
  ]);
  await page.getByText('Live Voice', { exact: true }).waitFor();
  const voiceInterruptions = page.getByRole('checkbox', { name: /Allow voice interruptions/ });
  assert.equal(await voiceInterruptions.isChecked(), false);
  await page.waitForTimeout(500);
  socket.send(JSON.stringify({serverContent:{inputTranscription:{text:'A cache.'},outputTranscription:{text:'Which key?'},modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:Buffer.alloc(96000).toString('base64')}}]}}}));
  await page.getByText('AI is speaking...', { exact: true }).waitFor({timeout:5000});
  await page.waitForTimeout(100);
  const duringReply = packets;
  await page.waitForTimeout(400);
  assert.equal(packets, duringReply, 'mic packets leaked into live playback');
  assert.ok(await page.getByText('AI is speaking...', { exact: true }).isVisible());
  await page.getByRole('button',{name:'Hold to talk / Interrupt'}).click();
  socket.send(JSON.stringify({serverContent:{interrupted:true,turnComplete:true}}));
  await page.waitForTimeout(500);
  assert.ok(packets > duringReply, 'mic did not resume after manual interrupt');
  socket.close({code:1000});
  await page.getByText('Expressive Backup',{exact:true}).waitFor();
  assert.ok(packets>0);
  assert.deepEqual(turns.map(t=>t.text),['A cache.','Which key?']);
  // Exercise the fallback worklet, multipart STT, next-turn and TTS cooldown.
  // Keep the fallback utterance open until the test explicitly finishes it.
  await page.evaluate(() => {
    window.speechSynthesis.speak = utterance => {
      window.testUtterance = utterance;
      utterance.onstart();
    };
  });
  const ptt=page.getByRole('button',{name:'Hold to talk / Interrupt'});
  await ptt.focus();await page.keyboard.down('Space');await page.waitForTimeout(250);await page.keyboard.up('Space');
  await page.getByText('Browser Voice',{exact:true}).waitFor({timeout:12000}).catch(async error=>{console.error({requests,turns,errors,room:await page.locator('body').innerText()});throw error;});
  await page.waitForFunction(() => !!window.testUtterance, undefined, {timeout:3000});
  await page.waitForTimeout(500);
  assert.ok(await page.getByText('AI is speaking...', { exact: true }).isVisible());
  await page.evaluate(() => window.testUtterance.onend());
  await page.getByText('Listening to your explanation...', { exact: true }).waitFor({timeout:3000});
  await voiceInterruptions.check();
  assert.ok(await voiceInterruptions.isChecked());
  assert.ok(turns.some(t=>t.text==='Use a TTL.'));
  assert.ok(turns.some(t=>t.text==='How long?'));
  // Leave Bunny speaking past the deadline. Switch providers only when the
  // utterance finishes and reuse the existing capture stream.
  await page.addInitScript(()=>{
    window.micStarts=0;
    const devices=navigator.mediaDevices;
    const acquire=devices.getUserMedia.bind(devices);
    devices.getUserMedia=constraints=>{window.micStarts++;return acquire(constraints);};
    window.speechSynthesis.speak=u=>{window.testUtterance=u;u.onstart();};
  });
  await page.goto(origin+'/interview/room/intro-test');
  await page.getByText('Getting to know each other').waitFor();
  await page.waitForFunction(()=>!!window.testUtterance,undefined,{timeout:7000});
  await page.waitForTimeout(4000);
  const transitions=()=>requests.filter(path=>path.endsWith('/start-questions')).length;
  assert.equal(transitions(),0);
  await page.evaluate(()=>window.testUtterance.onend());
  await page.getByText('Live Voice',{exact:true}).waitFor({timeout:6000});
  await page.waitForTimeout(1100);
  assert.equal(transitions(),1);
  assert.equal(await page.evaluate(()=>window.micStarts),1);
  assert.match(spokenPrompts.at(-1),/notes app/);
  assert.deepEqual(errors,[]);
  console.log({packets,turns:turns.length,warnings});
}finally{
  await browser?.close();
  server.close();
}
