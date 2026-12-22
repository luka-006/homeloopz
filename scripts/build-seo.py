"""Builds the blog, sitemap.xml and robots.txt into site-v5/. Run: python3 scripts/build-seo.py
Exercise facts come from the 30-day plan; product facts from site-v5/index.html."""
import json, re, pathlib, html
R = pathlib.Path(__file__).resolve().parent.parent / 'site-v5'
B = 'https://homeloopz.com'
ICONS = '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/svg+xml" href="/favicon.svg">\n<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">'
src = (R / 'shipping.html').read_text()
LOGO = re.search(r'<svg class="logo-svg"[\s\S]*?</svg>', src).group(0)
FOOT = '<footer><nav aria-label="Footer"><a href="/#shop">Shop the kits</a><a href="/blog">Blog</a><a href="/shipping.html">Shipping</a><a href="/returns.html">Returns</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a><a href="/contact.html">Contact</a></nav><p>&copy; 2026 Home Loopz</p></footer>'
TRACK = '<script src="/js/pixel.js" defer></script>\n<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script><script defer src="/_vercel/insights/script.js"></script>'

def page(path, title, desc, body, img, ld, kind='article'):
    e = html.escape
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{B}{path}">
<meta property="og:type" content="{kind}"><meta property="og:site_name" content="Home Loopz"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{B}{path}"><meta property="og:image" content="{B}{img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
{ICONS}
<link rel="stylesheet" href="/legal.css"><link rel="stylesheet" href="/blog/blog.css">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
{TRACK}
</head><body>
<header class="top"><a href="/" aria-label="Home Loopz home">{LOGO}</a><a class="back" href="/#shop">Shop the kits</a></header>
<main id="main">{body}</main>
{FOOT}
</body></html>
'''

def cta(text='Five loop bands, a carry bag and a 30-day plan of 10-minute workouts. Free US shipping, 30-day returns.'):
    return f'<aside class="kit"><img src="/img/kit-starter.webp" width="480" height="480" alt="Five Home Loopz loop bands from X-Light to X-Heavy with a black carry bag" loading="lazy"><div><h2>Starter kit, $24.99</h2><p>{text}</p><a class="btn" href="/#shop">See the kits</a></div></aside>'

def move(name, where, start, steps, tip, fig=None, easier=None, harder=None):
    f = f'<img class="fig" src="/img/{fig}.webp" width="560" height="560" alt="Drawing of a {name.lower()} with a loop band above the knees" loading="lazy">' if fig else ''
    x = ''.join(f'<p class="alt"><b>{k}:</b> {v}</p>' for k, v in (('Easier', easier), ('Harder', harder)) if v)
    return f'<section class="move"><h3>{name}</h3><p class="meta">Band {where}. Start with {start}.</p>{f}<ol>{"".join(f"<li>{s}</li>" for s in steps)}</ol><p>{tip}</p>{x}</section>'

SQUAT = move('Band squat', 'just above the knees', 'Light (blue)', ['Stand with your feet a little wider than your hips, toes slightly out.', 'Sit your hips back and down as if you were reaching for a chair.', 'Keep your knees pressing out against the band, then stand back up.'], 'Your knees should follow your toes and never cave in.', 'move-squat', 'squat to a chair and stand back up.', 'take 3 seconds on the way down.')
LAT = move('Lateral walk', 'just above the knees', 'Light (blue)', ['Stand in a quarter squat, feet hip width apart.', 'Step to the side with one foot, then follow with the other.', 'Take 4 steps one way, then 4 back.'], 'Stay low and keep tension on the band the whole time. Your feet never touch.', 'move-lateral', 'stand taller and take smaller steps.', 'move the band down to your ankles.')
BRIDGE = move('Glute bridge', 'just above the knees', 'Medium (yellow)', ['Lie on your back, knees bent, feet flat and hip width apart.', 'Press your knees gently out against the band.', 'Squeeze your glutes and lift your hips until your body is a straight line from knees to shoulders. Lower slowly.'], 'Push through your heels, not your toes.', 'move-bridge', 'use a lighter band and lift a little less.', 'pause for 2 seconds at the top of every rep.')
CLAM = move('Clamshell', 'just above the knees', 'Medium (yellow)', ['Lie on your side with your hips and knees bent and your head resting on your arm.', 'Keep your feet together and open your top knee as far as you can without rolling back.', 'Lower slowly. Switch sides halfway through.'], 'Keep your hips stacked. The movement comes from the hip, not the lower back.', None, 'use a smaller range or a lighter band.', 'lift your feet slightly off the floor while you open.')
DONKEY = move('Donkey kick', 'just above the knees', 'Light (blue)', ['Start on your hands and knees, wrists under shoulders, knees under hips.', 'Keep the knee bent and press one foot up toward the ceiling.', 'Lower with control. Switch legs halfway through.'], 'Keep your back flat. If it arches, you are lifting too high.', None, 'lift only as high as your back stays flat.', 'pause for 1 second at the top.')
HYDRANT = move('Fire hydrant', 'just above the knees', 'Light (blue)', ['Start on your hands and knees.', 'Keep the knee bent and lift one leg out to the side.', 'Lower with control. Switch legs halfway through.'], 'Keep your shoulders and hips square to the floor.', None, 'lift a little lower.', 'hold the top for 2 seconds.')
LEVELS = '<div class="tbl"><table><thead><tr><th>Band</th><th>Resistance</th><th>Good first moves</th></tr></thead><tbody>' + ''.join(f'<tr><td><i style="background:{c}"></i>{n}</td><td>{r}</td><td>{u}</td></tr>' for c, n, r, u in [
    ('#3bbf3a', 'X-Light', '5 to 10 lb', 'Standing kickback, band pull-apart, dead bug'), ('#1f3fb4', 'Light', '10 to 15 lb', 'Squat, lateral walk, donkey kick, fire hydrant'), ('#f6d01f', 'Medium', '15 to 20 lb', 'Glute bridge, clamshell, seated abduction'), ('#e3241c', 'Heavy', '20 to 30 lb', 'Once Medium feels easy'), ('#1d1d20', 'X-Heavy', '30 to 40 lb', 'Once Heavy feels easy')]) + '</tbody></table></div><p class="note">These are the Home Loopz bands. Resistance is approximate, per manufacturer, and changes with how far you stretch the band. Other brands use other colors.</p>'
SAFE = '<p class="note">General fitness information, not medical advice. If you are injured, pregnant or new to exercise after a long break, ask a professional first. Stop if something hurts.</p>'

POSTS = [
 dict(slug='which-resistance-band-level', title='Which Resistance Band Level Should You Start With?', short='Which band level should you start with?',
  desc='A simple way to pick the right loop band: what X-Light to X-Heavy mean in pounds, which level fits which move, and when to go up.',
  body='<p class="lede">Most people should start with X-Light or Light, then use Medium for glute bridges and clamshells. The right band makes the last few reps hard without breaking your form.</p><h2>What each level means</h2>' + LEVELS +
  '<h2>One band will not fit every move</h2><p>Your hips are much stronger than your shoulders. The band that feels like nothing in a glute bridge can be too much when you pull it apart with your hands. That is why sets come with several levels, and why you will switch bands inside one workout.</p><h2>How to tell if it is right</h2><ul><li><b>Just right:</b> the last 5 seconds are tough and you still move cleanly.</li><li><b>Too easy:</b> the last reps feel like the first. Go one band up next time.</li><li><b>Too hard:</b> your knees cave in, your back arches or something pinches. Go one band down.</li></ul><h2>When to move up</h2><p>Go up one level when you can finish every rep of a move with good form and still have a few left. Move up one exercise at a time. You might be on Medium for bridges and still on X-Light for pull-aparts, and that is normal.</p><p>Not ready for the next band? Slow down instead. Three seconds on the way down makes the same band feel heavier.</p><h2>Check the band first</h2><p>Stretch it lightly and look for nicks or tears before you train. Replace a damaged band, it can snap.</p><p>Next: <a href="/blog/10-minute-resistance-band-workout">try a 10-minute workout with the right band for each move</a>.</p>'),
 dict(slug='10-minute-resistance-band-workout', title='10-Minute Resistance Band Workout for Beginners', short='A 10-minute band workout for beginners',
  desc='Four moves, two rounds, ten minutes. A beginner lower body workout with loop bands you can do in your living room, with the band to use for each move.',
  body='<p class="lede">Four moves, two rounds, about ten minutes. You need loop bands and enough floor to lie down. This is day 1 of our 30-day plan.</p><h2>The timer</h2><ul><li><b>1 minute warm-up:</b> march in place, roll your shoulders and do a few slow squats without a band.</li><li><b>8 minutes of work:</b> 40 seconds on, 20 seconds off, for each of the four moves. Then do all four again.</li><li><b>1 minute cool-down:</b> hug your knees to your chest, then a slow forward fold.</li></ul><p>Any interval timer app works. Set 40 seconds work, 20 seconds rest, 8 intervals.</p><h2>The four moves</h2>' + SQUAT + LAT + BRIDGE + CLAM + '<h2>How often to do it</h2><p>If you are just starting, do it every other day for the first week. Write down which band you used for each move. When the last reps stop being hard, <a href="/blog/which-resistance-band-level">go up one level</a>.</p>'),
 dict(slug='loop-band-glute-exercises', title='6 Loop Band Glute Exercises You Can Do at Home', short='6 loop band glute exercises for home',
  desc='Six glute exercises with a loop band, no machines needed. How to do each one, which band to start with, and an easier and harder version.',
  body='<p class="lede">All six use one loop band just above the knees. Pick three or four, do each for 40 seconds, rest for 20 and go around twice.</p><h2>On the floor</h2>' + BRIDGE + CLAM + DONKEY + HYDRANT + '<h2>Standing</h2>' + SQUAT + LAT + '<h2>If you only feel it in your thighs</h2><ul><li>In squats and bridges, push your knees out against the band the whole time.</li><li>In bridges, bring your feet a little closer and press through your heels.</li><li>Slow down. Two seconds up, two seconds down.</li><li>Try one band lighter. A band that is too strong makes other muscles take over.</li></ul><p>Want it timed? Here is a <a href="/blog/10-minute-resistance-band-workout">10-minute workout</a> built from four of these.</p>'),
 dict(slug='how-to-use-loop-bands', title='How to Use Loop Bands: Where They Go and How to Stop Them Rolling', short='Where loop bands go, and how to stop them rolling',
  desc='Above the knees, around the ankles or in your hands? Where to place a loop band for each exercise, how to stop it rolling up, and how to make it last.',
  body='<p class="lede">Most of the time a loop band goes just above your knees. Ankles make a move harder, and your hands are for upper body and core.</p><h2>Where to put the band</h2><ul><li><b>Just above the knees:</b> squats, glute bridges, clamshells, lateral walks, donkey kicks, fire hydrants. The easiest place to learn.</li><li><b>Around the ankles:</b> standing kickbacks and plank leg lifts. The band pulls on a longer lever, so use a lighter one.</li><li><b>In both hands:</b> band pull-aparts and dead bugs. Start with X-Light.</li></ul><p>Do not put the band right on the knee joint. Keep it on the thigh or the shin.</p><h2>How to stop a band rolling up</h2><p>Thin flat bands can roll when they slide on skin or get twisted. These help:</p><ul><li>Wear leggings or longer shorts, so the band sits on fabric.</li><li>Lay it flat before you start and make sure it is not twisted.</li><li>Put it two or three fingers above the knee, not high on the thigh where your leg gets wider.</li><li>Keep a little tension the whole time. A loose band moves around.</li><li>If it still rolls, try the next level up. Heavier bands are thicker and hold their shape better.</li></ul><h2>Make them last</h2><ul><li>Check for nicks and tears before each use.</li><li>Do not stretch a band further than the move needs, and keep it away from your face.</li><li>Take rings off and keep bands away from sharp edges.</li><li>Store them in the bag, out of direct sun.</li></ul><p>Not sure which one to grab? Read <a href="/blog/which-resistance-band-level">which band level to start with</a>.</p>'),
]
DATE = '2026-12-22'
ORG = {"@type": "Organization", "@id": B + "/#org", "name": "Home Loopz", "url": B + "/", "logo": B + "/favicon-512.png"}
for p in POSTS:
    path = '/blog/' + p['slug']; img = f"/img/og-{p['slug']}.jpg"
    more = ''.join(f'<li><a href="/blog/{q["slug"]}">{q["short"]}</a></li>' for q in POSTS if q is not p)
    body = f'<article class="card post"><p class="crumb"><a href="/blog">Blog</a></p><h1>{html.escape(p["title"])}</h1>{p["body"]}{SAFE}</article>{cta()}<nav class="more" aria-label="More articles"><h2>Keep reading</h2><ul>{more}</ul></nav>'
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "BlogPosting", "headline": p['title'], "description": p['desc'], "image": B + img, "datePublished": DATE, "dateModified": DATE, "mainEntityOfPage": B + path, "author": ORG, "publisher": ORG},
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "Home", "item": B + "/"}, {"@type": "ListItem", "position": 2, "name": "Blog", "item": B + "/blog"}, {"@type": "ListItem", "position": 3, "name": p['short'], "item": B + path}]}]}
    d = R / 'blog' / p['slug']; d.mkdir(parents=True, exist_ok=True)
    (d / 'index.html').write_text(page(path, p['title'] + (' | Home Loopz' if len(p['title']) < 50 else ''), p['desc'], body, img, ld))
cards = ''.join(f'<li><a href="/blog/{p["slug"]}"><img src="/img/og-{p["slug"]}.jpg" width="1200" height="630" alt="" loading="lazy"><b>{p["short"]}</b><span>{p["desc"]}</span></a></li>' for p in POSTS)
(R / 'blog/index.html').write_text(page('/blog', 'Resistance Band Guides and Home Workouts | Home Loopz', 'Short, practical guides to training at home with loop bands: which level to use, beginner workouts and exercises explained step by step.',
    f'<h1>Band guides</h1><p class="lede">Short reads for training at home with loop bands.</p><ul class="posts">{cards}</ul>' + cta(), '/og.jpg', {"@context": "https://schema.org", "@type": "Blog", "name": "Home Loopz blog", "url": B + "/blog", "publisher": ORG}, 'website'))
urls = [('/', 1), ('/blog', .8)] + [('/blog/' + p['slug'], .7) for p in POSTS] + [('/shipping.html', .3), ('/returns.html', .3), ('/contact.html', .3)]
(R / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{B}{u}</loc><lastmod>{DATE}</lastmod></url>\n' for u, _ in urls) + '</urlset>\n')
(R / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: {B}/sitemap.xml\n')
print(len(POSTS), 'posts,', len(urls), 'urls')
