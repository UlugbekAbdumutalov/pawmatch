"""Make a branded 16:9 screening video from the real PawMatch capture.

The score is composed locally from a handful of soft instrumental tones.
All explanatory text is rendered alongside the footage for silent viewing.
"""
import json
import math
import os
import subprocess
import wave
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
CAPTURE = Path(os.environ.get('PAWMATCH_WORKDIR', ROOT / 'work')) / 'pawmatch-redesign-capture'
OUT = ROOT / 'docs' / 'demo-redesign.mp4'
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SIZE = (1920, 1080)
FONTS = Path(os.environ.get('WINDIR', 'C:/Windows')) / 'Fonts'
WHITE, LAVENDER, PEACH = '#f9efff', '#dfc7ff', '#ffc9b8'

CHAPTERS = {
    'home': ('THE IDEA', 'Celebrate a pet. Help a shelter.', 'A birthday or adoption-day postcard becomes a shared experience for friends.'),
    'photo': ('01  /  YOUR PET', 'Start with a photo.', 'Try Milo or add your own pet. The photograph stays on your device.'),
    'match': ('02  /  MATCH', 'Find familiar faces.', 'An on-device visual model suggests three shelter pets. You choose who to celebrate.'),
    'review': ('03  /  CREATE', 'Make it personal.', 'Choose Kaya and dedicate the card to the shared cat care fund.'),
    'invite': ('04  /  INVITE', 'One link for everyone.', 'The host creates a card with zero gifts, then shares its invitation.'),
    'guest': ('05  /  GUEST ONE', 'Give a little. Leave a stamp.', 'A friend opens the link and selects a simulated RM20 gift and the sardine tin.'),
    'confirm': ('05  /  GUEST ONE', 'A stamp arrives.', 'The confirmation adds one stamp and RM20 in simulated gifts.'),
    'mobile': ('06  /  GUEST TWO', 'Another friend. Another stamp.', 'A separate guest on mobile adds RM10 and the sunny-window stamp. Together, that’s RM30.'),
    'keepsake': ('07  /  THE KEEPSAKE', 'Two stamps. RM30.', 'Back in the host’s original session, both gifts persist. Save the actual 1800 × 1200 postcard.'),
    'fees': ('TRANSPARENCY', 'Every ringgit accounted for.', 'RM30 simulated gross. RM2.90 illustrative fees. RM27.10 estimated remainder. RM0 transferred.'),
    'methods': ('MODEL EVALUATION', '0.582 vs 0.496', '10,562 historical profiles. Held-out nDCG@3: visual vs. color baseline. Coat relevance is a proxy, not evidence of giving.'),
    'costs': ('VIABILITY', 'Small model. Simple costs.', 'Matching runs on the visitor’s device. Illustrative month: RM800 gross, RM736 before hosting and reversals.'),
}


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


def run(args):
    subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', *map(str, args)], check=True)


def wrapped(draw, text, x, y, width, typeface, color, leading):
    row = ''
    for word in text.split():
        attempt = f'{row} {word}'.strip()
        if row and draw.textlength(attempt,font=typeface)>width:
            draw.text((x,y),row,font=typeface,fill=color)
            y += leading
            row = word
        else:
            row = attempt
    if row:
        draw.text((x,y),row,font=typeface,fill=color)
    return y + leading


def background():
    w,h=SIZE
    y,x=np.mgrid[0:h,0:w]
    glow=np.exp(-(((x-240)/1600)**2+((y-920)/850)**2))*0.85
    start=np.array([40,22,62]);end=np.array([99,58,146])
    return Image.fromarray(np.uint8(start+(end-start)*glow[...,None]),'RGB')


def paw(draw, x, y, size, color):
    for cx,cy,rx,ry in [(0.18,0.39,.11,.15),(.40,.17,.11,.15),(.65,.18,.11,.15),(.83,.39,.11,.15)]:
        draw.ellipse((x+(cx-rx)*size,y+(cy-ry)*size,x+(cx+rx)*size,y+(cy+ry)*size),fill=color)
    draw.ellipse((x+.23*size,y+.43*size,x+.77*size,y+.88*size),fill=color)


