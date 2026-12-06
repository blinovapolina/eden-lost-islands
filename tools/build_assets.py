from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import random, json, math
ROOT=Path(__file__).resolve().parents[1]; A=ROOT/'assets'; D=ROOT/'docs/design'; S=A/'sprites'; S.mkdir(parents=True,exist_ok=True)
N=64; assets={}; meta={}; rng=random.Random(44)
def create(name,kind='object',anchor=(32,52)):
    im=Image.new('RGBA',(64,64)); assets[name]=im; meta[name]={'kind':kind,'anchor':{'x':anchor[0],'y':anchor[1]}}; return im,ImageDraw.Draw(im)
def poly(d,pts,fill,outline=None): d.polygon(pts,fill=fill,outline=outline)
def leaf(d,x,y,rx,ry,c,hi):
    d.ellipse((x-rx,y-ry,x+rx,y+ry),fill=c); d.rectangle((x-rx+2,y-ry+3,x+rx-3,y-ry+4),fill=hi)
def tile(name,top,light,side,shade,typ):
    im,d=create(name,'tile',(32,16)); poly(d,[(0,16),(32,32),(32,46),(0,30)],side);poly(d,[(32,32),(63,16),(63,30),(32,46)],shade);poly(d,[(0,16),(32,0),(63,16),(32,32)],top,light)
    rr=random.Random(name)
    for i in range(90):
        x=rr.randint(2,61); y=rr.randint(1,30)
        if abs(x-32)/32+abs(y-16)/16<.91:
            c=rr.choice([light,top,top,side]); d.line((x,y,x+rr.randint(0,2),y),fill=c)
    for x in range(3,62,7):
        y=31-abs(x-32)//2
        d.line((x,y+3,x,y+rr.randint(5,11)),fill=shade if x<32 else side)
    if typ=='dry':
        for p in [[(13,15),(22,18),(20,22),(28,25)],[(31,7),(33,13),(42,15),(38,21)],[(47,10),(44,13),(51,17)]]: d.line(p,fill='#67534b',width=1)
    if typ=='water':
        for x,y in [(15,15),(29,9),(31,20),(46,15),(28,25)]:d.line((x,y,x+6,y),fill='#a8e1de',width=1)
    if typ=='snow': d.line((20,13,26,13,30,10),fill='#f7f6e8',width=2)
