const {test}=require('node:test'),assert=require('node:assert/strict')
const {classify,plan,gates}=require('./factory.js'),{check}=require('./dispatch.cjs')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
for(const [goal,script,want] of [
 ['','主角有目標，遇上阻礙，抉擇導致意外結局','創意短片'],
 ['介紹古城','角色帶路，留下伏筆','介紹片'],
 ['短劇試播','90秒，單集完結','短劇'],
 ['品牌廣告','主歌接副歌，產品亮相','TVC'],
 ['為歌手新歌拍片','品牌出資，產品露出','MV'],
 ['','主歌和副歌之間，歌手對嘴','MV'],
 ['','數位人逐點講產品賣點','口播'],
 ['','遊戲CG技能展示','遊戲CG'],
 ['','交手，格擋後反擊','動作片'],
 ['','電影預告','預告片'],
 ['','小說推文','推文'],
 ['','有配樂，品牌置入，水杯',''],
 ['MV 和 TVC','主歌',''],
 ['不是MV，拍介紹片','她喝水','介紹片'],
 ['','導覽路線，介紹展品，解說修復步驟','介紹片']
])test((goal||script.slice(0,15))+' → '+want,()=>assert.equal(classify(script,goal).choice,want))
test('指定主責和協作',()=>{
 const p=plan({type:'TVC',script:'拍攝MV',borrow:['MV','TVC'],skip:['角色組']})
 assert.equal(p.name,'TVC');assert.equal(p.cards.length,11);assert(!p.full.includes('## 角色組'))
})
test('拒絕空白及模糊稿',()=>{for(const script of [' ','窗外一片雲'])assert.throws(()=>plan({script}))})
test('檔案與返工證據',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dispatch-test-'))
 try{
 const r=Object.fromEntries(gates.map(g=>[g,{通過:true,證據:'核對.md'}]))
 const save=()=>fs.writeFileSync(path.join(dir,'驗收.json'),JSON.stringify(r))
 r.修訂=[];save();assert.throws(()=>check(dir))
 fs.writeFileSync(path.join(dir,'核對.md'),'複驗測試');assert.doesNotThrow(()=>check(dir))
 r.修訂=[{變更:'杯',下游:[]}];save();assert.throws(()=>check(dir))
 r.修訂[0].下游.push({組別:'剪輯',複驗:'核對.md'});save();assert.doesNotThrow(()=>check(dir))
 }finally{fs.rmSync(dir,{recursive:true})}
})
test('圖號依實際上傳順序，舊包仍可讀',()=>{
 const {checkRefs}=require('./dispatch.cjs')
 const row={鏡號:'A',上傳順序:['景.png','物.png'],提示詞對照:[{圖號:2,檔名:'物.png',用途:'外形'},{圖號:1,檔名:'景.png',用途:'光向'}]}
 const record={格式:2,參照核對:[row]}
 checkRefs({});checkRefs(record)
 row.上傳順序.reverse()
 assert.throws(()=>checkRefs(record),/圖號/)
 row.上傳順序.reverse()
 row.提示詞對照[0].圖號=1
 assert.throws(()=>checkRefs(record))
 record.參照核對=[]
 assert.throws(()=>checkRefs(record))
 record.無參照理由='實拍無墊圖'
 checkRefs(record)
})
test('十個部門有獨立試驗，反覆產單不累加欄位',()=>{
 const names=new Set()
 for(const [type] of require('./factory.js').routes){
 const p=plan({type,script:'測試'})
 assert.match(p.jobs[1],/工廠試驗/)
 names.add(p.cards[1][3].split(',').at(-1))
 assert.match(p.full,/上傳順序/)
 assert.match(p.full,/反打對照/)
 assert.deepEqual(p,plan({type,script:'測試'}))
 }
 assert.equal(names.size,10)
})
test('兩類共製分列，不混淆解答句與禁露資訊',()=>{
 const p=plan({type:'預告片',borrow:['推文'],script:'片名'})
 assert.match(p.jobs[1],/情緒強度/)
 assert.match(p.jobs[2],/解答句/)
 assert.doesNotMatch(p.jobs[1],/解答句/)
 assert.match(p.full,/改序核准/)
 assert.match(p.full,/核准稿版/)
})
test('提示詞檢查能定位提前入鏡、禁詞衝突、修稿語和動態缺項',()=>{
 const {audit}=require('./提示詞檢查.cjs')
 const shot={鏡號:'A',允許資產:[],實際引用:['木匣','人物'],必需:['暖光'],禁止:['暖光'],提示詞:'改为近景'}
 assert.equal(audit([shot]).length,5)
 assert.throws(()=>audit([shot,shot]))
 assert.deepEqual(audit([{...shot,實際引用:[],禁止:[],提示詞:'空房泛暖光',秒數:2,主運鏡:'固定'}]),[])
})
test('委託類別與否定詞',()=>{
 assert.equal(classify('產地、摺疊、第一步、第二步','30 秒果汁廣告').choice,'TVC')
 assert.equal(classify('','不是品牌廣告，拍果園紀錄').choice,'')
 assert.equal(classify('','不要拍成 MV，做產品廣告').choice,'TVC')
})
test('格式 2 實際產包，檢查空表、跨表鏡號、參照及拍攝參數',()=>{
 const top=fs.mkdtempSync(path.join(os.tmpdir(),'factory-'))
 try{
 const file=path.join(top,'test.md'),dir=path.join(top,'v2')
 fs.writeFileSync(file,'燈亮')
 require('node:child_process').execFileSync(process.execPath,['dispatch.cjs',file,'--type','TVC','--out',dir])
 const save=(f,x)=>fs.writeFileSync(path.join(dir,f),JSON.stringify(x))
 const r=JSON.parse(fs.readFileSync(path.join(dir,'驗收.json')))
 for(const k of gates)r[k]={通過:true,證據:'測試.md'}
 fs.writeFileSync(path.join(dir,'測試.md'),'這是合成測試')
 save('驗收.json',r)
 r.時間線={目標秒數:2,容差秒數:0}
 const row={鏡號:'S1',場號:'A',生成段:'1',多人場:false,成片入點:0,允許資產:[],實際引用:[],必需:[],禁止:[],秒數:2,主運鏡:'固定',提示詞:'燈亮'}
 save('鏡頭.json',[row]);r.無參照理由='實拍';save('驗收.json',r)
 assert.throws(()=>check(dir),/空白工作單/)
 const fill=(team,id)=>{
 const f=path.join(dir,fs.readdirSync(dir).find(n=>n.endsWith(team+'.csv')))
 const header=fs.readFileSync(f,'utf8').split('\r')[0]
 fs.writeFileSync(f,header+'\r\n'+header.trim().split(',').map(k=>k==='鏡號'?id:k==='核算規格'?'不適用':'"測,試"').join(','))
 }
 fill('分鏡組','S1');fill('拍攝組','S2')
 assert.throws(()=>check(dir),/缺拍攝/)
 fill('拍攝組','S1');assert.doesNotThrow(()=>check(dir))
 delete r.格式;save('驗收.json',r);assert.throws(()=>check(dir),/缺格式/)
 }finally{fs.rmSync(top,{recursive:true})}
})
test('剪定時間線核片長、缺口、重疊與跨鏡配音',()=>{
 const check=require('./時間線.cjs').checkTimeline
 const spec={目標秒數:30,容差秒數:2}
 const a={鏡號:'1',成片入點:0,秒數:12,場號:'A',生成段:'1',多人場:false}
 const b={...a,鏡號:'2',成片入點:12,秒數:15}
 assert.throws(()=>check([a,b],spec),/總長/)
 b.秒數=16
 assert.equal(check([a,b],spec),28)
 for(const t of [11,13])assert.throws(()=>check([a,{...b,成片入點:t}],spec),/重疊|缺口/)
 assert.throws(()=>check([{...a,台詞實長:13},b],spec),/台詞/)
 assert.equal(check([{...a,台詞實長:13,跨鏡可用秒數:14,跨鏡依據:'聲音延至鏡2'},b],spec),28)
})
test('多人同場跨段才要求交接，舊包不強制補表',()=>{
 const check=require('./時間線.cjs').checkTimeline
 const spec={目標秒數:4,容差秒數:0}
 const a={鏡號:'1',場號:'A',生成段:'1',成片入點:0,秒數:2,多人場:true}
 const b={...a,鏡號:'2',生成段:'2',成片入點:2}
 assert.throws(()=>check([a,b],spec),/站位/)
 assert.equal(check([a,{...b,場號:'B'}],spec),4)
 assert.equal(check([a,{...b,承接圖版:'S-2',站位核對:'甲左乙右',交接依據:'段1尾幀已剪除'}],spec),4)
 assert.equal(check([a,b]),undefined)
})
test('跨鏡可用時段從發聲所在鏡起算，不能越過片尾',()=>{
 const check=require('./時間線.cjs').checkTimeline
 const a={鏡號:'A',場號:'1',生成段:'1',多人場:false,成片入點:0,秒數:4,台詞實長:3,跨鏡可用秒數:5,跨鏡依據:'聲音延出'}
 assert.throws(()=>check([a],{目標秒數:4,容差秒數:2}),/片尾/)
 assert.throws(()=>check([{...a,台詞實長:null}],{目標秒數:4,容差秒數:2}),/缺台詞/)
})

