import json, sys, time, urllib.parse, subprocess, io, hashlib
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw
sys.path.insert(0,'ml')
from acquire import DOGS,ROOT,UA,plain,get
path=ROOT/'public/photos/manifest.json'
entries=json.loads(path.read_text(encoding='utf8'))
titles='|'.join('File:'+s for s in DOGS[2:])
q=urllib.parse.urlencode(dict(action='query',format='json',titles=titles,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=768))
data=json.loads(get('https://commons.wikimedia.org/w/api.php?'+q))
def norm(s):return s.replace('_',' ').lower()
pages={norm(p['title']):p for p in data['query']['pages'].values()}
for i,t in enumerate(DOGS[2:],3):
    ident=f'dog-{i:02}'
    try:
        p=pages[norm('File:'+t)]
        info=p['imageinfo'][0];m=info['extmetadata']; val=lambda k:m.get(k,{}).get('value','')
        if val('License').lower()!='cc0' or val('Restrictions') or not val('Artist'):raise ValueError('license or attribution')
        data=get(info.get('thumburl',info['url']))
        im=ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGB');im.thumbnail((800,800))
        dest=ROOT/'public/photos'/f'{ident}.jpg';im.save(dest,quality=86,optimize=True)
        entries.append(dict(id=ident,species='dog',source=info['descriptionurl'],original=info['url'].split('?')[0],author=plain(val('Artist')),license='CC0',licenseUrl=val('LicenseUrl'),checked='2026-12-20',changes='EXIF orientation, RGB conversion, resized and JPEG encoded; metadata removed',sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),focal=[.5,.5],width=im.width,height=im.height,description=plain(val('ImageDescription'))))
        path.write_text(json.dumps(entries,indent=2,ensure_ascii=False),encoding='utf8')
        print(ident,flush=True)
        time.sleep(1.5)
    except Exception as e: print(ident,e,flush=True)
sheet=Image.new('RGB',(800,((len(entries)+4)//5)*145),'#f6f2e9');d=ImageDraw.Draw(sheet)
for i,a in enumerate(entries):
    im=Image.open(ROOT/'public/photos'/f"{a['id']}.jpg");im.thumbnail((150,120))
    x=i%5*160;y=i//5*145
    sheet.paste(im,(x+(150-im.width)//2,y));d.text((x+8,y+122),a['id'],fill='black')
sheet.save(ROOT/'docs/asset-contact-sheet.jpg')