for v in [('earth','#a78a6d','#c5a27e','#7c6556','#564a48','dry'),('grass','#92ae50','#c2d670','#758341','#53623d','grass'),('moss_ground','#789e51','#aed078','#657b43','#45583c','grass'),('water','#438e9f','#70b8b8','#376a80','#294c61','water'),('stone_ground','#97958b','#b8b7a3','#736f68','#54564f','dry'),('ash','#82736e','#a18c79','#65575b','#4a4249','dry'),('snow','#c0d5d8','#e3efdf','#8da6b6','#627e98','snow')]:tile(*v)
def shadow(d,x=32,y=52,w=12): d.ellipse((x-w,y-3,x+w,y+3),fill=(34,55,43,65))
# plants
for name in ['moss','sprout','flower','mushroom','pine','oak','blossom','dead_tree','rock','ruin','reed','ancient_tree','portal']:
    im,d=create(name); shadow(d,w=16 if name in ['oak','blossom','ancient_tree','ruin'] else 12)
    if name=='moss':
        for x,y,r in [(21,48,7),(28,44,8),(37,47,10),(44,50,5)]:leaf(d,x,y,r,5,'#527c43','#9bbd59')
    elif name in ['sprout','flower','reed']:
        for x,y in ([(32,31)] if name=='sprout' else [(22,40),(33,31),(42,39)]):
            d.line((x,52,x,y),fill='#4e7847',width=2); poly(d,[(x,y+8),(x-10,y+2),(x-8,y+9),(x,y+13)],'#75ad50');poly(d,[(x,y+5),(x+10,y-2),(x+9,y+7),(x,y+10)],'#a5c964')
            if name=='flower':
                for dx,dy in [(-3,0),(3,0),(0,-3),(0,3)]:d.rectangle((x+dx-2,y+dy-2,x+dx+2,y+dy+2),fill='#f7c4c0')
                d.rectangle((x-1,y-1,x+1,y+1),fill='#e8a84b')
            if name=='reed':d.rectangle((x-2,y-6,x+2,y+1),fill='#a97f4f')
    elif name=='mushroom':
        for x,y,r in [(23,38,10),(39,32,12),(43,46,6)]:
            d.rectangle((x-2,y,x+2,51),fill='#d6c6a1'); d.rectangle((x,y,x+2,51),fill='#aa967e');d.pieslice((x-r,y-r,x+r,y+r),180,360,fill='#d07351',outline='#864e43');d.line((x-r+2,y-1,x+r-2,y-1),fill='#efb18a');d.rectangle((x-3,y-r+3,x-1,y-r+5),fill='#ffe4b2'); d.point((x+5,y-4),fill='#ffe4b2')
    elif name in ['pine','oak','blossom','ancient_tree','dead_tree']:
        d.line((32,51,32,22),fill='#64493d',width=6);d.line((30,49,30,25),fill='#a27a50',width=2)
        if name=='dead_tree':
            for x,y in [(13,17),(19,30),(45,12),(50,26),(40,35)]:d.line((32,39,x,y),fill='#6b5043',width=3);d.line((x,y,x-2,y-7),fill='#927359',width=1)
        elif name=='pine':
            for y,w in [(28,20),(17,16),(6,11)]:
                poly(d,[(32,y-5),(32-w,y+18),(32,y+22),(32+w,y+18)],'#295d46','#244a3a');poly(d,[(32,y-5),(32-w,y+18),(32,y+13)],'#6a9c5c'); d.line((32-w+4,y+17,32,y+19),fill='#a1b96a')
        else:
            colors={'oak':('#416f45','#6f9c4a','#b3cd65'),'blossom':('#a95f70','#da8d9f','#f4bdbe'),'ancient_tree':('#3c744f','#6da459','#d3db80')}[name]
            for x,y,r in [(20,30,12),(43,29,12),(32,19,15),(19,20,10),(45,17,10),(32,10,9)]:leaf(d,x,y,r,max(6,r-3),colors[0],colors[1])
            rr=random.Random(name)
            for _ in range(65):
                x=rr.randint(10,52);y=rr.randint(5,34)
                if im.getpixel((x,y))[3] and im.getpixel((x,y))[:3] not in [(100,73,61)]:d.rectangle((x,y,x+1,y+1),fill=rr.choice(colors))
            if name=='ancient_tree': d.line((32,47,32,36,37,32,34,27),fill='#ffe69a',width=2); d.rectangle((30,38,34,42),fill='#d9ec9c')
    elif name=='rock':
        poly(d,[(16,50),(12,42),(22,30),(39,28),(51,39),(48,50),(31,54)],'#666e6a','#4c5653');poly(d,[(12,42),(22,30),(39,28),(43,39),(25,43)],'#afb0a1');poly(d,[(25,43),(43,39),(51,39),(48,50),(31,54)],'#858980');d.line((18,42,25,43,31,53),fill='#c7c2ae')
    elif name in ['ruin','portal']:
        for x in [15,43]:
            for y in range(22,51,8):d.rectangle((x,y,x+7,y+6),fill='#a3a79a',outline='#666e63'); d.line((x+1,y+1,x+5,y+1),fill='#d2cbb3')
        for x,y in [(19,17),(26,11),(34,11),(41,17)]:d.rectangle((x,y,x+8,y+8),fill='#b0b1a1',outline='#68726a')
        if name=='portal':d.ellipse((23,20,42,49),fill='#569fa1',outline='#e8eaa8',width=2);d.arc((26,23,39,45),0,290,fill='#c7f2ce',width=2)
        else:d.line((17,27,17,39,20,42),fill='#71944d',width=3)
