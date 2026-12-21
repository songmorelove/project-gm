import os
from PIL import Image
base="/tmp/gen/out"; dst="/home/user/project-gm/public/network/sim"
for kind,size,q in (("av",(240,240),80),("post",(960,560),74)):
    os.makedirs(f"{dst}/{kind}",exist_ok=True)
    for f in sorted(os.listdir(f"{base}/{kind}")):
        im=Image.open(f"{base}/{kind}/{f}").convert("RGB").resize(size,Image.LANCZOS)
        im.save(f"{dst}/{kind}/{f[:-4]}.webp","WEBP",quality=q,method=4)
print("ok")
