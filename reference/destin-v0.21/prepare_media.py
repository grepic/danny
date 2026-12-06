#!/usr/bin/env python3
"""Import only locally supplied, specifically approved real company photographs.
Usage: python prepare_media.py approved-photos.json --output /path/to/new-build
Requires Pillow and BeautifulSoup4. No download or publication is performed.
"""
import argparse, json, shutil, hashlib, re, sys
from pathlib import Path
from urllib.parse import urlparse
from PIL import Image, ImageOps
from bs4 import BeautifulSoup

ROOT=Path(__file__).resolve().parent
BRANDS=('aloha','rent-boats')
CATEGORIES={'aloha':{'Aloha Pontoon Rentals'},'rent':{'Rent Boats Destin FL'},'double':{'Double Fun Watersports'},'fishing':{'Black Diamond Fishing Charters'},'harbor':{'Aloha Pontoon Rentals','Rent Boats Destin FL'},'crab':{'Aloha Pontoon Rentals','Rent Boats Destin FL','Double Fun Watersports'},'dining':{'Marina Cafe'}}

def make_inventory(root):
    slots=[]
    for brand in BRANDS:
        for page in sorted((root/brand).glob('*.html')):
            soup=BeautifulSoup(page.read_text(),'html.parser')
            for i,img in enumerate(soup.select('main img[src^="assets/media/"]'),1):
                category=Path(img['src']).stem
                slots.append({'slot':f'{brand}/{page.stem}/{i:02d}','brand':brand,'page':page.name,'category':category,'context':img.get('alt',''),'eligible_owners':sorted({'Aloha Pontoon Rentals'} if brand=='aloha' and category in ('aloha','harbor','crab') else CATEGORIES[category]),'primary':img.get('fetchpriority')=='high' or i==1,'status':'awaiting approved real photo'})
    return slots

def approved_records(manifest, slots):
    records=json.loads(manifest.read_text()); assert isinstance(records,list),'Manifest must be an array'
    by_slot={s['slot']:s for s in slots}; seen=set(); result=[]
    for r in records:
        required=('slot','file','owner','source_url','photographer','permission_reference','alt','approved_for_web','subject_verified','real_photograph')
        if any(k not in r for k in required):raise ValueError('Missing field in '+str(r.get('slot')))
        slot=r['slot']; info=by_slot.get(slot)
        if not info or slot in seen:raise ValueError('Unknown or duplicate slot '+slot)
        if r['owner'] not in info['eligible_owners']:raise ValueError('Wrong company for '+slot)
        if not all(r[k] is True for k in ('approved_for_web','subject_verified','real_photograph')):raise ValueError('Approval required: '+slot)
        if any(not isinstance(r[k],str) or not r[k].strip() for k in ('file','source_url','photographer','permission_reference','alt')):raise ValueError('Missing provenance or alt: '+slot)
        if urlparse(r['source_url']).scheme!='https':raise ValueError('Use HTTPS source URL: '+slot)
        f=(manifest.parent/r['file']).resolve()
        if not f.is_file():raise ValueError('Missing photo file: '+str(f))
        with Image.open(f) as im:
            if im.format not in ('JPEG','PNG','WEBP','AVIF','HEIF','TIFF'):raise ValueError('Unsupported photo: '+slot)
            if min(im.size)<480:raise ValueError('Too small: '+slot)
            im.verify()
        seen.add(slot);result.append((info,r,f))
    return result

