"""Fetch only Commons-listed CC0 assets; store local metadata-free derivatives."""
import concurrent.futures, hashlib, html, json, re, time, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageOps
ROOT=Path(__file__).resolve().parents[1]
CATS=['Orange_Tabby,_Staring.jpg','Orange_tabby_cat_closeup.jpg','A_tuxedo_cat_looking_at_the_window.jpg','Tuxedo_cat,_front_view.png','White_kitten_2.jpg','Gray-Brown_Tabby_Cat.jpg','Fat_Gray_Tabby_Cat.jpg','Cute_gray_cat_sitting_in_bed.jpg','BOMBAY_CAT.jpg','BAPhoto-Portrait.jpg','Domesticcalicocat.jpg','Calico_Cat_Asleep.jpg','Cat_portrait_(17236370444).jpg','White_cat_(2992888616).jpg']
DOGS=['Dog_looking_into_camera_(20897835243).jpg','Pies_"Pogo".jpg','Cute_little_dog.jpg','Cute_Small_Senior_Mixed-Breed_Dog.jpg','DogBrown.jpg','Black_dog_head_tilt.jpg','Portrait_of_a_labrador_retriever.jpg','White_puppy_dog.jpg','White_Samoyed_dog.jpg','West-highland-white-terrier-dog.jpg','Domesticated_dog.jpg','Beagle-dog.jpg','Cute_street_dog.jpg','Sleeping_Brown_Dog.jpg']
UA='PawMatchDemo/0.1 (local non-commercial student prototype, Wikimedia Commons asset research)'
def get(url):
    for attempt in range(3):
        try:
            import subprocess; return subprocess.check_output(['curl','--fail','--silent','--show-error','--location','--max-time','45','-A',UA,url])
        except Exception:
            if attempt==2: raise
            time.sleep(2**attempt)
def plain(s): return html.unescape(re.sub('<[^>]+>','',s))
def acquire(species, i, title):
    ident=f'{species}-{i+1:02}'
    query=urllib.parse.urlencode(dict(action='query',format='json',titles='File:'+title,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=768))
    try:
        p=next(iter(json.loads(get('https://commons.wikimedia.org/w/api.php?'+query))['query']['pages'].values()))
        info=p['imageinfo'][0]; m=info['extmetadata']
        val=lambda key:m.get(key,{}).get('value','')
        if val('License').lower()!='cc0' or val('Restrictions'): raise ValueError('license or restriction '+val('License')+' '+val('Restrictions'))
        if not val('Artist'): raise ValueError('missing author')
        data=get(info.get('thumburl',info['url']))
        import io
        im=ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGB')
        im.thumbnail((800,800))
        dest=ROOT/'public/photos'/f'{ident}.jpg'
        im.save(dest,quality=86,optimize=True)
        meta=dict(id=ident,species=species,source=info['descriptionurl'],original=info['url'].split('?')[0],author=plain(val('Artist')),license='CC0',licenseUrl=val('LicenseUrl'),checked='2026-12-20',changes='EXIF orientation, RGB conversion, resized and JPEG encoded; metadata removed',sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),focal=[.5,.5],width=im.width,height=im.height,description=plain(val('ImageDescription')))
        print(ident,meta['author'],im.size,flush=True); return meta
    except Exception as e:
        print('SKIP',ident,title,str(e),flush=True); return None
def main():
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        fruits=list(pool.map(lambda x:acquire(*x),[(s,i,t) for s,items in [('cat',CATS),('dog',DOGS)] for i,t in enumerate(items)]))
    entries=[x for x in fruits if x]
    (ROOT/'public/photos/manifest.json').write_text(json.dumps(entries,indent=2,ensure_ascii=False),encoding='utf8')
    from PIL import ImageDraw
    sheet=Image.new('RGB',(800,((len(entries)+4)//5)*145),'#f6f2e9'); d=ImageDraw.Draw(sheet)
    for i,a in enumerate(entries):
        im=Image.open(ROOT/'public/photos'/f"{a['id']}.jpg"); im.thumbnail((150,120))
        x=(i%5)*160;y=(i//5)*145
        sheet.paste(im,(x+(150-im.width)//2,y)); d.text((x+8,y+122),a['id'],fill='black')
    sheet.save(ROOT/'docs/asset-contact-sheet.jpg')
if __name__=='__main__':main()
