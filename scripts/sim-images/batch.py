import sys, os, json, random
sys.path.insert(0,"/tmp/gen")
import sd
from PIL import Image
R=random.Random(7)
colors=["red","blue","white","yellow","green","orange","navy blue","purple","black","sky blue","maroon","light green"]
bgs=["blurred stadium seats background","blurred green football pitch background","artificial turf field with fence behind, evening","school football field with trees behind","training ground with cones behind","blurred floodlit pitch at night","indoor futsal court background","grass field with mountains behind, morning"]
shots=["head and shoulders portrait","close-up portrait","upper body portrait, arms crossed","upper body portrait holding a football","portrait, slight smile","portrait, serious expression"]
groups=[("Thai boy aged 11",14),("Thai teenage boy aged 15",16),("young Thai man aged 20",30),("Thai man aged 27",26),("Thai man aged 34, short beard",10),("young Thai woman football player aged 21, ponytail",8),("Thai teenage girl football player aged 15, ponytail",4),("young Japanese man aged 24",3),("young Brazilian man aged 25",4),("young Ghanaian man aged 23",3),("Thai man football goalkeeper wearing goalkeeper gloves aged 26",4)]
jobs=[]
i=0
for who,n in groups:
    for k in range(n):
        i+=1
        p=f"realistic photo, {R.choice(shots)} of a {who}, wearing a plain {R.choice(colors)} football jersey with no logo and no text, {R.choice(bgs)}, natural light, sharp focus, DSLR"
        jobs.append(("av",i,who,p,512,512))
scenes=[
 "amateur football match on artificial turf at night in Thailand, floodlights, players running, wide shot",
 "youth football trial, teenage boys in bibs dribbling between orange cones on grass field, coaches watching, sunny afternoon, wide shot",
 "pair of football boots and a ball on green grass, close-up, golden hour",
 "football team huddle seen from behind on a grass pitch, plain jerseys, evening sun",
 "school football field in Thailand with goal posts and trees, students playing football after school, wide shot",
 "university football stadium with running track, players training, wide shot, daytime",
 "small trophy cup on a bench beside a football, celebration, shallow depth of field",
 "kids football academy training, children in colorful bibs practicing passing, coach with whistle, sunny morning, wide shot",
 "futsal match indoors, players in plain jerseys, wooden court, action shot from distance",
 "goalkeeper diving to save a ball on grass pitch, action photo, distant",
 "rural Thai football field with rice paddies behind, local tournament, spectators under tents, wide shot",
 "football player tying boot laces on artificial turf, close-up of hands and boots",
 "team photo seen from distance, amateur football team posing on grass pitch, plain jerseys, sunset",
 "football training cones and balls on a pitch at sunrise, no people",
 "football match in rain on grass pitch, players from distance, dramatic light",
 "football player stretching before training on artificial turf, evening, wide shot",
 "crowd of local fans under tents watching an amateur football tournament in Thailand, wide shot",
 "coach drawing tactics on a whiteboard beside a football pitch, close-up of whiteboard",
 "ball hitting the back of the net, close-up of goal net, stadium lights",
 "young players running sprint drills on grass field, wide shot, morning light",
 "night football on small 7-a-side artificial pitch in Bangkok city, buildings behind, wide shot",
 "medals hanging on a fence beside football field, close-up",
 "football bag, water bottle and boots in a changing room, close-up",
 "header duel in amateur football match, two players jumping, action photo from distance",
]
for j,s in enumerate(scenes):
    for v in range(2):
        jobs.append(("post",j*2+v+1,s,f"realistic photo, {s}, plain jerseys with no logo, natural colors, DSLR",768,448))
meta=[]
for kind,idx,who,prompt,w,h in jobs:
    out=f"/tmp/gen/out/{kind}/{idx:03d}.png"
    meta.append({"kind":kind,"i":idx,"who":who})
    if os.path.exists(out): continue
    sd.gen(prompt,w,h,1000*(kind=="post")+idx,out)
    print(kind,idx,flush=True)
json.dump(meta,open("/tmp/gen/out/meta.json","w"),ensure_ascii=False)
print("DONE")
