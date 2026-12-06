"use strict";
const {getGlobalSnapshot}=require("../../lib/global-markets");
module.exports=async function handler(req,res){
  res.setHeader("Cache-Control","s-maxage=30, stale-while-revalidate=60");
  if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:{code:"METHOD_NOT_ALLOWED",message:"Use GET."}});}
  const category=String(req.query.category||"ALL").toUpperCase();
  const allowed=new Set(["ALL","EQUITY INDICES","FOREX","DIGITAL ASSETS","COMMODITIES"]);
  if(!allowed.has(category))return res.status(400).json({error:{code:"INVALID_CATEGORY",message:"Unsupported market category."}});
  try{return res.status(200).json(await getGlobalSnapshot(category));}
  catch(error){return res.status(Number(error.statusCode)||502).json({error:{code:error.code||"GLOBAL_MARKET_UNAVAILABLE",message:"Global market snapshot is temporarily unavailable."},fetchedAt:new Date().toISOString()});}
};
