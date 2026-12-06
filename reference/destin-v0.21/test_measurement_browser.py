from pathlib import Path
from playwright.sync_api import sync_playwright
import json
from bs4 import BeautifulSoup
ROOT=Path(__file__).parent
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 for brand,expected in [('aloha','aloha'),('rent-boats','rent-boats')]:
  ctx=b.new_context(viewport={'width':390,'height':844});ctx.route('**/*',lambda route:route.abort());page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content((ROOT/(brand+'-preview.html')).read_text(),wait_until='domcontentloaded');page.wait_for_function('window.DestinMeasurement !== undefined')
  # Synthetic anchors within real page runtime; don't navigate or transmit any data.
  out=page.evaluate('''() => {let a=document.createElement('a');a.href='tel:'+(document.body.dataset.brand==='aloha'?'8502693333':'8509103636');document.body.append(a);document.addEventListener('click',e=>e.preventDefault(),{once:true});a.click();let before=DestinMeasurement.getLocalEvents();DestinMeasurement.enableLocalDebug();document.addEventListener('click',e=>e.preventDefault(),{once:true});a.click();let phone=DestinMeasurement.getLocalEvents();a.href='https://fareharbor.com/embeds/book/alohapontoonrentals/?full-items=yes&private=SECRET';document.addEventListener('click',e=>e.preventDefault(),{once:true});a.click();let book=DestinMeasurement.getLocalEvents();DestinMeasurement.disableLocalDebug();return {before,phone,book,after:DestinMeasurement.getLocalEvents()};}''')
  assert out['before']==[] and out['after']==[] and len(out['book'])==2, out
  assert out['phone'][0]=={'event':'phone_click','brand':brand,'page':'index','operator':expected},out
  assert out['book'][1]=={'event':'booking_handoff_click','brand':brand,'page':'index','operator':'aloha'},out
  assert not errors,errors
  results.append({'brand':brand,'mode':'standalone inline preview; synthetic click; external requests blocked','checks':4,'passed':True});ctx.close()
 b.close()
(ROOT/'QA-measurement-browser-v0.21.json').write_text(json.dumps(results,indent=2));print(results)
