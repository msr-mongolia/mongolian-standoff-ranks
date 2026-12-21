from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, random
F='/usr/share/fonts/opentype/inter/'
def f(n,s): return ImageFont.truetype(F+n,s)
W,H=1080,1350
def bg(accent):
    im=Image.new('RGB',(W,H),(9,11,15));d=ImageDraw.Draw(im)
    g=Image.new('RGB',(W,H),(9,11,15));gd=ImageDraw.Draw(g)
    gd.ellipse((-200,-300,900,700),fill=tuple(int(c*.35) for c in accent))
    gd.ellipse((500,800,1500,1700),fill=tuple(int(c*.22) for c in accent))
    g=g.filter(ImageFilter.GaussianBlur(160));im=Image.blend(im,g,1)
    d=ImageDraw.Draw(im)
    for x in range(-H,W,54): d.line((x,H,x+H,0),fill=(255,255,255,0) if False else (20,24,31),width=2)
    return im
def center(d,t,font,y,fill,x=W//2,anchor='mm'): d.text((x,y),t,font=font,fill=fill,anchor=anchor)
def pill(d,xy,t,font,fill,tc,r=999):
    d.rounded_rectangle(xy,radius=r,fill=fill);center(d,t,font,(xy[1]+xy[3])//2,tc,x=(xy[0]+xy[2])//2)
G=(74,225,180)
# ---- Poster 1: VIP free agent player card template
acc=(255,196,60)
im=bg(acc);d=ImageDraw.Draw(im)
d.rounded_rectangle((60,60,W-60,H-60),radius=36,outline=(255,255,255,40) if False else (45,52,64),width=2)
pill(d,(90,96,330,150),'MSR MONGOLIA',f('Inter-Bold.otf',24),(30,36,46),(190,200,215))
pill(d,(W-330,96,W-90,150),'👑 PLAYER VIP'.replace('👑','★'),f('Inter-Bold.otf',24),acc,(20,16,4))
center(d,'FREE AGENT',f('Inter-ExtraBold.otf',150),300,(245,247,250))
center(d,'Баг хайж байна',f('Inter-Bold.otf',46),400,acc)
# avatar with custom frame
cx,cy,R=W//2,660,170
for i,rr in enumerate(range(R+34,R+6,-4)):
    d.ellipse((cx-rr,cy-rr,cx+rr,cy+rr),outline=tuple(int(c*(1-i*.07)) for c in acc),width=4)
d.ellipse((cx-R,cy-R,cx+R,cy+R),fill=(28,34,44),outline=(70,80,96),width=3)
d.ellipse((cx-60,cy-95,cx+60,cy+25),fill=(52,60,74));d.pieslice((cx-115,cy+20,cx+115,cy+250),180,360,fill=(52,60,74))
center(d,'NICKNAME',f('Inter-ExtraBold.otf',84),935,(255,255,255))
center(d,'Game ID  ·  000000000',f('Inter-Bold.otf',36),1000,(150,162,180))
for i,(t) in enumerate(['ROLE','ELO','ХОТ']):
    x0=130+i*290;d.rounded_rectangle((x0,1060,x0+250,1150),radius=20,fill=(24,29,38),outline=(52,60,74),width=2)
    center(d,t,f('Inter-Bold.otf',24),1085,(120,132,150),x=x0+125);center(d,'—',f('Inter-ExtraBold.otf',34),1127,(235,238,244),x=x0+125)
d.rounded_rectangle((130,1190,W-130,1260),radius=35,fill=acc)
center(d,'DM  ·  msrmongolia.com',f('Inter-ExtraBold.otf',34),1225,(20,16,4))
im.save('fa_vip_card.png')
# ---- Poster 2: general free agent announcement
im=bg(G);d=ImageDraw.Draw(im)
d.rounded_rectangle((60,60,W-60,H-60),radius=36,outline=(45,52,64),width=2)
pill(d,(90,96,330,150),'MSR MONGOLIA',f('Inter-Bold.otf',24),(30,36,46),(190,200,215))
center(d,'FREE AGENT',f('Inter-ExtraBold.otf',146),330,(245,247,250))
center(d,'Тоглогч, баг хоёр бие биенээ олно',f('Inter-Bold.otf',44),440,G)
steps=[('1','Free agent болж бүртгүүл','Discord дээр форм бөглө'),('2','Профайл, ID, роль','Баг чамайг сайтаас харна'),('3','Багтаа нэгдэ','Ростер дээр нэмүүлнэ')]
for i,(n,t,s) in enumerate(steps):
    y=560+i*190;d.rounded_rectangle((110,y,W-110,y+150),radius=28,fill=(20,25,33),outline=(46,54,68),width=2)
    d.ellipse((140,y+28,234,y+122),fill=G);center(d,n,f('Inter-ExtraBold.otf',56),y+77,(6,24,18),x=187)
    d.text((270,y+52),t,font=f('Inter-ExtraBold.otf',44),fill=(245,247,250),anchor='lm');d.text((270,y+104),s,font=f('Inter-Bold.otf',30),fill=(140,152,170),anchor='lm')
d.rounded_rectangle((110,1150,W-110,1225,),radius=38,outline=(255,196,60),width=3)
center(d,'★ Player VIP: зараа тогтоож, өөрийн дизайнаа аваарай',f('Inter-Bold.otf',27),1188,(255,204,90))
center(d,'msrmongolia.com',f('Inter-Bold.otf',28),1262,(120,132,150))
im.save('fa_announce.png');print('ok')