def chrome(draw, label):
    paw(draw,55,34,39,PEACH)
    draw.text((108,30),'PawMatch',font=font('georgiab.ttf',35),fill=WHITE)
    draw.text((316,42),'THE BIRTHDAY POST',font=font('segoeuib.ttf',18),fill=LAVENDER)
    draw.text((1860,40),label,font=font('segoeuib.ttf',22),fill=LAVENDER,anchor='ra')
    draw.line((54,91,1866,91), fill='#a481ca',width=1)
    draw.text((55,1030),'COMPETITION DEMO  •  ALL GIFTS SIMULATED  •  NO FUNDS TRANSFERRED',font=font('segoeuib.ttf',20),fill=LAVENDER)


def chapter(scene, index, count):
    name=scene['name']
    label,title,body=CHAPTERS[name]
    img=background(); draw=ImageDraw.Draw(img)
    chrome(draw, 'PETFINDER.MY  /  AI FUR GOOD')
    if scene['mobile']:
        x,y,w,h=1158,125,390,844
        draw.rounded_rectangle((x-16,y-16,x+w+16,y+h+16),radius=33,fill='#201037',outline='#c6a5ee',width=3)
        tx,ty,tw=108,245,890
        heading,body_font=font('georgia.ttf',82),font('segoeui.ttf',37)
        leading,body_leading=97,49
        paw(draw,1720,824,100,'#725094')
    else:
        x,y,w,h=54,112,1376,860
        draw.rounded_rectangle((x-3,y-3,x+w+3,y+h+3),radius=5,fill='#ae89df')
        tx,ty,tw=1482,200,386
        heading,body_font=font('georgia.ttf',52),font('segoeui.ttf',29)
        leading,body_leading=62,40
    draw.text((tx,ty),label,font=font('segoeuib.ttf',23),fill=PEACH)
    yy=wrapped(draw,title,tx,ty+63,tw,heading,WHITE,leading)
    draw.rounded_rectangle((tx,yy+24,tx+80,yy+30),radius=3,fill=PEACH)
    wrapped(draw,body,tx,yy+58,tw,body_font,LAVENDER,body_leading)
    for i in range(count):
        offset=tx+i*29
        draw.rounded_rectangle((offset,934,offset+21,940),radius=3,fill=PEACH if i<=index else '#73569a')
    matte=CAPTURE/f'matte-{name}.png'; img.save(matte)
    return matte,(x,y,w,h)


def slate(final=False):
    img=background(); draw=ImageDraw.Draw(img)
    chrome(draw,'PETFINDER.MY  /  AI FUR GOOD')
    cover=Image.open(CAPTURE/'postcard.png').convert('RGB')
    cover.thumbnail((1010,700),Image.Resampling.LANCZOS)
    x,y=825, (1080-cover.height)//2
    draw.rounded_rectangle((x-18,y-18,x+cover.width+18,y+cover.height+18),radius=24,fill='#d7b9f8')
    img.paste(cover,(x,y))
    draw=ImageDraw.Draw(img)
    draw.text((96,205),'THE BIRTHDAY POST',font=font('segoeuib.ttf',25),fill=PEACH)
    headline='One birthday.\nOne shared card.' if not final else 'A little kindness,\none stamp at a time.'
    yy=225
    for line in headline.splitlines():
        yy=wrapped(draw,line,96,yy+30,690,font('georgia.ttf',77),WHITE,91)
    text='Celebrations can connect friends with a shelter care fund.' if not final else 'Try making your own card in the public PawMatch demo.'
    wrapped(draw,text,96,yy+54,640,font('segoeui.ttf',35),LAVENDER,47)
    if final:
        draw.text((96,875),'pawmatch-competition.pawmatch-birthday-post.workers.dev',font=font('segoeuib.ttf',23),fill=PEACH)
    else:
        draw.text((96,875),'A working prototype for AI Fur Good',font=font('segoeuib.ttf',25),fill=PEACH)
    file=CAPTURE/('closing.png' if final else 'opening.png'); img.save(file)
    return file


def visual_clip(image, output, duration):
    run(['-loop','1','-framerate','30','-i',image,'-t',duration,'-vf','format=yuv420p,fade=t=in:d=0.4',
         '-c:v','libx264','-preset','veryfast','-crf','19','-threads','4','-an',output])


