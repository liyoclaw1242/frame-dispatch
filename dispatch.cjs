const fs=require('node:fs'), path=require('node:path'),{parseArgs}=require('node:util')
const {plan,gates}=require('./factory.js')
const read=p=>fs.readFileSync(p,'utf8')
function checkRefs(record){
 if(record.格式===undefined)return // 舊製作包
 if(record.格式!==2)throw Error('未知驗收格式')
 const rows=record.參照核對
 if(!Array.isArray(rows)||(!rows.length&&!record.無參照理由?.trim()))throw Error('待填參照核對或無參照理由')
 if(rows.length&&record.無參照理由?.trim())throw Error('參照紀錄矛盾')
 const shots=new Set()
 const filled=x=>typeof x==='string'&&x.trim()
 for(const r of rows){
  if(!filled(r?.鏡號)||shots.has(r.鏡號.trim())||!Array.isArray(r.上傳順序)||!r.上傳順序.length||!r.上傳順序.every(filled)||!Array.isArray(r.提示詞對照)||r.提示詞對照.length!==r.上傳順序.length)throw Error('參照資料缺漏或鏡號重複')
  shots.add(r.鏡號.trim())
  if(new Set(r.上傳順序).size!==r.上傳順序.length&&!filled(r.重複理由))throw Error(r.鏡號+' 參照重複未說明')
  const seen=new Set()
  for(const ref of r.提示詞對照){
   const i=ref?.圖號
   if(!Number.isInteger(i)||i<1||i>r.上傳順序.length||seen.has(i)||ref.檔名!==r.上傳順序[i-1]||!filled(ref.用途))throw Error(r.鏡號+' 參照圖號、檔名或用途不符')
   seen.add(i)
  }
 }
}
function csvRows(text){
 const rows=[]
 let row=[],field='',quoted=false
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){field+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&(c===','||c==='\n')){
   row.push(field.trim());field=''
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else field+=c
 }
 if(quoted)throw Error('CSV 引號未關閉')
 row.push(field.trim())
 if(row.some(Boolean))rows.push(row)
 return rows
}
function checkShots(dir,record){
 const load=f=>read(path.join(dir,f))
 const shots=JSON.parse(load('鏡頭.json'))
 const issues=require('./提示詞檢查.cjs').audit(shots)
 if(issues.length)throw Error(issues.join('\n'))
 const get=team=>{
  const names=fs.readdirSync(dir).filter(n=>n.endsWith('-'+team+'.csv'))
  if(names.length!==1)throw Error('缺少或重複工作單 '+team)
  const [cols,...data]=csvRows(load(names[0]))
  if(!data.length)throw Error('空白工作單 '+team)
  return data.map(r=>Object.fromEntries(cols.map((k,i)=>[k,r[i]])))
 }
 const ids=get('分鏡組').map(r=>r.鏡號)
 const references=new Set(record.參照核對.map(r=>r.鏡號.trim()))
 if(ids.some(x=>!x)||new Set(ids).size!==ids.length||ids.length!==shots.length||[...references].some(x=>!ids.includes(x)))throw Error('鏡號數量或參照不符')
 shots.forEach((s,i)=>{
  if(s.鏡號!==ids[i])throw Error('鏡頭順序不符 '+ids[i])
  if(!references.has(s.鏡號)&&!record.無參照理由?.trim()&&!s.無參照理由?.trim())throw Error('缺參照或理由 '+s.鏡號)
 })
 require('./時間線.cjs').checkTimeline(shots,record.時間線)
 const takes=get('拍攝組')
 for(const id of ids)if(!takes.some(t=>t.鏡號===id))throw Error('缺拍攝紀錄 '+id)
 for(const t of takes)require('./素材核算.cjs').checkTake(t)
 for(const t of takes)if(!ids.includes(t.鏡號)||['平台','模型版本','實際種子','步數','解析度','幀率','幀數','提示詞版本','輸出檔'].some(k=>!t[k]))throw Error('缺拍攝參數或鏡號不符 '+t.鏡號)
}
function check(dir){
 const record=JSON.parse(read(path.join(dir,'驗收.json')))
 checkRefs(record)
 require('./軌道.cjs').checkTracks(record.匯出軌道)
 require('./軌道.cjs').checkMix(record.成片混音)
 if(record.格式===2)checkShots(dir,record)
 else if(fs.existsSync(path.join(dir,"鏡頭.json")))throw Error("新包缺格式")
 for(const key of gates){
 const item=record[key]
 if(item?.通過!==true||!item.證據?.trim()||!fs.statSync(path.resolve(dir,item.證據),{throwIfNoEntry:false})?.isFile()||!fs.statSync(path.resolve(dir,item.證據)).size)throw Error('待驗收或缺證據　'+key)
 }
 if(!Array.isArray(record.修訂)||record.修訂.some(x=>!x.變更?.trim()||!x.下游?.length||x.下游.some(y=>!y.組別?.trim()||!y.複驗?.trim()||!fs.statSync(path.resolve(dir,y.複驗),{throwIfNoEntry:false})?.isFile()||!fs.statSync(path.resolve(dir,y.複驗)).size)))throw Error('修訂缺下游複驗')
 return '驗收登記完整，內容與權利仍需人工核實'
}
function main(){
 const {positionals:[file],values:v}=parseArgs({allowPositionals:true,options:Object.fromEntries(['brief','type','borrow','skip','out','check','mode'].map(k=>[k,{type:'string'}]))})
 if(v.check)return console.log(check(v.check))
 if(!file)throw Error('node dispatch.cjs 劇本.md --brief "委託目的" [--out 新資料夾]')
 const list=s=>s?s.split(/[,、]/).map(x=>x.trim()):[]
 const script=read(file),p=plan({script,brief:v.brief,type:v.type,borrow:list(v.borrow),skip:list(v.skip)})
 const team=require('./team.cjs').build(v.mode,p.name,list(v.skip))
 if(!v.out)return console.log(p.full,'\n派工模式',team.mode)
 fs.mkdirSync(v.out)
 const write=(f,s)=>fs.writeFileSync(path.join(v.out,f),s,{flag:'wx'})
 write('派工.json',JSON.stringify(team,null,2))
 const relocate=raw=>raw.replace(/\]\(([^)\n]+)\)/g,(whole,link)=>{
   if(/^(?:[a-z]+:|#|\/)/i.test(link))return whole
   const target=path.resolve(path.dirname(file),link)
   return fs.existsSync(target)?']('+path.relative(v.out,target)+')':whole
 })
 write('製作單.md',p.full.slice(0,-script.length)+relocate(script))
 write('鏡頭.json',JSON.stringify([{鏡號:'',場號:'',生成段:'',多人場:null,成片入點:null,台詞實長:null,承接圖版:'',站位核對:'',交接依據:'',允許資產:[],實際引用:[],必需:[],禁止:[],秒數:0,主運鏡:'',提示詞:'',無參照理由:''}],null,2))
 write('驗收.json',JSON.stringify({格式:2,時間線:{目標秒數:null,容差秒數:null},參照核對:[],無參照理由:"",...Object.fromEntries(gates.map(g=>[g,{通過:false,證據:''}])),修訂:[]},null,2))
 p.cards.forEach(([team,,,cols],i)=>{
 const stem=String(i+1).padStart(2,'0')+'-'+team
 write(stem+'.md',p.header+'\n\n'+p.jobs[i]+'\n\n參照同目錄「製作單.md」的劇本與部門專表。')
 write(stem+'.csv','\ufeff'+cols+'\r\n')
 })
 console.log(p.name,p.cards.length+' 份工作單',v.out,team.mode,'待派工')
}
if(require.main===module)try{main()}catch(e){console.error(e.message);process.exitCode=1}
module.exports={check,checkRefs}