test('逐圖寫動態詞時不得用空白紀錄或另一張圖代替',()=>{
 const {audit}=require('./提示詞檢查.cjs')
 const a={鏡號:'A',依成圖寫動態詞:true,允許資產:['a','b'],實際引用:['a','b'],必需:[],禁止:[],提示詞:'人物轉頭',秒數:3,主運鏡:'固定',實圖核對:{a:'甲在左'}}
 assert.match(audit([a])[0],/逐圖/)
 a.實圖核對.b='乙右手持杯'
 assert.deepEqual(audit([a]),[])
 assert.match(audit([{...a,實際引用:[]}])[0],/逐圖/)
})

test('商廣、推文及動作片保留本部門的核對項',()=>{
 for (const [type,fields] of [['短劇',['平台版本','核定總集數','發布前覆核依據']],['TVC',['替代版組別','重複動作剪除','落版可用區間']],['推文',['配音重抽原因','試讀稿版','畫風,構圖,機位,主體,背景,氛圍,光線']],['動作片',['剪影辨識','人與道具比例','提示詞與角色核對']]]){
  const doc=plan({type,script:'測試'}).full
  for(const term of fields)assert.ok(doc.includes(term),type+' 缺 '+term)
 }
})
test('同名旁白不可取代核准正片，退回聲線示例及主體錯誤',()=>{
 const check=require('./時間線.cjs').checkTimeline
 const spec={目標秒數:8,容差秒數:0}
 const a={鏡號:'1',場號:'A',生成段:'1',多人場:false,成片入點:0,秒數:8,旁白檔:'聲音.wav',音檔用途:'正片',首尾實聽:'第一句至品牌收尾',主體核對:true,台詞實長:7.9}
 assert.equal(check([a],spec),8)
 for(const fields of [{音檔用途:'試音'},{音檔用途:'聲線參考'},{主體核對:false},{首尾實聽:''},{台詞實長:null},{台詞實長:0}])assert.throws(()=>check([{...a,...fields}],spec),/旁白/)
})
test('混合軌可保留畫面且棄機內音，防獨奏、參考層外露與字幕漏出',()=>{
 const check=require('./軌道.cjs').checkTracks
 const v={軌號:'V1',類別:'影音',應出畫面:true,實出畫面:true,應出聲音:false,實出聲音:false,獨奏:false}
 const t={軌號:'T1',類別:'畫面',應出畫面:true,實出畫面:true}
 const a={軌號:'A1',類別:'聲音',應出聲音:true,實出聲音:true,獨奏:false}
 assert.doesNotThrow(()=>check([v,t,a]))
 assert.doesNotThrow(()=>check(undefined))
 for(const rows of [[],[v,v],[{...a,獨奏:true}],[{...v,實出聲音:true}],[{...t,實出畫面:false}],[{...t,應出畫面:false}],[{...a,實出聲音:'true'}]])assert.throws(()=>check(rows))
})
test('交接要分開查切點間與鏡內移交，不能用同一註解略過兩者',()=>{
 const {audit}=require('./提示詞檢查.cjs')
 const shot=(鏡號,起始持有,結束持有,extra={})=>({鏡號,允許資產:[],實際引用:[],必需:[],禁止:[],提示詞:'看向對方',秒數:3,主運鏡:'固定',持物紀錄:[{道具:'盒1',起始持有,結束持有,...extra}]})
 const a=shot('A','店主','店主')
 const b=shot('B','顧客','店主',{鏡內依據:'雙方接觸後顧客鬆手'})
 assert.equal(audit([a,b]).length,1)
 b.持物紀錄[0].鏡間依據='切前遞出，反打已接'
 assert.deepEqual(audit([a,b]),[])
 delete b.持物紀錄[0].鏡內依據
 assert.match(audit([a,b])[0],/鏡內/)
 assert.match(audit([shot('C','顧客','')])[0],/缺道具/)
})
test('逐句比對分鏡與配音，聽者入鏡及內心獨白不誤配嘴型',()=>{
 const {audit}=require('./提示詞檢查.cjs')
 const r={鏡號:'X',允許資產:[],實際引用:[],必需:[],禁止:[],提示詞:'甲看向乙',主運鏡:'固定',秒數:4}
 const a={句ID:'L1',角色:'甲',分鏡聲音類型:'對白',配音聲音類型:'對白',口型可見:false,角色實際開口:true,安排對嘴:false}
 const check=(...lines)=>audit([{...r,聲畫對照:lines}])
 const b={...a,句ID:'L2',角色:'乙',配音聲音類型:'內心獨白',分鏡聲音類型:'內心獨白',口型可見:true,角色實際開口:false}
 assert.deepEqual(check(a,b),[])
 assert.deepEqual(check({...a,口型可見:true,安排對嘴:true}),[])
 assert.deepEqual(check({...b,分鏡聲音類型:'對白',差異核准:'改版單17'}),[])
 for(const lines of [[],[a,a],[null],[{...a,分鏡聲音類型:'O.S.'}],[{...b,安排對嘴:true}],[{...a,口型可見:true}],[{...a,配音聲音類型:'旁白'}],[{...b,口型可見:'是'}]])assert.ok(check(...lines).length)
})
test('廣告 8 組拆成 16 鏡，鏡數、組次與總長分別核對',()=>{
 const check=require('./時間線.cjs').checkTimeline
 const spec={目標秒數:24,容差秒數:0,核定鏡數:16,各組鏡數:Array(8).fill(2)}
 const shots=Array.from({length:16},(_,i)=>({鏡號:String(i+1),場號:'A',生成段:'1',多人場:false,組次:1+Math.floor(i/2),成片入點:1.5*i,秒數:1.5}))
 assert.equal(check(shots,spec),24)
 assert.throws(()=>check(shots.slice(0,8),spec),/核定鏡數/)
 assert.throws(()=>check(shots,{...spec,各組鏡數:[8]}),/合計/)
 assert.throws(()=>check(shots.map(s=>({...s,組次:1})),spec),/組次/)
 assert.throws(()=>check(shots.map((s,i)=>({...s,成片入點:3*i,秒數:3})),spec),/總長/)
})
test('J 取後鏡聲音起點，L 取前鏡聲音終點，同一畫切可分軌並存',()=>{
 const check=require('./時間線.cjs').checkTimeline
 const spec={目標秒數:8,容差秒數:0}
 const a={鏡號:'1',成片入點:0,秒數:4,場號:'A',生成段:'1',多人場:false}
 const b={...a,鏡號:'2',成片入點:4}
 const j={聲軌:'引擎',類型:'J',聲切秒:3.5,動機:'預告下一場來車'}
 const l={聲軌:'對白',類型:'L',聲切秒:4.2,動機:'尾音留在反應鏡'}
 const run=聲畫切點=>check([a,{...b,聲畫切點}],spec)
 assert.equal(run([j,l,{...l,類型:'同步',聲切秒:4}]),8)
 for(const row of [{...j,類型:'L'},{...l,類型:'J'},{...j,聲切秒:4},{...l,聲切秒:8.1},{...j,動機:''},{...j,聲切秒:-1},null])assert.throws(()=>run([row]))
 assert.throws(()=>check([{...a,聲畫切點:[j]},b],spec),/首鏡/)
})
test('混音按交付版與委託限值驗收，候選結尾換版後退回舊讀數',()=>{
 const check=require('./軌道.cjs').checkMix
 const r={成片版:'V4',量測版:'V4',規格依據:'測試委託',目標LUFS:-18,容差LU:0.5,整體LUFS:-17.5,上限dBTP:-1,真峰dBTP:-1}
 assert.doesNotThrow(()=>check(r))
 assert.doesNotThrow(()=>check(undefined))
 for(const delta of [{量測版:'V3'},{整體LUFS:-18.6},{整體LUFS:-9.8},{真峰dBTP:-0.3},{容差LU:-1},{目標LUFS:null},{規格依據:''}])assert.throws(()=>check({...r,...delta}))
})
test('單一運鏡核對分辨轉向、機身平移與焦距，舊鏡表可省略',()=>{
 const {audit}=require('./提示詞檢查.cjs')
 const run=(主運鏡,運鏡核對)=>audit([{鏡號:'A',允許資產:[],實際引用:[],必需:[],禁止:[],提示詞:'瓶子置於中央',秒數:2,主運鏡,運鏡核對}])
 const pan={起幅:'左',落幅:'中',速度:'勻速',機身位移:'原地',水平轉向:true,焦距改變:false}
 const truck={...pan,機身位移:'橫向',水平轉向:false}
 const zoom={...pan,水平轉向:false,焦距改變:true}
 const dolly={...truck,機身位移:'前後'}
 for(const [k,m] of Object.entries({Pan:pan,Truck:truck,Zoom:zoom,Dolly:dolly})){
  assert.deepEqual(run(k,m),[])
  for(const other of [pan,truck,zoom,dolly,null,{...m,速度:' '}])if(other!==m)assert.ok(run(k,other).length)
 }
 assert.ok(run('Dolly Zoom',zoom).length)
 assert.deepEqual(run('Dolly Zoom'),[])
})
test('固定幀率核算容許小數秒，實拍可略過',()=>{
 const {checkTake}=require('./素材核算.cjs')
 assert.equal(checkTake({核算規格:'固定幀率',幀率:'30',幀數:'45',預計幀數:'45',生成秒數:'1.5'}),1.5)
 assert.equal(checkTake({核算規格:'不適用'}),undefined)
})
test('錯誤幀數、幀率與未知規格不得通過',()=>{
 const {checkTake}=require('./素材核算.cjs')
 const row={核算規格:'固定幀率',幀率:25,幀數:50,預計幀數:50,生成秒數:2}
 for(const x of [{幀率:0},{幀率:24},{幀數:49},{預計幀數:49},{生成秒數:-1},{核算規格:'未知'}])assert.throws(()=>checkTake({...row,...x}))
})