def score(duration):
    """Warm marimba-like notes and a held harmony, below the screen narrative."""
    rate=44100; n=math.ceil(duration*rate)
    audio=np.zeros((n,2),np.float32)
    beat=60/88
    chords=[(48,55,60,64,67),(45,52,57,60,64),(41,48,53,57,60),(43,50,55,59,62)]
    def note(start,midi,length,volume,pan,pad=False):
        pos=int(start*rate); size=min(int(length*rate),n-pos)
        if size<=0:return
        t=np.arange(size,dtype=np.float32)/rate
        f=440*2**((midi-69)/12)
        if pad:
            env=np.minimum(t/.35,1)*np.minimum((length-t)/.55,1)
            tone=np.sin(2*np.pi*f*t)+.12*np.sin(2*np.pi*f*2.003*t)
        else:
            env=(1-np.exp(-t*54))*np.exp(-t*3.6)*np.minimum((length-t)/.1,1)
            tone=np.sin(2*np.pi*f*t)+.22*np.sin(2*np.pi*f*2.01*t)+.07*np.sin(2*np.pi*f*3.01*t)
        value=volume*env*tone
        audio[pos:pos+size,0]+=value*math.sqrt((1-pan)/2)
        audio[pos:pos+size,1]+=value*math.sqrt((1+pan)/2)
    pattern=[2,3,4,3,2,4,3,2]
    for measure in range(math.ceil(duration/(beat*4))):
        chord=chords[measure%len(chords)]; start=measure*beat*4
        for j in (0,1,2): note(start,chord[j],beat*4.3,.017,(j-1)*.35,True)
        note(start,chord[0],beat*2.5,.052,-.15)
        for i,j in enumerate(pattern):
            note(start+i*beat/2,chord[j]+12,beat*1.3,.028 if i%2 else .041,(-1)**i*.3)
    fade=np.minimum(np.arange(n)/rate/1.5,1)*np.minimum((n-np.arange(n))/rate/2.4,1)
    audio*=fade[:,None]
    file=CAPTURE/'original-score.wav'
    with wave.open(str(file),'wb') as out:
        out.setnchannels(2);out.setsampwidth(2);out.setframerate(rate)
        out.writeframes(np.int16(np.clip(audio,-1,1)*32767).tobytes())
    return file


def main():
    scenes=json.loads((CAPTURE/'scenes.json').read_text())
    assert [s['name'] for s in scenes]==list(CHAPTERS), 'Incomplete chapter capture'
    intro=CAPTURE/'000.mp4'; visual_clip(slate(),intro,5.5)
    clips=[intro]; duration=5.5
    for i,scene in enumerate(scenes):
        matte,(x,y,w,h)=chapter(scene,i,len(scenes))
        start=max(0,scene['start']-.20)
        length=scene['end']-scene['start']
        output=CAPTURE/f'{i+1:03}.mp4'
        run(['-loop','1','-framerate','30','-i',matte,'-ss',f'{start:.3f}','-i',scene['file'],
             '-filter_complex',f'[1:v]fps=30,scale={w}:{h}:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=1[screen];[0:v][screen]overlay={x}:{y}:shortest=0,format=yuv420p[v]',
             '-map','[v]','-t',f'{length:.3f}','-an','-c:v','libx264','-preset','veryfast','-crf','19','-threads','4',output])
        clips.append(output); duration+=length
        print(f"Edited {scene['name']}: {length:.1f}s",flush=True)
    end=CAPTURE/'999.mp4'; visual_clip(slate(True),end,6)
    clips.append(end);duration+=6
    assert duration<180, f'Demo is {duration:.2f}s, over the competition limit'
    manifest=CAPTURE/'edited-concat.txt'
    manifest.write_text(''.join(f"file '{p.resolve().as_posix()}'\n" for p in clips),encoding='utf8')
    run(['-f','concat','-safe','0','-i',manifest,'-i',score(duration),'-c:v','copy','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',OUT])
    print(f'{OUT} — estimated duration {duration:.2f}s')


if __name__=='__main__':
    main()