# protagonist and animals, two-four actual alternate frames
for face in ['se','sw','ne','nw']:
    for frame in range(4):
        name=f'spirit_{face}_{frame}'; im,d=create(name,'character'); y=frame%2; shadow(d,w=10)
        # cloak, face, leaf cap and legs
        d.rectangle((25,45+y,29,51+y),fill='#604c3e');d.rectangle((35,45-y,39,51-y),fill='#604c3e')
        poly(d,[(32,28+y),(20,42+y),(17,47+y),(32,49+y),(47,47+y),(43,38+y)],'#355f43','#284a36');poly(d,[(32,30+y),(24,40+y),(22,46+y),(32,44+y)],'#79a853')
        d.ellipse((19,15+y,45,38+y),fill='#345f40',outline='#294633',width=2);d.ellipse((21,16+y,43,33+y),fill='#86ad4f'); d.arc((21,17+y,43,38+y),190,350,fill='#b4cb6a',width=2)
        if face in ['se','sw']:
            d.ellipse((24,23+y,40,36+y),fill='#f1d8ac',outline='#815d45'); ex=29 if face=='sw' else 33;d.rectangle((ex-4,28+y,ex-3,30+y),fill='#403f36');d.rectangle((ex+3,28+y,ex+4,30+y),fill='#403f36');d.point((ex,33+y),fill='#b47b65')
        else:d.line((32,23+y,32,35+y),fill='#608b49',width=2)
        d.line((32,17+y,34,10+y),fill='#537b40',width=2);poly(d,[(34,12+y),(40,4+y),(49,5+y),(43,11+y)],'#8ebc54','#4e7840');d.line((36,10+y,45,6+y),fill='#d6df83')
        if face in ['sw','nw']:assets[name]=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
for name in ['rabbit','deer','frog','butterfly']:
    for f in range(2):
        im,d=create(f'{name}_{f}','animal'); shadow(d,w=10);b=f*2
        if name=='rabbit':
            d.ellipse((20,36-b,43,51-b),fill='#f3dfc5',outline='#8c7566');d.ellipse((37,29-b,49,42-b),fill='#f7e6cc',outline='#8c7566');d.ellipse((38,15-b,42,32-b),fill='#f6e1ca',outline='#8c7566');d.ellipse((44,18-b,48,32-b),fill='#e8c4b8',outline='#8c7566');d.point((45,34-b),fill='#403b36');d.ellipse((15,38-b,23,45-b),fill='#fbf2da')
        elif name=='deer':
            d.ellipse((14,28,44,43),fill='#b77f54',outline='#72523d');d.rectangle((38,19,46,36),fill='#bb8b60');d.ellipse((40,13,55,24),fill='#cf9e67',outline='#72523d');
            for x in [19,26,35,42]:d.line((x,40,x+(f if x%2 else -f),52),fill='#78573f',width=2)
            for x in [25,31,19]:d.rectangle((x,31,x+1,32),fill='#f8db9c')
            d.line((46,15,44,5,39,2),fill='#795d45',width=2);d.line((50,15,52,5,56,2),fill='#795d45',width=2);d.point((51,18),fill='#403b36')
        elif name=='frog':
            d.ellipse((18,37-b,46,51-b),fill='#78aa55',outline='#416e45');d.ellipse((21,31-b,31,42-b),fill='#99bd6d',outline='#416e45');d.ellipse((34,31-b,44,42-b),fill='#99bd6d',outline='#416e45');d.rectangle((25,33-b,27,36-b),fill='#3d5140');d.rectangle((38,33-b,40,36-b),fill='#3d5140');d.line((28,44-b,37,44-b),fill='#416e45')
        else:
            w=13 if f==0 else 7
            for s in [-1,1]:poly(d,[(32,33),(32+s*w,18),(32+s*(w+3),29),(32+s*6,39),(32+s*w,45),(32,40)],'#ecad69','#996c57')
            d.line((32,27,32,43),fill='#56463d',width=2);d.line((32,28,28,23),fill='#56463d');d.line((32,28,36,23),fill='#56463d')
