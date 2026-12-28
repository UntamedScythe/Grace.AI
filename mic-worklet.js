class GraceAudio extends AudioWorkletProcessor{
 constructor(){super();this.buf=new Float32Array(512);this.offset=0}
 process(inputs){
  const mono=inputs[0]?.[0]
  if(!mono)return true
  for(const x of mono){
   this.buf[this.offset++]=x
   if(this.offset===this.buf.length){
    this.port.postMessage(this.buf);this.offset=0
   }
  }
  return true
 }
}
registerProcessor('grace-capture',GraceAudio)
