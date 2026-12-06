#!/usr/bin/env python3
"""Conservative release check. Does not publish or approve any item."""
import argparse,json,sys
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--gate',type=Path,default=Path(__file__).with_name('RELEASE-GATE-v0.21.json'));a=p.parse_args()
r=json.loads(a.gate.read_text()); checks=r['checks']; valid=bool(checks) and all(c.get('status')=='passed' and bool(c.get('evidence')) for c in checks) and r.get('release_ready') is True
for c in checks:print(f"{c['status'].upper():10} {c['id']} — {c['evidence']}")
print('RELEASE GATE:', 'PASSED' if valid else 'BLOCKED')
sys.exit(0 if valid else 2)
