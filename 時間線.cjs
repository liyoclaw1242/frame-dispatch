'use strict'
// 秒數指剪定後的主畫面占時。疊化或聲音跨鏡不重複計時。
function checkTimeline(shots, spec) {
 if(spec===undefined)return // 既有工作包
 const number=x=>Number.isFinite(x)&&x>=0
 const filled=x=>typeof x==='string'&&x.trim()
 const eps=1e-7
 if(!spec||!number(spec.目標秒數)||!spec.目標秒數||!number(spec.容差秒數))throw Error('請按委託填目標秒數與容差秒數')
 if(spec.核定鏡數!==undefined&&(!Number.isSafeInteger(spec.核定鏡數)||spec.核定鏡數<1||shots.length!==spec.核定鏡數))throw Error('實際剪定鏡數與核定鏡數不符')
 if(spec.各組鏡數!==undefined){
  const groups=spec.各組鏡數
  if(!Array.isArray(groups)||!groups.length||!groups.every(n=>Number.isSafeInteger(n)&&n>0)||groups.reduce((a,b)=>a+b,0)!==shots.length)throw Error('各組鏡數合計與剪定鏡數不符')
  let i=0
  groups.forEach((n,g)=>{
   for(let k=0;k<n;k++,i++)if(shots[i].組次!==g+1)throw Error(shots[i].鏡號+' 組次與核定分組不符')
  })
 }
 let end=0,prev
 for(const s of shots){
  const fail=m=>{throw Error(s.鏡號+' '+m)}
  if(!number(s.成片入點)||!number(s.秒數)||s.秒數<=0)fail('缺成片入點或有效秒數')
  if(Math.abs(s.成片入點-end)>eps)fail(s.成片入點>end?'畫面缺口':'主畫面重疊')
  end=s.成片入點+s.秒數
  if(s.旁白檔!=null){
   if(!filled(s.旁白檔)||s.音檔用途!=='正片'||!filled(s.首尾實聽)||s.主體核對!==true)fail('旁白須為核對首尾與主體的正片')
   if(!number(s.台詞實長)||!s.台詞實長)fail('缺旁白實長')
  }
  if(s.台詞實長!=null){
   const span=s.跨鏡可用秒數??s.秒數
   if(!number(span)||!number(s.台詞實長)||s.台詞實長>span+eps)fail('台詞超出可用時間或未填實長')
   if(span>s.秒數&&!filled(s.跨鏡依據))fail('聲音跨鏡缺依據')
  }
  if(!filled(s.場號)||!filled(s.生成段)||typeof s.多人場!=='boolean')fail('請標明場號、生成段與是否多人場')
  if(prev&&prev.場號===s.場號&&prev.生成段!==s.生成段&&(prev.多人場||s.多人場)){
   if(!filled(s.承接圖版)||!filled(s.站位核對)||!filled(s.交接依據))fail('同場多人跨段缺承接圖版、站位核對或交接依據')
  }
  prev=s
 }
 for(const s of shots){
  if(s.聲畫切點!==undefined){
   const fail=m=>{throw Error(s.鏡號+' '+m)}
   if(s===shots[0])fail('首鏡沒有前一鏡切點')
   if(!Array.isArray(s.聲畫切點)||!s.聲畫切點.length)fail('缺聲畫切點')
   for(const cue of s.聲畫切點){
    if(!filled(cue?.聲軌)||!filled(cue?.動機)||!number(cue?.聲切秒)||cue.聲切秒>end+eps)fail('聲軌、動機或聲切秒有誤')
    const delta=cue.聲切秒-s.成片入點
    const type=delta < -eps?'J':delta>eps?'L':'同步'
    if(cue.類型!==type)fail(cue.聲軌+' 聲切時間應對應 '+type)
   }
  }
  if(s.跨鏡可用秒數!=null){
   if(s.台詞實長==null)throw Error(s.鏡號+' 跨鏡缺台詞實長')
   if(s.成片入點+s.跨鏡可用秒數>end+eps)throw Error(s.鏡號+' 跨鏡超出片尾')
  }
 }
 if(Math.abs(end-spec.目標秒數)>spec.容差秒數+eps)throw Error('剪定總長 '+end+' 秒超出委託容差')
 return end
}
module.exports={checkTimeline}
