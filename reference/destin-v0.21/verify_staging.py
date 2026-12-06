from pathlib import Path
from collections import Counter
from urllib.parse import urlsplit,urljoin
import json,requests,concurrent.futures
from bs4 import BeautifulSoup
from PIL import Image
import getpass, argparse
parser=argparse.ArgumentParser(); parser.add_argument('--stage',type=Path,required=True); parser.add_argument('--user',required=True); parser.add_argument('--report',type=Path,required=True); args=parser.parse_args(); stage=args.stage.resolve(); manifest=json.loads((stage/'ROUTES.json').read_text()); origins=manifest['origins']; auth=(args.user,getpass.getpass('Staging password: ')); issues=[]; checks=[]; assets=set()
headers=['X-Robots-Tag','Cache-Control','Content-Security-Policy','X-Content-Type-Options','X-Frame-Options','Referrer-Policy','Permissions-Policy']
def get(url,authenticated=True,**kw):return requests.get(url,auth=auth if authenticated else None,timeout=5,allow_redirects=False,**kw)
for r in manifest['routes']:
 url=origins[r['brand']]+r['staging_path']; u=get(url,False); a=get(url); s=BeautifulSoup(a.text,'html.parser'); status=r['staging_status']; errors=[]
 if u.status_code!=401 or a.status_code!=status:errors.append(f'status {u.status_code}/{a.status_code}')
 if any(h not in a.headers for h in headers):errors.append('security header missing')
 if s.select_one('meta[name=robots]')['content']!='noindex,nofollow,noarchive':errors.append('robots meta')
 if s.select_one('link[rel=canonical]'):errors.append('unexpected staging canonical')
 if status==200:
  if s.select_one('meta[property="og:url"]')['content']!=url:errors.append('OG url')
  for tag in s.find_all(True):
   for attr in ['href','src','action','poster']:
    v=tag.get(attr,'');
    if not isinstance(v,str):continue
    if v.startswith('/assets/') or v=='/favicon.ico':assets.add(origins[r['brand']]+v)
    elif v.startswith('/'):
     valid={x['staging_path'] for x in manifest['routes'] if x['brand']==r['brand']};
     if urlsplit(v).path not in valid:errors.append('bad route '+v)
    elif '.html' in v and not v.startswith(('http','mailto:','tel:')):errors.append('legacy relative '+v)
  for sel in ('meta[property="og:image"]','meta[name="twitter:image"]'):
   v=s.select_one(sel)['content'];assets.add(v)
 checks.append({'url':url,'anonymous':u.status_code,'authorized':a.status_code,'errors':errors});issues.extend(errors)
asset_results=[]
for url in sorted(assets):
 a=get(url); b=get(url,False); err=[]
 if a.status_code!=200 or b.status_code!=401:err.append('asset status')
 if '/assets/og/' in url:
  import io
  if Image.open(io.BytesIO(a.content)).size!=(1200,630):err.append('OG dimensions')
 asset_results.append({'url':url,'auth':a.status_code,'anonymous':b.status_code,'errors':err});issues.extend(err)
other=[]
for brand,o in origins.items():
 for path,expected in [('/robots.txt',200),('/nonexistent-test/',404),('/index.html',404),('/fleet.html',404),('/candidate-sitemap.xml',404),('/production-seo-plan.json',404),('/assets/social/',404),('/404.html',404)]:
  a=get(o+path); err=[]
  if a.status_code!=expected:err.append(f'{path}: expected {expected}, got {a.status_code}')
  if path=='/robots.txt' and 'Disallow: /' not in a.text:err.append('robots content')
  other.append({'url':o+path,'status':a.status_code,'errors':err});issues.extend(err)
 a=requests.post(o+'/contact/',auth=auth,data={'test':'synthetic'},timeout=5);other.append({'url':o+'/contact/','method':'POST','status':a.status_code,'errors':[] if a.status_code==405 else ['POST not rejected']});issues.extend(other[-1]['errors'])
 a=get(o+'/assets/site.css',headers={'Accept-Encoding':'gzip'});other.append({'url':o+'/assets/site.css','gzip':a.headers.get('Content-Encoding'),'errors':[] if a.headers.get('Content-Encoding')=='gzip' else ['gzip missing']});issues.extend(other[-1]['errors'])
result={'http_routes':checks,'assets':asset_results,'other':other,'issues':issues,'browser':[],'interaction':[]}
args.report.write_text(json.dumps(result,indent=2));print('HTTP',len(checks),'assets',len(asset_results),'other',len(other),'issues',issues,flush=True)

if issues: raise SystemExit(1)
