'use strict'
function checkTake(row){
 if(!row.核算規格?.trim()||row.核算規格==='不適用')return
 if(row.核算規格!=='固定幀率')throw Error('未知核算規格')
 const fps=Number(row.幀率), frames=Number(row.幀數), seconds=Number(row.生成秒數)
 if(!Number.isFinite(fps)||fps<=0||!Number.isSafeInteger(frames)||frames<=0||!Number.isFinite(seconds)||seconds<=0)throw Error('幀率、幀數或秒數無效')
 if(frames!==Number(row.預計幀數)||frames!==Math.round(fps*seconds))throw Error('預計與實際幀數不符')
 return frames/fps
}
module.exports={checkTake}