# ability icons in consistent 64 frame
for name in ['seed','drop','symbiosis','cross','wind','shield','journal','pause','undo']:
    im,d=create('icon_'+name,'icon',(32,32));
    if name=='seed':
        poly(d,[(18,43),(24,30),(40,16),(46,23),(42,39),(30,49)],'#d3aa57','#7c5e39');poly(d,[(23,38),(33,21),(40,19),(37,34),(28,45)],'#f3d37e');d.line((38,23,43,13,49,13),fill='#608d48',width=3)
    elif name=='drop':poly(d,[(32,8),(16,30),(14,40),(20,50),(32,55),(45,50),(50,40),(47,30)],'#4a9fb5','#315d78');poly(d,[(31,14),(20,32),(19,40),(25,46),(25,32)],'#a9e3df')
    elif name=='symbiosis':
        d.rectangle((28,30,35,53),fill='#e3cda9');d.pieslice((10,6,54,49),180,360,fill='#c46a52',outline='#854c43');d.ellipse((22,15,28,21),fill='#f5dfb1');d.ellipse((36,21,42,27),fill='#f5dfb1')
    elif name=='cross':
        d.line((15,49,48,16),fill='#b0d06a',width=5);d.line((15,16,48,49),fill='#6f9d55',width=5)
        for x,y in [(16,15),(48,15),(16,49),(48,49)]:leaf(d,x,y,9,6,'#71994e','#c7d978')
    elif name=='wind':
        for y,w in [(20,27),(32,38),(44,23)]:d.line((10,y,10+w,y),fill='#a6d9d4',width=4);d.arc((10+w-7,y-10,10+w+9,y+5),220,510,fill='#66a9b5',width=3)
    elif name=='shield':poly(d,[(14,15),(32,9),(50,15),(48,38),(32,54),(16,38)],'#638a4d','#d5d49b');d.line((32,17,32,44),fill='#d8d69c',width=3);poly(d,[(32,34),(22,23),(24,36),(32,40),(42,23),(40,36)],'#c3d17a')
    elif name=='journal':
        d.rounded_rectangle((13,12,51,53),radius=3,fill='#a67c50',outline='#624b36',width=2);d.rectangle((20,15,47,48),fill='#e9dcb6');d.line((32,16,32,47),fill='#b39b74',width=2);d.line((25,24,29,24,29,32),fill='#729954',width=2)
    elif name=='pause':
        for x in [21,36]:d.rectangle((x,15,x+7,49),fill='#e5d7af',outline='#9d8b67')
    else: d.arc((15,15,50,50),30,300,fill='#d8e7a7',width=5);poly(d,[(12,17),(27,17),(15,30)],'#d8e7a7')
# simple effect frames
for effect in ['growth','spark','wind']:
    for f in range(4):
        im,d=create(f'fx_{effect}_{f}','effect',(32,32)); rr=random.Random(5)
        if effect=='growth':
            for j in range(8):
                a=math.tau*j/8; rad=5+f*6; x=int(32+rad*math.cos(a));y=int(32+rad*.7*math.sin(a));d.rectangle((x-1,y-1,x+1,y+1),fill=(222,239,153,255-f*45))
        elif effect=='spark':
            for j in range(5):
                x=rr.randint(9,54);y=rr.randint(16,54)-f*3;d.line((x-2,y,x+2,y),fill=(255,231,141,255-f*40));d.line((x,y-2,x,y+2),fill=(255,231,141,255-f*40))
        else:
            for j in range(3):
                y=15+j*13;d.arc((5+f*3,y,43+f*3,y+13),175,340,fill=(147,219,218,230-f*35),width=2)
