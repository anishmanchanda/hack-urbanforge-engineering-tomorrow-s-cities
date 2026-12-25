// Optional production tool. Speech is generated locally once and bundled.
// All weights, voice and vocabulary files come from npm, with no model API.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import ort from 'onnxruntime-node'
import {phonemize} from 'phonemizer'
import {DEFAULT_VOCAB} from '../node_modules/@pipedog/kokoro/dist/kokoro_onnx.js'

const benchmark=JSON.parse(readFileSync('results/real.json'))
const example=benchmark.rows.find(r=>r.area==='vienna'&&r.kind==='pharmacy'&&r.range===100)
const script=[
  'Imagine you need to sit every hundred meters. The pharmacy is nearby, but what if there’s nowhere to rest along the way?',
  'Here’s one home in Vienna. At a hundred meters, there’s a gap between rests. The pharmacy is out of reach.',
  'Stretch the limit to two hundred meters and a walk appears. But changing a slider is easier than changing how far someone can walk.',
  'Let’s keep the original limit and change the street instead. Where could ten new benches help the most?',
  'Next Bench tests locations along the walking network. The orange diamonds show which buildings would gain a route.',
  'Look at that same home again. Follow the dark line to the pharmacy. Now every stretch between rests fits within a hundred meters.',
  'The survey list shows which locations help the most. Each count depends on the benches already placed above it.',
  'These are possible side paths. The map can’t confirm clear space or a level surface. Check both before choosing a spot.',
  'What if the map missed some seats? Adding simulated seats near known ones reduces the expected benefit in this example.',
  'Try the plan with residents. Walk the route, count the real seats, and use those findings to change the plan.'
]
if(example.tool<=example.ifQuarterMoreSeatsExist)throw Error('Review the sensitivity narration')
const engine=await ort.InferenceSession.create(Buffer.concat(Array.from({length:6},(_,i)=>
  readFileSync('node_modules/kokoro-q8-shards/kokoro-q8.part'+i+'.bin'))),{intraOpNumThreads:2})
const voice=readFileSync('node_modules/kokoro-js/voices/af_heart.bin')
const audio=[],rate=24000,seconds=9
for(const sentence of script){
  let text=''
  for(const piece of sentence.replaceAll('’',"'").split(/([.,?] *)/)){
    text+=/^[.,?]/.test(piece)?piece:(await phonemize(piece,'en-us')).join(' ')
  }
  const ids=[...text].map(c=>DEFAULT_VOCAB[c]).filter(Boolean)
  const {waveform}=await engine.run({
    input_ids:new ort.Tensor('int64',BigInt64Array.from([0,...ids,0],BigInt),[1,ids.length+2]),
    style:new ort.Tensor('float32',new Float32Array(voice.buffer,voice.byteOffset+(ids.length-1)*1024,256),[1,256]),
    speed:new ort.Tensor('float32',Float32Array.of(1.04),[1])
  })
  const clip=new Float32Array(rate*seconds)
  const start=Math.floor((clip.length-waveform.data.length)/2)
  console.log((waveform.data.length/rate).toFixed(2),sentence)
  if(start<0)throw Error('Shorten narration')
  clip.set(waveform.data,Math.min(.65*rate,start))
  audio.push(Buffer.from(clip.buffer))
}
mkdirSync('node_modules/.frames',{recursive:true})
execFileSync('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar',String(rate),'-ac','1','-i','pipe:0','-af','loudnorm=I=-17:TP=-2:LRA=7','-ar','44100','-c:a','aac','-b:a','96k','docs/tour.m4a'],{input:Buffer.concat(audio)})
const stamp=i=>new Date(i*seconds*1000).toISOString().slice(11,23)
writeFileSync('docs/tour.vtt','WEBVTT\n\n'+script.map((s,i)=>stamp(i)+' --> '+stamp(i+1)+'\n'+s+'\n').join('\n'))
