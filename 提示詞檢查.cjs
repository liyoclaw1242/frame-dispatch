'use strict'
// 同一個 ID 必須在核准清單和實際引用中用相同拼法。只比對顯式資料。
function audit(rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('請提供至少一鏡')
 const issues=[],seen=new Set(),props=new Map()
 for(const r of rows){
  const id=r?.鏡號?.trim()
  if(!id||seen.has(id))throw Error('缺少或重複鏡號')
  seen.add(id)
  const warn=m=>issues.push(id+'　'+m)
  for(const k of ['允許資產','實際引用','必需','禁止']){
   if(!Array.isArray(r[k])||r[k].some(x=>typeof x!=='string'||!x.trim()))throw Error(id+' 欄位有誤 '+k)
  }
  for(const a of r.實際引用)if(!r.允許資產.includes(a))warn('越界資產 '+a)
  for(const term of r.必需)if(r.禁止.includes(term))warn('禁詞衝突 '+term)
  if(r.聲畫對照!==undefined){
   if(!Array.isArray(r.聲畫對照)||!r.聲畫對照.length)warn('聲畫對照不可空白')
   else{
    const lineIds=new Set()
    const filled=x=>typeof x==='string'&&x.trim()
    for(const line of r.聲畫對照){
     if(![line?.句ID,line?.角色,line?.分鏡聲音類型,line?.配音聲音類型].every(filled)){warn('缺句ID、角色或聲音類型');continue}
     const key=line.句ID.trim()
     if(lineIds.has(key))warn(key+' 同鏡句ID重複')
     lineIds.add(key)
     const types=[line.分鏡聲音類型.trim(),line.配音聲音類型.trim()]
     if(types.some(t=>/^O\.?S\.?$/i.test(t)))warn(key+' OS 需展開為明確類型')
     if(types[0]!==types[1]&&!filled(line.差異核准))warn(key+' 聲音類型不同，缺差異核准')
     if([line.口型可見,line.角色實際開口,line.安排對嘴].some(x=>typeof x!=='boolean'))warn(key+' 缺口型決策')
     else if(line.安排對嘴!==(line.口型可見&&line.角色實際開口))warn(key+' 對嘴安排與可見發聲不符')
    }
   }
  }
  if(r.持物紀錄!==undefined){
   if(!Array.isArray(r.持物紀錄))warn('持物紀錄應為陣列')
   else{
    const recorded=new Set()
    const filled=x=>typeof x==='string'&&x.trim()
    for(const prop of r.持物紀錄){
     if(![prop?.道具,prop?.起始持有,prop?.結束持有].every(filled)){warn('缺道具或持有人');continue}
     const name=prop.道具.trim(),start=prop.起始持有.trim(),end=prop.結束持有.trim()
     if(recorded.has(name))warn('同鏡道具重複 '+name)
     recorded.add(name)
     const last=props.get(name)
     if(last&&last.end!==start&&!filled(prop.鏡間依據))warn(last.id+' 至本鏡持有人改變未交代 '+name)
     if(start!==end&&!filled(prop.鏡內依據))warn('鏡內缺交接依據 '+name)
     props.set(name,{id,end})
    }
   }
  }
  if(r.依成圖寫動態詞===true){
   if(!r.實際引用.length||!r.實際引用.every(a=>Object.hasOwn(r.實圖核對??{},a)&&typeof r.實圖核對[a]==='string'&&r.實圖核對[a].trim()))warn('缺逐圖實見紀錄')
  }
  if(!r.提示詞?.trim())warn('提示詞空白')
  else if(/改[為为]|修改成|待填|\{\{[^}]+\}\}|［[^］]+］/.test(r.提示詞))warn('疑似修稿語或未填欄位')
  if(r.運鏡核對!==undefined){
   const m=r.運鏡核對
   const moves=new Map([['pan',['原地',true,false]],['truck',['橫向',false,false]],['zoom',['原地',false,true]],['dolly',['前後',false,false]]])
   const expected=moves.get(String(r.主運鏡).trim().toLowerCase())
   if(!expected)warn('運鏡核對僅用於單一 Pan、Truck、Zoom 或 Dolly，組合鏡另交試拍')
   else {
    for(const [i,k] of ['機身位移','水平轉向','焦距改變'].entries()){
     if(m?.[k]!==expected[i])warn(r.主運鏡+' 請核對'+k)
    }
    for(const k of ['起幅','落幅','速度'])if(typeof m?.[k]!=='string'||!m[k].trim())warn('運鏡核對缺少'+k)
   }
  }
  if(!(Number.isFinite(r.秒數)&&r.秒數>0)||!r.主運鏡?.trim())warn('請補秒數或主運鏡')
 }
 return issues
}
if(require.main===module)try{
 const issues=audit(JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8')))
 console.log(issues.join('\n')||'已登記欄位無衝突，仍需人工試鏡')
 if(issues.length)process.exitCode=1
}catch(e){console.error(e.message);process.exitCode=2}
module.exports={audit}
