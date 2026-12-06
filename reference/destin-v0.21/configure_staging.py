#!/usr/bin/env python3
"""Generate loopback-only nginx config; password file supplied by operator, never packaged."""
import argparse,json,re
from pathlib import Path

def safe(p):
    p=str(Path(p).resolve()); assert re.fullmatch(r'/[A-Za-z0-9_./-]+',p), 'Use path without spaces or special characters';return p

def config(stage,auth,runtime):
    stage=Path(stage).resolve();rt=Path(runtime).resolve();rt.mkdir(parents=True,exist_ok=True)
    auth=Path(auth).resolve(); assert auth.is_file() and auth.stat().st_size>0,'Create htpasswd file first'
    routes=json.loads((stage/'ROUTES.json').read_text())['routes']
    blocks=[]
    for brand,port in [('aloha',18081),('rent-boats',18082)]:
        locations=[]
        for r in routes:
            if r['brand']!=brand or r['staging_status']==404: continue
            path=r['staging_path']; f='/index.html' if path=='/' else path+'index.html'
            locations.append(f'    location = {path} {{ try_files {f} =404; }}')
        blocks.append(f'''  server {{
    listen 127.0.0.1:{port};
    server_name localhost;
    root {safe(stage/brand)};
    auth_basic "Private design review";
    auth_basic_user_file {safe(auth)};
    autoindex off;
    error_page 404 /404.html;
    location = /404.html {{ internal; }}
    location = /robots.txt {{ try_files /robots.txt =404; }}
    location = /favicon.ico {{ try_files /favicon.ico =404; }}
    location /assets/ {{ try_files $uri =404; }}
    location ~ /\\. {{ deny all; }}
    location / {{ try_files /__no_such_page__ =404; }}
{chr(10).join(locations)}
  }}''')
    return f'''# LOCAL PRIVATE STAGING ONLY. Never expose these HTTP ports publicly.
worker_processes 1;
pid {safe(rt/'nginx.pid')};
error_log {safe(rt/'error.log')} warn;
events {{ worker_connections 256; }}
http {{
  include /etc/nginx/mime.types;
  default_type application/octet-stream;
  access_log off;
  server_tokens off;
  gzip on;
  gzip_min_length 1024;
  gzip_types text/css application/javascript application/json image/svg+xml;
  add_header X-Robots-Tag "noindex, nofollow, noarchive" always;
  add_header Cache-Control "private, no-store" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header X-Frame-Options "DENY" always;
  add_header Referrer-Policy "strict-origin-when-cross-origin" always;
  add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
  add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; media-src 'self'; frame-src https://maps.google.com https://www.google.com; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" always;
{chr(10).join(blocks)}
}}
'''
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--stage',type=Path,required=True);p.add_argument('--auth-file',type=Path,required=True);p.add_argument('--runtime',type=Path,required=True);a=p.parse_args();f=a.runtime/'nginx.conf';f.write_text(config(a.stage,a.auth_file,a.runtime));print(f)