def process(source, out, manifest):
    slots=make_inventory(source); records=approved_records(manifest,slots)
    if not records:raise ValueError('No approved photos. Nothing imported.')
    if out.exists():raise ValueError('Output already exists; choose a fresh directory.')
    if source.resolve() in out.resolve().parents:raise ValueError('Output must be outside source directory.')
    shutil.copytree(source,out,ignore=shutil.ignore_patterns('__pycache__'))
    # The standalone preview remains the original review snapshot; it must not be mistaken for the imported static build.
    for n in ('aloha-preview.html','rent-boats-preview.html','review.html','MEDIA-REVIEW.html'):
        (out/n).unlink(missing_ok=True)
    grouped={}; report=[]
    for info,r,f in records:
        brand=info['brand']; p=out/brand/info['page']; grouped.setdefault(p,[]).append((info,r,f))
    for p,items in grouped.items():
        soup=BeautifulSoup(p.read_text(),'html.parser'); imgs=soup.select('main img[src^="assets/media/"]')
        for info,r,f in items:
            img=imgs[int(info['slot'].rsplit('/',1)[1])-1]
            digest=hashlib.sha256(f.read_bytes()).hexdigest()[:14]
            folder=p.parent/'assets'/'photos';folder.mkdir(exist_ok=True)
            with Image.open(f) as im:
                photo=ImageOps.exif_transpose(im).convert('RGB');w,h=photo.size
                widths=sorted(set(min(w,x) for x in (480,960,1600,2400)))
                urls=[]
                for width in widths:
                    dest=folder/f'{info["category"]}-{digest}-{width}.webp'
                    if not dest.exists():photo.resize((width,round(h*width/w)),Image.Resampling.LANCZOS).save(dest,'WEBP',quality=84,method=6)
                    urls.append((width,f'assets/photos/{dest.name}'))
                img['src']=min(urls,key=lambda x:abs(x[0]-960))[1]
                img['srcset']=', '.join(f'{url} {width}w' for width,url in urls)
                img['sizes']='(max-width: 700px) 100vw, (max-width: 1200px) 60vw, 1100px'
                img['width'],img['height']=str(w),str(h);img['alt']=r['alt'];img['decoding']='async'
                if img.get('fetchpriority')=='high':img.attrs.pop('loading',None)
                else:img['loading']='lazy'
                img['data-approved-photo']=digest
                # Link photo credit and provenance. Do not copy private permission evidence to HTML.
                if p.stem=='gallery':
                    article=img.find_parent('article')
                    if article:
                        tag=article.select_one('.tag')
                        if tag:tag.string='APPROVED ORIGINAL PHOTO'
                        credit=soup.new_tag('p');credit.string='Photo: '+r['photographer'];article.append(credit)
                report.append({'slot':info['slot'],'owner':r['owner'],'file_hash':digest,'dimensions':[w,h],'variants':urls,'source_url':r['source_url'],'permission_reference':r['permission_reference'],'social_photo_approved':r.get('approved_for_social') is True})
                # Explicit approval for social; reserve first suitable image per page. Brand graphic overlay, not fabricated photography.
                if r.get('approved_for_social') is True and info['primary'] and not any(x.get('og_page')==str(p.relative_to(out)) for x in report):
                    og=p.parent/'assets'/'og'/f'{p.stem}.jpg'
                    with Image.open(og) as orig:
                        card=orig.convert('RGB')
                        tile=ImageOps.fit(photo,(440,630),Image.Resampling.LANCZOS,centering=(.5,.5))
                        # keep original title area on left; photo on right only if layout has enough space;
                        # use entire existing graphic scaled into left 760px, maintaining legibility.
                        left=ImageOps.contain(card,(760,630),Image.Resampling.LANCZOS)
                        composed=Image.new('RGB',(1200,630),card.getpixel((0,0)));composed.paste(left,(0,(630-left.height)//2));composed.paste(tile,(760,0));composed.save(og,'JPEG',quality=88,optimize=True)
                    report[-1]['og_page']=str(p.relative_to(out));
                    for selector in ('meta[property="og:image:alt"]','meta[name="twitter:image:alt"]'):
                        m=soup.select_one(selector)
                        if m:m['content']=soup.title.get_text()+' — '+r['alt']
        p.write_text(str(soup),encoding='utf-8')
    (out/'PHOTO-IMPORT-REPORT.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
    (out/'IMPORT-REVIEW.txt').write_text('Imported static review only. All noindex rules retained. Standalone previews intentionally excluded; rebuild them after reviewing imported photos. Remaining placeholder slots and legal/booking/SEO gates still apply.\n')
    return report

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('manifest',type=Path);ap.add_argument('--output',type=Path,required=True);a=ap.parse_args()
    try: print(json.dumps({'imported':len(process(ROOT,a.output.resolve(),a.manifest.resolve())),'output':str(a.output)},indent=2))
    except (ValueError,AssertionError,OSError) as exc:sys.exit(str(exc))
