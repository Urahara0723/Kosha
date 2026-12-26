class Capture extends AudioWorkletProcessor {
  constructor(){
    super();
    this.frame=new Int16Array(1600);
    this.index=0;
    this.phase=0;
    this.sum=0;
    this.count=0;
  }
  process(inputs){
    // Keep the browser's native audio clock. Average each interval into 16 kHz mono.
    const channels=inputs[0];
    if(!channels?.length)return true;
    for(let i=0;i<channels[0].length;i++){
      let sample=0;
      for(const channel of channels)sample+=channel[i];
      this.sum+=sample/channels.length;
      this.count++;
      this.phase+=16000;
      if(this.phase<sampleRate)continue;
      this.phase-=sampleRate;
      this.frame[this.index++]=Math.max(-32768,Math.min(32767,Math.round(this.sum*32768/this.count)));
      this.sum=0;
      this.count=0;
      if(this.index===this.frame.length){
        this.port.postMessage(this.frame);
        this.index=0;
      }
    }
    return true;
  }
}
registerProcessor('kosha-capture',Capture);
