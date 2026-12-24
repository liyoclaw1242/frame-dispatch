'use strict'
// 各維度獨立，允許有畫面但關閉機內收音。
function checkTracks(rows){
 if(rows===undefined)return
 if(!Array.isArray(rows)||!rows.length)throw Error('軌道清單不可空白')
 const ids=new Set()
 for(const r of rows){
  const id=typeof r?.軌號==='string'&&r.軌號.trim()
  if(!id||ids.has(id))throw Error('軌號空白或重複')
  ids.add(id)
  if(!['畫面','聲音','影音'].includes(r.類別))throw Error(id+' 未指定軌道類別')
  const hasSound=r.類別!=='畫面'
  if(hasSound&&r.獨奏!==false)throw Error(id+' 請確認已關閉獨奏')
  for(const kind of ['畫面','聲音']){
   if(kind!==r.類別&&r.類別!=='影音')continue
   const target=r['應出'+kind],actual=r['實出'+kind]
   if(typeof target!=='boolean'||actual!==target)throw Error(id+' '+kind+'輸出與核定狀態不符')
  }
 }
}
module.exports={checkTracks}

// 只按委託核對最終混音版，素材讀數不作交付限制。
function checkMix(row){
 if(row===undefined)return
 if(!row||!['成片版','量測版','規格依據'].every(k=>typeof row[k]==='string'&&row[k].trim()))throw Error('缺成片、量測版本或規格依據')
 if(row.成片版.trim()!==row.量測版.trim())throw Error('成片換版須重新量測')
 if(!['目標LUFS','容差LU','整體LUFS','上限dBTP','真峰dBTP'].every(k=>Number.isFinite(row[k]))||row.容差LU<0)throw Error('混音核算數值不完整')
 if(Math.abs(row.整體LUFS-row.目標LUFS)>row.容差LU+1e-8)throw Error('成片整體響度超出容差')
 if(row.真峰dBTP>row.上限dBTP)throw Error('成片真峰超出上限')
}
module.exports.checkMix=checkMix