# atlas fixed cells, individual PNG and manifest
cols=8; names=list(assets); rows=math.ceil(len(names)/cols); atlas=Image.new('RGBA',(cols*64,rows*64))
for i,(name,im) in enumerate(assets.items()):
    x=i%cols*64;y=i//cols*64;atlas.alpha_composite(im,(x,y));im.save(S/(name+'.png')); meta[name].update({'frame':{'x':x,'y':y,'w':64,'h':64},'rotated':False,'trimmed':False,'spriteSourceSize':{'x':0,'y':0,'w':64,'h':64},'sourceSize':{'w':64,'h':64}})
atlas.save(A/'eden-atlas.png')
animations={**{f'spirit_{f}':[f'spirit_{f}_{i}' for i in range(4)] for f in ['se','sw','ne','nw']},**{n:[f'{n}_{i}' for i in range(2)] for n in ['rabbit','deer','frog','butterfly']},**{f'fx_{e}':[f'fx_{e}_{i}' for i in range(4)] for e in ['growth','spark','wind']}}
(A/'eden-atlas.json').write_text(json.dumps({'frames':meta,'animations':animations,'meta':{'image':'eden-atlas.png','size':{'w':atlas.width,'h':atlas.height},'scale':'1','format':'RGBA8888','tileStep':{'x':32,'y':16}}},ensure_ascii=False,indent=2))
# catalog render
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def ft(n,b=False):return ImageFont.truetype(bold if b else font,n)
labels={'earth':'Пустошь','grass':'Трава','moss_ground':'Мшистая земля','water':'Вода','stone_ground':'Каменистая земля','ash':'Пепел','snow':'Снег','moss':'Мох','sprout':'Росток','flower':'Цветы','mushroom':'Грибница','pine':'Ель','oak':'Дерево','blossom':'Цветущее дерево','dead_tree':'Сухое дерево','rock':'Камень','ruin':'Руины','reed':'Камыш','ancient_tree':'Древнее дерево','portal':'Портал','seed':'Семя','drop':'Источник','symbiosis':'Симбиоз','cross':'Скрещивание','wind':'Ветер','shield':'Защита','journal':'Дневник','pause':'Пауза','undo':'Отмена'}
cat=Image.new('RGB',(1400, 1700),'#f4edda');d=ImageDraw.Draw(cat);d.text((55,34),'EDEN  /  Библиотека спрайтов',font=ft(42,True),fill='#2d483b');d.text((57,95),'Cozy Pixel Art  •  64 × 64 px  •  прозрачный фон  •  базовый набор для прототипа',font=ft(23),fill='#657361')
sections=[('01  Местность',names[:7]),('02  Организмы и объекты',names[7:20]),('03  Дух природы и обитатели',[f'spirit_{v}_0' for v in ['se','sw','ne','nw']]+[f'{v}_0' for v in ['rabbit','deer','frog','butterfly']]),('04  Инвентарь и эффекты',[f'icon_{v}' for v in ['seed','drop','symbiosis','cross','wind','shield','journal','pause','undo']]+[f'fx_{v}_2' for v in ['growth','spark','wind']])]
y=145
for title,ls in sections:
    d.text((55,y),title,font=ft(27,True),fill='#2d483b');y+=46
    for i,n in enumerate(ls):
        x=55+(i%7)*185; yy=y+(i//7)*165;d.rounded_rectangle((x,yy,x+168,yy+150),radius=10,fill='#e7e5cd',outline='#c8c9a9',width=1)
        im=assets[n].resize((120,120),Image.Resampling.NEAREST);cat.paste(im,(x+24,yy+2),im);lab=labels.get(n,labels.get(n.removeprefix('icon_'),n.replace('_0','').replace('spirit_','Дух / ').replace('fx_','Эффект / ').replace('_2',''))); sz=16 if len(lab)<18 else 13;d.text((x+84,yy+132),lab,font=ft(sz),fill='#34473a',anchor='mm')
    y+=math.ceil(len(ls)/7)*165+13
cat=cat.crop((0,0,1400,y+25));cat.save(D/'sprite-catalog.png')
print(len(names),atlas.size,cat.size)
