'use strict'
const fs=require('node:fs'), path=require('node:path')
const modes={solo:'單人',standard:'標準',full:'完整'}
function build(mode='standard',type='',skip=[]){
 if(!Object.hasOwn(modes,mode))throw Error('模式請選 solo、standard 或 full')
 const tasks=[]
 const add=(id,role,work,needs=[],manager=false)=>tasks.push({id,role,work,needs,owner:manager||mode==='solo'?'主對話':'子代理',status:'待派'})
 const full=mode==='full'
 add('producer','製片規劃','依'+type+'驗收目標拆時間、素材權利、風險與交付條件'+(full?'':'，附敘事節拍與聲音安排'))
 add('visual','視覺主管','設計構圖、空間、光向及連戲，列出需要的參照與試拍')
 const first=['producer','visual']
 if(full){
  add('story','編劇','拆解原稿的敘事、行動和可見證據，保留核准內容')
  add('assets','美術','整理場景與資產版本、使用限制、跨鏡不變項')
  first.push('story','assets')
 }
 add('merge','製片總監','統一版次、時長、鏡號及衝突決策，保留未知項',first,true)
 let last=['merge']
 if(full){
  add('camera','攝影指導','依整合版逐鏡確認機位、運鏡與試鏡條件',['merge'])
  add('edit','後期主管','依整合版核算時間線、聲畫切點及交付規格',['merge'])
  last=['camera','edit']
  if(!skip.includes('配音組')){
   add('voice','配音導演','依整合版核對台詞實長、停頓與口型',['merge'])
   last.push('voice')
  }
  add('lock','製片總監','對齊拍攝、剪輯和聲音的同版鏡號與時間線',last,true)
  last=['lock']
 }
 add('review',mode==='solo'?'總監自查':'驗收主管','依本次交付範圍核查證據、時間及矛盾，列退件原因與複驗標準',last)
 return {mode,type,skip,tasks,history:[]}
}
function ready(b){
 return b.tasks.filter(t=>t.status==='待派'&&t.needs.every(id=>b.tasks.some(p=>p.id===id&&p.status==='已交')))
}
function move(b,action,id,note){
 const t=b.tasks.find(x=>x.id===id)
 if(!t||!note?.trim())throw Error('請指定任務及執行者、成果或原因')
 if(action==='start'&&ready(b).includes(t)){
  note=note.trim()
  if(t.owner==='主對話')note='主對話'
  if(t.owner==='子代理'&&note==='主對話')throw Error('請登記實際子代理或使用 fallback')
  if(t.owner==='子代理'&&b.tasks.some(x=>x.status==='執行中'&&x.worker===note))throw Error('代理已有執行中任務')
  if(id==='review'&&b.mode!=='solo'&&b.history.some(h=>h.action==='start'&&h.id!=='review'&&h.note===note))throw Error('驗收須由另一位代理負責')
  t.status='執行中';t.worker=note
 }else if(action==='fallback'&&ready(b).includes(t)&&t.owner==='子代理'){
  t.status='執行中';t.worker='主對話';t.degraded=true
 }else if(action==='done'&&t.status==='執行中'){
  t.status='已交';t.result=note
 }else if(action==='retry'&&t.status==='執行中'){
  t.status='待派';delete t.worker;delete t.degraded
 }else if(action==='return'&&t.status==='已交'&&id!=='review'){
  const reset=new Set([id])
  for(const x of b.tasks)if(x.needs.some(n=>reset.has(n)))reset.add(x.id)
  if(b.tasks.some(x=>reset.has(x.id)&&x.status==='執行中'&&x.id!=='review'))throw Error('先收回受影響的執行中任務')
  for(const x of b.tasks)if(reset.has(x.id)){
   x.status='待派';delete x.worker;delete x.result;delete x.degraded
  }
 }else throw Error('狀態或前置任務不允許此操作')
 b.history.push({action,id,note})
}
function show(b){
 return {mode:b.mode,type:b.type,skip:b.skip,ready:ready(b),running:b.tasks.filter(x=>x.status==='執行中'),done:b.tasks.filter(x=>x.status==='已交').map(x=>[x.id,x.result]),degraded:b.tasks.filter(x=>x.degraded).map(x=>x.id)}
}
function run([dir,action='status',id,note]){
 const file=path.join(dir,'派工.json')
 const b=JSON.parse(fs.readFileSync(file,'utf8'))
 if(action!=='status'){
  move(b,action,id,note)
  const tmp=file+'.'+process.pid+'.tmp'
  fs.writeFileSync(tmp,JSON.stringify(b,null,2),{flag:'wx'})
  fs.renameSync(tmp,file)
 }
 console.log(JSON.stringify(show(b),null,2))
}
if(require.main===module)try{run(process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=1}
module.exports={build,ready,move,show}
