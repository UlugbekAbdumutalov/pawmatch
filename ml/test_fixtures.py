"""Create local ephemeral edge-case photo files from approved public images."""
from pathlib import Path
import os
from PIL import Image,ImageEnhance
root=Path(__file__).resolve().parents[1]
dest=Path(os.getenv('PAWMATCH_WORKDIR',str(root/'work')))/'pawmatch-fixtures';dest.mkdir(parents=True,exist_ok=True)
im=Image.open(root/'public/photos/cat-04.jpg').convert('RGB')
exif=Image.Exif();exif[274]=6;exif[270]='synthetic private metadata marker'
im.rotate(90,expand=True).save(dest/'rotated.jpg',exif=exif)
ImageEnhance.Brightness(im).enhance(.25).save(dest/'low-light.jpg')
im.save(dest/'still.webp')
im.save(dest/'animated.webp',save_all=True,append_images=[im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)],duration=200,loop=0)
Image.new('RGB',(224,224),'#bba58d').save(dest/'blank.png')
