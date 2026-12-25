const ort=require('onnxruntime-node')
let model,loading
const vocab=Object.fromEntries(Object.entries(require('./phones/vocab.json')).map(([k,v])=>[v,k]))
module.exports=async bytes=>{
if(!model)model=await (loading??=ort.InferenceSession.create('phones/model_uint8.onnx',{intraOpNumThreads:3,interOpNumThreads:1}))
let n=Math.min(bytes.length>>1,112000)
if(n<3200)return []
let x=new Float32Array(n),avg=0,energy=0
for(let i=0;i<n;i++){x[i]=bytes.readInt16LE(bytes.length-2*n+2*i)/32768;avg+=x[i];energy+=x[i]*x[i]}
avg/=n;let std=Math.sqrt(energy/n-avg*avg+1e-7)
if(std<.002)return []
for(let i=0;i<n;i++)x[i]=(x[i]-avg)/std
let input={input_values:new ort.Tensor('float32',x,[1,n])}
if(model.inputNames.includes('attention_mask'))input.attention_mask=new ort.Tensor('int64',new BigInt64Array(n).fill(1n),[1,n])
let result=(await model.run(input))[model.outputNames[0]]
let width=result.dims[2],a=result.data,prev=-1,out=[]
for(let i=0;i<a.length;i+=width){
let best=0
for(let j=1;j<width;j++)if(a[i+j]>a[i+best])best=j
let score=0
for(let j=0;j<width;j++)score+=Math.exp(a[i+j]-a[i+best])
if(vocab[best]&&!vocab[best].startsWith('<')&&vocab[best]!=='|'){
 const point={time:+(i/width*.02).toFixed(3),sound:vocab[best],weight:+(1/score).toFixed(3)}
 if(best!==prev)out.push(point)
 else if(out.length&&point.weight>out.at(-1).weight)out[out.length-1]=point
}
prev=best
}
return out
}
if(process.send){
module.exports(Buffer.alloc(6400)).catch(()=>{loading=null});process.on('disconnect',()=>process.exit())
process.on('message',async({id,data})=>{try{process.send({id,b:await module.exports(data)})}catch(e){console.error(e.message);process.send({id})}})
}

