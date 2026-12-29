// One tag selector for statements and screening. The broadest definition comes first.
export const revenueTags=['Revenues','RevenueFromContractWithCustomerExcludingAssessedTax','SalesRevenueNet','RevenueFromContractWithCustomerIncludingAssessedTax']
export const capexTags=['PaymentsToAcquireProductiveAssets','PaymentsToAcquirePropertyPlantAndEquipment']
const span=f=>(Date.parse(f.end)-Date.parse(f.start))/86400000+1
const annual=f=>f.form.startsWith('10-K')&&span(f)>=350&&span(f)<=381
// Returns period -> fact. `basis` names the definition. Never compare or add facts with different bases.
export function selectSeries(gaap,tags){
 const byTag=new Map()
 for(const tag of tags){
  const facts=new Map()
  for(const f of gaap[tag]?.units?.USD||[]){
   if(!/^10-[KQ](?:\/A)?$/.test(f.form)||!Number.isFinite(f.val)||!f.start||!f.end)continue
   const key=f.start+'|'+f.end
   if(!facts.has(key)||facts.get(key).filed<f.filed)facts.set(key,{tag,unit:'USD',start:f.start,end:f.end,filed:f.filed,accn:f.accn,form:f.form,val:f.val})
  }
  if(facts.size)byTag.set(tag,facts)
 }
 const all=[...byTag.values()].flatMap(m=>[...m.values()]),pool=all.some(annual)?all.filter(annual):all
 const latest=pool.map(f=>f.end).sort().at(-1)
 // The anchor is the broadest tag reported for the newest annual period.
 const anchor=[...byTag.keys()].find(tag=>pool.some(f=>f.tag===tag&&f.end===latest))
 if(!anchor)return new Map()
 // Another tag shares that basis only when every period reported on both agrees.
 const linked=tag=>{
  const shared=[...byTag.get(tag)].filter(([key])=>byTag.get(anchor).has(key))
  return tag===anchor||shared.length>0&&shared.every(([key,f])=>Math.abs(f.val-byTag.get(anchor).get(key).val)<=Math.abs(f.val)*1e-6)
 }
 const others=[...byTag.keys()].filter(tag=>tag!==anchor)
 const out=new Map()
 for(const tag of [anchor,...others.filter(linked),...others.filter(t=>!linked(t))])for(const [key,f] of byTag.get(tag)){
  const same=[...out.values()].some(x=>x.tag!==tag&&x.end===f.end&&Math.abs(span(x)-span(f))<=10)
  if(!same)out.set(key,{...f,basis:linked(tag)?anchor:tag})
 }
 return out
}
