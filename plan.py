# python3 plan.py <saved vidiq_social_post_list result>
# Prints how many days are already scheduled, the next free 01:00 slots (Europe/Zagreb) and which specs were not posted yet.
import json, sys, glob, os, re, datetime as D
from zoneinfo import ZoneInfo
Z = ZoneInfo('Europe/Zagreb'); d = json.load(open(sys.argv[1])); rows = d.get('destinations', d if isinstance(d, list) else [])
norm = lambda s: re.sub(r'\W+', ' ', (s or '')).lower().strip()[:60]
live = [r for r in rows if r.get('status') in ('scheduled', 'draft', 'completed', 'submitted', 'inProgress')]
used = {norm(r.get('text')) for r in live}; now = D.datetime.now(Z)
days = sorted({D.datetime.fromisoformat(r['scheduledFor'].replace('Z', '+00:00')).astimezone(Z).date() for r in live if r.get('status') == 'scheduled' and r.get('scheduledFor')})
days = [x for x in days if D.datetime.combine(x, D.time(1), Z) > now]
print('now', now.strftime('%Y-%m-%d %H:%M'), '| scheduled days ahead:', len(days), [str(x) for x in days])
free, x = [], now.date() + D.timedelta(days=1)
while len(free) < 3:
    if x not in days: free.append(D.datetime.combine(x, D.time(1), Z).isoformat())
    x += D.timedelta(days=1)
print('next free slots:', free)
here = os.path.dirname(os.path.abspath(__file__)); S = [(os.path.basename(f)[:-5], json.load(open(f))) for f in sorted(glob.glob(os.path.join(here, 'specs', '*.json')))]
print('not posted yet:', [i for i, s in S if norm(s.get('caption')) not in used])
bad = [r for r in rows if r.get('status') in ('failed', 'reconciliationRequired')]
if bad: print('FAILED:', [(r['platform'], r.get('scheduledFor'), r.get('failureReason')) for r in bad])
