import sys, json, numpy as np, onnxruntime as ort
from transformers import CLIPTokenizer
from PIL import Image
M="/tmp/sdt"
so=ort.SessionOptions(); so.intra_op_num_threads=4
tok=CLIPTokenizer.from_pretrained(M+"/tokenizer")
te=ort.InferenceSession(M+"/text_encoder/model.onnx",so,providers=["CPUExecutionProvider"])
un=ort.InferenceSession(M+"/unet/model.onnx",so,providers=["CPUExecutionProvider"])
vd=ort.InferenceSession(M+"/vae_decoder/model.onnx",so,providers=["CPUExecutionProvider"])
def io(s): return [(i.name,i.type,i.shape) for i in s.get_inputs()]
if __name__=="__main__" and len(sys.argv)>1 and sys.argv[1]=="info":
    print(io(te),io(un),io(vd)); sys.exit()
# euler discrete sigmas (scaled_linear betas)
betas=np.linspace(0.00085**0.5,0.012**0.5,1000,dtype=np.float64)**2
ac=np.cumprod(1-betas); sig=((1-ac)/ac)**0.5
def gen(prompt,w,h,seed,out,steps=1):
    ids=tok(prompt,padding="max_length",max_length=77,truncation=True,return_tensors="np").input_ids.astype(np.int64)
    emb=te.run(None,{te.get_inputs()[0].name:ids})[0]
    rng=np.random.default_rng(seed)
    ts=np.linspace(999,0,steps+1)[:-1].round().astype(int) if steps>1 else np.array([999])
    sigmas=list(sig[ts])+[0.0]
    x=rng.standard_normal((1,4,h//8,w//8)).astype(np.float32)*sigmas[0]
    for i,t in enumerate(ts):
        s=sigmas[i]; xin=(x/np.sqrt(s*s+1)).astype(np.float32)
        feed={un.get_inputs()[0].name:xin,un.get_inputs()[1].name:np.array(float(t),dtype=np.float32),un.get_inputs()[2].name:emb.astype(np.float32)}
        eps=un.run(None,feed)[0]
        x0=x-s*eps
        x = x0 if sigmas[i+1]==0 else x0+ sigmas[i+1]*rng.standard_normal(x.shape).astype(np.float32)
    img=vd.run(None,{vd.get_inputs()[0].name:(x0/0.18215).astype(np.float32)})[0][0]
    img=((np.clip(img,-1,1)+1)*127.5).round().astype(np.uint8).transpose(1,2,0)
    Image.fromarray(img).save(out)
