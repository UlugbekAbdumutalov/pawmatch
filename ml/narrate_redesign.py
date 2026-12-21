"""Add timed neural narration to the actual PawMatch demonstration footage."""
import asyncio
import json
import math
import re
import subprocess
from pathlib import Path
import wave

import edge_tts
from edit_redesign_demo import CAPTURE, ROOT, FFMPEG, run, score

VOICE = 'en-US-AndrewNeural'
LINES = [
    ('000', 'Imagine sharing your pet’s birthday with a shelter. That’s the idea behind PawMatch.'),
    ('001', 'From the homepage, anyone can make a postcard. Let’s try it with Milo, our example cat.'),
    ('002', 'First, choose the occasion and enter your pet’s details. You can add a photo, which stays on your device.'),
    ('003', 'Now the AI compares Milo’s appearance with the shelter portraits. Here are three suggested matches. I’ll choose Kaya.'),
    ('004', 'Next, review the postcard and add a dedication for Kaya and the other cats at Rain Tree House.'),
    ('005', 'The card is ready, with zero gifts to start. Copy the invitation link and send it to friends.'),
    ('006', 'Here’s what a friend sees. They select twenty ringgit and choose the sardine tin as their stamp.'),
    ('007', 'After reviewing the gift, they confirm. The stamp appears right away. This is a simulation, so no money changes hands.'),
    ('008', 'A second friend opens the same invitation on a phone. They choose ten ringgit and the sunny window. Now there are two stamps.'),
    ('009', 'Back in the host’s account, both gifts are still there: thirty ringgit in total. We can download the finished postcard.'),
    ('010', 'There’s also a transparent fee breakdown. In this example, the estimated remainder is twenty-seven ringgit and ten sen.'),
    ('011', 'We evaluated the visual ranking on held-out queries from historical pet profiles. It scored zero point five eight two, versus zero point four nine six for color matching alone. This measures coat relevance.'),
    ('012', 'The model runs on the visitor’s device, keeping infrastructure needs small. The cost page shows how a hypothetical campaign could work.'),
    ('999', 'That’s PawMatch: a celebration, a shared keepsake, and a new way to discover a shelter. Try the live demo.'),
]


def duration(path):
    result=subprocess.run([FFMPEG,'-hide_banner','-i',str(path)],capture_output=True,text=True)
    match=re.search(r'Duration: (\d+):(\d+):(\d+\.\d+)',result.stderr)
    if not match: raise RuntimeError(f'Cannot read duration of {path}')
    h,m,s=map(float,match.groups())
    return h*3600+m*60+s


async def generate():
    semaphore=asyncio.Semaphore(3)
    async def one(code, text):
        async with semaphore:
            target=CAPTURE/f'narration-{code}.mp3'
            if not target.exists() or target.stat().st_size<1000:
                await edge_tts.Communicate(text,VOICE,rate='-2%',pitch='+0Hz').save(str(target))
            return target
    return await asyncio.gather(*(one(*line) for line in LINES))


def timestamp(seconds):
    ms=round(seconds*1000)
    h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);s,ms=divmod(ms,1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'


def main():
    voices=asyncio.run(generate())
    clips=[]; captions=[]; timeline=[]; time=0
    for i, ((code,text),voice) in enumerate(zip(LINES,voices),1):
        video=CAPTURE/f'{code}.mp4'
        original=duration(video)
        speech=duration(voice)
        length=math.ceil(max(original,speech+0.8)*30)/30
        out=CAPTURE/f'narrated-{code}.mp4'
        # Extend the last natural frame for longer explanations, leaving all genuine actions intact.
        run(['-i',video,'-i',voice,'-filter_complex',
             f'[0:v]tpad=stop_mode=clone:stop_duration={length},trim=duration={length},setpts=PTS-STARTPTS[v];'
             f'[1:a]aresample=44100,aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5:LRA=7,adelay=250:all=1,apad,atrim=duration={length}[a]',
             '-map','[v]','-map','[a]','-t',length,'-c:v','libx264','-preset','veryfast','-crf','19','-threads','4',
             '-c:a','aac','-ar','44100','-b:a','192k','-pix_fmt','yuv420p',out])
        clips.append(out)
        captions.append(f'{i}\n{timestamp(time+.25)} --> {timestamp(time+.25+speech)}\n{text}\n')
        timeline.append({'scene':code,'start':time,'duration':length,'speech':text})
        time+=length
        print(f'{code}: {length:.1f} seconds / {speech:.1f} spoken',flush=True)
    assert time<180, f'Video exceeds competition limit: {time}'
    manifest=CAPTURE/'narrated-concat.txt'
    manifest.write_text(''.join(f"file '{p.resolve().as_posix()}'\n" for p in clips),encoding='utf8')
    score_file=score(time)
    output=ROOT/'docs'/'demo-redesign-narrated.mp4'
    run(['-f','concat','-safe','0','-i',manifest,'-i',score_file,'-filter_complex',
         '[0:a]volume=1[voice];[1:a]volume=0.35[bed];[voice][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]',
         '-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',output])
    (ROOT/'docs'/'demo-redesign-narrated.srt').write_text('\n'.join(captions),encoding='utf8')
    (ROOT/'docs'/'demo-redesign-narration.json').write_text(json.dumps(timeline,indent=2,ensure_ascii=False),encoding='utf8')
    print(f'Finished {output}, {duration(output):.2f} seconds')


if __name__=='__main__':
    main()
