import json, subprocess, os
from pathlib import Path
import imageio_ffmpeg
ROOT=Path(__file__).resolve().parents[1]
directory=Path(os.getenv('PAWMATCH_WORKDIR',str(ROOT/'work')))/'pawmatch-capture'
files=json.loads((directory/'clips.json').read_text())
concat=directory/'concat.txt'
concat.write_text(''.join("file '"+str(Path(f).resolve()).replace('\\','/')+"'\n" for f in files),encoding='utf8')
out=ROOT/'docs/demo-candidate.mp4'
ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
subprocess.run([ffmpeg,'-y','-f','concat','-safe','0','-i',str(concat),'-c:v','libx264','-preset','fast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart','-an',str(out)],check=True)
result=subprocess.run([ffmpeg,'-hide_banner','-i',str(out)],capture_output=True,text=True)
print(result.stderr)
