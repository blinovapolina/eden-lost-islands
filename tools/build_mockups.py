from PIL import Image,ImageDraw,ImageFont,ImageEnhance
from pathlib import Path
import math,random
R=Path(__file__).resolve().parents[1];D=R/'docs/design';A=R/'assets/sprites'; W,H=1280,720
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';BOLD='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';SERIF='/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
def f(n,b=False,serif=False):return ImageFont.truetype(SERIF if serif else BOLD if b else FONT,n)
def label(d,xy,t,n=23,c='#f5ecd0',bold=False,anchor=None,serif=False):d.text(xy,t,font=f(n,bold,serif),fill=c,anchor=anchor)
def panel(d,box,fill='#304638',edge='#c1b480',r=14):d.rounded_rectangle(box,radius=r,fill=fill,outline=edge,width=2)
def button(d,box,t,main=True):panel(d,box,'#758c4e' if main else '#304638','#e1d3a3');label(d,((box[0]+box[2])//2,(box[1]+box[3])//2),t,22,bold=True,anchor='mm')
def bg_art():return Image.open(D/'world-art.jpg').convert('RGB').resize((W,H),Image.Resampling.LANCZOS).convert('RGBA')
def sprite(im,name,x,y,scale=1,anchor=(32,52)):
    s=Image.open(A/(name+'.png')).convert('RGBA');s=s.resize((round(64*scale),round(64*scale)),Image.Resampling.NEAREST); im.alpha_composite(s,(round(x-anchor[0]*scale),round(y-anchor[1]*scale)))
def sky():
    im=Image.new('RGBA',(W,H));d=ImageDraw.Draw(im)
    for y in range(H):
        t=y/H;c=tuple(round(a*(1-t)+b*t) for a,b in zip((148,184,199),(243,224,193)));d.line((0,y,W,y),fill=(*c,255))
    rr=random.Random(27)
    for i in range(24):
        x=rr.randint(-100,W);y=rr.randint(80,H);w=rr.randint(55,220)
        for j in range(3):d.rounded_rectangle((x+j*w//5,y-8*(j%2),x+w-j*w//8,y+22+10*j),radius=10,fill='#e8e4d8')
    return im
# main menu with readable left gradient and existing art
im=bg_art(); overlay=Image.new('RGBA',(W,H)); od=ImageDraw.Draw(overlay)
for x in range(W):od.line((x,0,x,H),fill=(21,43,34,round(235*max(0,1-x/790)**.7)))
im=Image.alpha_composite(im,overlay);d=ImageDraw.Draw(im);label(d,(64,76),'EDEN',98,serif=True);label(d,(69,192),'Lost Islands',24,c='#e1d9a7',bold=True);label(d,(69,259),'Мир ждёт, когда ты вернёшь ему жизнь.',22);button(d,(67,330,385,390),'Начать путешествие');button(d,(67,407,385,465),'Продолжить',False);button(d,(67,482,385,540),'Настройки',False);label(d,(69,662),'Тихое приключение  /  без спешки',19);im.convert('RGB').save(D/'menu.png')
# render a tile island with proper front-to-back drawing and sprite placement
# tile center x,y anchored (32,16), objects foot on diamond center

def island(im,cx,cy,grid,scale=1,theme='grass',objs=None):
    objs=objs or {}; n=len(grid);m=len(grid[0]); mapping={'g':'grass','e':'earth','w':'water','m':'moss_ground','s':'snow','a':'ash','r':'stone_ground'}
    for k in range(n+m-1):
        for r in range(n):
            c=k-r
            if not 0<=c<m or grid[r][c]=='.':continue
            x=cx+(c-r)*32*scale;y=cy+(c+r-(n+m-2)/2)*16*scale
            sprite(im,mapping[grid[r][c]],x,y,scale,(32,16))
            if (r,c) in objs:sprite(im,objs[r,c],x,y+3*scale,scale)
# world map
im=sky();d=ImageDraw.Draw(im);panel(d,(25,22,295,76),'#304638');label(d,(45,49),'←  Путешествие',23,anchor='lm',bold=True); label(d,(W//2,40),'Острова EDEN',34,c='#304638',bold=True,anchor='mm')
places=[(150,490,'Пробуждение','g',True),(375,435,'Забытый лес','m',True),(600,510,'Тихая река','w',False),(780,310,'Пепельные земли','a',False),(1035,410,'Хрустальный край','s',False),(1060,125,'Сердце EDEN','g',False)]
for i in range(len(places)-1):
    x,y,*_=places[i]; xx,yy,*_=places[i+1]
    for j in range(13):
        t=j/13;px=x+(xx-x)*t;py=y+(yy-y)*t;d.ellipse((px-3,py-3,px+3,py+3),fill='#b29c71')
for i,(x,y,name,t,open_) in enumerate(places):
    g=[t*3,t*3,t*3]; objs={(0,0):'ruin' if i==3 else 'pine',(0,2):'oak' if i!=4 else 'pine',(1,1):'portal' if i==5 else 'sprout',(2,1):'rock' if not open_ else 'flower'}
    if i==2:g=['ggw','gww','ggg']
    island(im,x,y,g,1.05,objs=objs);d=ImageDraw.Draw(im);panel(d,(x-105,y+80,x+105,y+120),'#f1e8cc','#a4a682',8);label(d,(x,y+100),name,15,c='#344a3c',bold=True,anchor='mm')
    if i==1:panel(d,(x-73,y+127,x+73,y+159),'#718a4e','#e2d4a0',9);label(d,(x,y+143),'Отправиться',15,bold=True,anchor='mm')
    elif not open_:label(d,(x,y+135),'Закрыт',15,c='#425a50',anchor='mm')
    else:label(d,(x,y+135),'Восстановлен',15,c='#425a50',anchor='mm')
im.convert('RGB').save(D/'world-map.png')
# playable style visual sample, composed directly from assets
im=sky();g=['eeegggg','eergggg','eegggwg','egggmwg','gggmwwg','ggggwgg','ggggggg'];objs={(0,0):'ruin',(0,2):'dead_tree',(0,5):'pine',(1,1):'rock',(1,4):'oak',(1,6):'blossom',(2,2):'dead_tree',(2,4):'mushroom',(2,6):'pine',(3,1):'sprout',(3,3):'spirit_se_0',(3,4):'rabbit_0',(4,1):'pine',(4,3):'flower',(5,2):'mushroom',(5,5):'reed',(6,4):'oak',(6,6):'flower'}
island(im,660,340,g,2.1,objs=objs);d=ImageDraw.Draw(im);panel(d,(25,22,405,104),'#f1e8cc','#8d9474');label(d,(43,40),'Верни жизнь острову',25,c='#324939',bold=True);label(d,(43,75),'Создай дом для кролика',20,c='#52684c');panel(d,(1040,24,1185,78),'#344c3c');sprite(im,'icon_seed',1066,50,.6,(32,32));d=ImageDraw.Draw(im);label(d,(1114,51),'32',23,bold=True,anchor='mm');panel(d,(1200,24,1255,78));sprite(im,'icon_pause',1227,51,.7,(32,32));d=ImageDraw.Draw(im)
icons=['seed','drop','symbiosis','cross','wind','shield','journal']; x0=350
for i,n in enumerate(icons):
    x=x0+i*84; panel(d,(x,624,x+74,698),'#6b7953' if i==0 else '#344b3b','#f4e3a9' if i==0 else '#acb08b',9);sprite(im,'icon_'+n,x+37,655,.9,(32,32));d=ImageDraw.Draw(im);label(d,(x+37,687),str(i+1),14,anchor='mm')
im.convert('RGB').save(D/'sprite-gameplay.png')
# completion art with overlay, no quantitative stats
im=bg_art();shade=Image.new('RGBA',(W,H),(15,30,27,105));im=Image.alpha_composite(im,shade);d=ImageDraw.Draw(im);panel(d,(342,134,938,600),'#31493a','#dfd1a2',20);label(d,(640,196),'Остров ожил!',43,bold=True,anchor='mm',serif=True);label(d,(640,256),'Лес снова стал домом для своих обитателей.',19,anchor='mm');
for i,n in enumerate(['rabbit_0','frog_0','butterfly_0']):sprite(im,n,480+i*160,375,2);d=ImageDraw.Draw(im)
label(d,(640,402),'Портал в следующий мир открыт',22,c='#e5d898',anchor='mm');button(d,(442,454,838,511),'Продолжить путешествие');button(d,(442,524,838,576),'Остаться на острове',False);im.convert('RGB').save(D/'completion.png')
# on-map spells, natural language only
im=Image.open(D/'sprite-gameplay.png').convert('RGBA'); dim=Image.new('RGBA',(W,H),(18,36,26,82));im=Image.alpha_composite(im,dim);d=ImageDraw.Draw(im);panel(d,(280,115,1000,595),'#304638','#d9ce9d',18);label(d,(640,154),'Скрещивание ростков',32,bold=True,anchor='mm');label(d,(640,194),'Выбери два ростка, чтобы объединить их особенности.',19,anchor='mm')
for j,(x,kind) in enumerate([(470,'forest'),(810,'flowers')]):
    panel(d,(x-130,224,x+130,427),'#e9e3c9','#adbb84',12);grid=['ggg','ggg','ggg']; obj={(0,0):'pine',(0,1):'oak',(1,2):'mushroom'} if j==0 else {(0,0):'flower',(1,1):'blossom',(2,1):'flower'};island(im,x,313,grid,.93,objs=obj);d=ImageDraw.Draw(im);label(d,(x,407),'Лесной росток' if j==0 else 'Цветочная поляна',18,c='#344b3b',bold=True,anchor='mm')
label(d,(640,326),'+',40,c='#e0d19f',bold=True,anchor='mm');button(d,(455,466,825,523),'Объединить ростки');label(d,(640,554),'Посмотри, что получится, прежде чем менять остров.',17,anchor='mm');im.convert('RGB').save(D/'crossbreeding.png')
im=Image.open(D/'sprite-gameplay.png').convert('RGBA');d=ImageDraw.Draw(im);# highlight a compact selection on the live island
for x,y in [(660,340),(727,374),(593,374),(660,407)]:d.line([(x-65,y),(x,y-33),(x+65,y),(x,y+33),(x-65,y)],fill='#f9e6a1',width=3)
for i in range(3):sprite(im,'fx_wind_1',660+i*25,355-i*20,2,(32,32))
d=ImageDraw.Draw(im);panel(d,(26,470,310,699),'#304638','#ded0a0',14);label(d,(46,492),'Ветер перемен',24,bold=True);label(d,(46,529),'Пусть природа найдёт',17);label(d,(46,552),'новое сочетание.',17);button(d,(46,586,290,629),'Сильный ветер');button(d,(46,641,290,684),'Мягкий ветер',False);panel(d,(942,475,1255,563),'#f1e8cc','#9a9f7b');label(d,(960,497),'Защити любимые растения',17,c='#344b3b',bold=True);label(d,(960,528),'Выбери их до порыва.',17,c='#52684c');im.convert('RGB').save(D/'wind.png')
