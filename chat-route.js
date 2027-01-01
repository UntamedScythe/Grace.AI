// Shared by the dashboard and server. Only complete social phrases may skip research.
function chatIntent(question){
 const text=String(question).trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?,…]+$/,'')
 if(/^(?:hi|hey|hello|hiya|yo|good (?:morning|afternoon|evening))(?:,? (?:there|grace))?$/.test(text))
  return {answer:'Hey! What’s on your mind?'}
 if(/^(?:hey grace,? )?(?:are you there|can you hear me|are you listening)$/.test(text))
  return {answer:'I’m here. What would you like to ask?'}
 if(/^(?:(?:ok|okay|great|perfect|nice|cool|got it|good|alright)[,.!]? )?(?:thanks|thank you|thx|ty|thanks a lot|thanks so much|many thanks)(?:,? grace)?$/.test(text))
  return {answer:'You’re welcome!'}
 if(/^(?:ok|okay|k|great|perfect|nice|cool|got it|understood|makes sense|alright|sounds good)(?:,? grace)?$/.test(text))
  return {answer:'Good. What would you like to check next?'}
 if(/^(?:hi|hey|hello)?(?:,? grace)?(?:[,!]? )?(?:how are you(?: doing)?(?: today)?|how’s it going|how's it going|tell me a joke|tell me a fun fact|who are you|what can you do)$/.test(text))
  return {casual:true}
 return null
}
if(typeof module!=='undefined')module.exports=chatIntent
