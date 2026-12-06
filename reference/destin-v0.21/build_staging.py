#!/usr/bin/env python3
"""Build authenticated, noindex-only staging export. Never publish to production."""
import argparse, csv, json, re, shutil
from pathlib import Path
from urllib.parse import urlsplit
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parent
BRANDS={'aloha':('https://alohapontoonrentals.com',18081),'rent-boats':('https://rentboatsdestinfl.com',18082)}
def clean(key): return '/' if key=='index' else '/'+key+'/'
def origin(value):
    u=urlsplit(value)
    if u.scheme not in ('http','https') or not u.hostname or u.username or u.password or u.path not in ('','/') or u.query or u.fragment: raise ValueError('Origin only, no path, credentials or query')
    if u.scheme=='http' and u.hostname not in ('127.0.0.1','localhost'): raise ValueError('Non-loopback origin must use HTTPS')
    return value.rstrip('/')
def build(out,origins):
    out=out.resolve()
    if out.exists(): raise SystemExit('Output exists; choose a new directory (no overwrite)')
    out.mkdir(parents=True)
    manifest=[]; counts={}
    for brand,(prod,port) in BRANDS.items():
        source=ROOT/brand; dst=out/brand; dst.mkdir()
        shutil.copytree(source/'assets',dst/'assets'); shutil.copy2(source/'favicon.ico',dst/'favicon.ico')
        # No documentation or social source package exposed from the webroot.
        shutil.rmtree(dst/'assets'/'social',ignore_errors=True)
        for p in (dst/'assets').rglob('README*'): p.unlink()
        (dst/'robots.txt').write_text('User-agent: *\nDisallow: /\n')
        plan=json.loads((source/'production-seo-plan.json').read_text())
        byfile={r['file']:r for r in plan['routes']}
        links=0; media=0
        for p in sorted(source.glob('*.html')):
            key=p.stem; route=clean(key); s=BeautifulSoup(p.read_text(),'html.parser'); r=byfile[p.name]
            assert r['candidate_url']==prod+route, (brand,p.name,r['candidate_url'])
            # Canonical stays in a review-only manifest: no staging canonical or indexing.
            for tag in s.select('link[rel=canonical]'): tag.decompose()
            s.select_one('meta[name=robots]')['content']='noindex,nofollow,noarchive'
            for tag in s.find_all(True):
                for attr in ('href','src','action','poster'):
                    v=tag.get(attr)
                    if not isinstance(v,str): continue
                    if v.startswith('assets/'):
                        tag[attr]='/'+v; media+=1
                    elif re.fullmatch(r'[a-z0-9-]+\.html(?:[?#].*)?',v):
                        m=re.match(r'([a-z0-9-]+)\.html(.*)',v); assert m[1]+'.html' in byfile
                        tag[attr]=clean(m[1])+m[2]; links+=1
                    elif attr=='href':
                        for other,(otherprod,_) in BRANDS.items():
                            if other==brand: continue
                            if v.rstrip('/') in (otherprod,otherprod.replace('https:','http:')):
                                tag[attr]=origins[other]+'/';links+=1; break
                if tag.has_attr('srcset'):
                    tag['srcset']=re.sub(r'(^|,\s*)assets/',r'\1/assets/',tag['srcset'])
            # Social preview points at actual private staging paths; production values preserved in manifest.
            for sel in ('meta[property="og:url"]',): s.select_one(sel)['content']=origins[brand]+route
            for sel in ('meta[property="og:image"]','meta[name="twitter:image"]'):
                s.select_one(sel)['content']=origins[brand]+urlsplit(s.select_one(sel)['content']).path
            for tag in s.select('.bar,.fine'):
                for node in list(tag.find_all(string=True)):
                    if 'v0.21' in node: node.replace_with(node.replace('v0.21','v0.21 staging'))
            dest=dst/('404.html' if key=='404' else 'index.html' if key=='index' else key+'/index.html');dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(str(s))
            eligible=r['indexation']=='candidate after approval'
            manifest.append({'brand':brand,'source':p.name,'staging_path':route,'staging_status':404 if key=='404' else 200,'production_url':r['candidate_url'],'candidate_canonical':r['candidate_url'] if eligible else None,'candidate_indexation':r['indexation'],'production_og_url':r['og_url'],'production_og_image':r['og_image'],'approved':False})
        js=dst/'assets/site.js'; text=js.read_text()
        # Dynamic navigation used by search, calculator, saved activities, fishing note.
        repl={"activity+'.html?'":"'/'+activity+'/?'","key+'.html'":"(key==='index'?'/':'/'+key+'/')","p.key+'.html'":"(p.key==='index'?'/':'/'+p.key+'/')","'fishing.html'":"'/fishing/'"}
        # replace longest first, because p.key contains key
        for old in sorted(repl,key=len,reverse=True):
            assert old in text,(brand,old);text=text.replace(old,repl[old])
        assert '.html' not in text,brand
        js.write_text(text)
        counts[brand]={'pages':len(byfile),'rewritten_navigation':links,'root_relative_asset_references':media}
    (out/'ROUTES.json').write_text(json.dumps({'mode':'private staging only','origins':origins,'counts':counts,'routes':manifest},indent=2))
    return manifest
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--aloha-origin',default='http://127.0.0.1:18081');p.add_argument('--rent-boats-origin',default='http://127.0.0.1:18082');a=p.parse_args();build(a.out,{'aloha':origin(a.aloha_origin),'rent-boats':origin(a.rent_boats_origin)})
