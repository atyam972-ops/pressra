#!/usr/bin/env python3
"""
Fetch real headlines from major newsroom RSS feeds, normalize them, download and
resize their photos, and write public/assets/js/articles-data.js for the site.

Run:  /tmp/venv/bin/python scripts/build_news.py     (needs Pillow)
"""
import io
import json
import os
import re
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_IMG = os.path.join(ROOT, "public", "assets", "img", "news")
OUT_DATA = os.path.join(ROOT, "public", "assets", "js", "articles-data.js")
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"

NS = {
    "media": "http://search.yahoo.com/mrss/",
    "dc": "http://purl.org/dc/elements/1.1/",
    "content": "http://purl.org/rss/1.0/modules/content/",
}

# (url, our category, source name, max items)
FEEDS = [
    ("https://feeds.bbci.co.uk/news/world/rss.xml", "World", "BBC News", 10),
    ("https://rss.nytimes.com/services/xml/rss/nyt/World.xml", "World", "The New York Times", 12),
    ("https://www.france24.com/en/rss", "World", "France 24", 8),
    ("https://feeds.skynews.com/feeds/rss/world.xml", "World", "Sky News", 6),
    ("https://www.cbsnews.com/latest/rss/world", "World", "CBS News", 8),
    ("https://feeds.bbci.co.uk/news/business/rss.xml", "Business", "BBC News", 7),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Business.xml", "Business", "The New York Times", 8),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml", "Business", "The New York Times", 5),
    ("https://feeds.bbci.co.uk/news/technology/rss.xml", "Technology", "BBC News", 8),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml", "Technology", "The New York Times", 9),
    ("https://feeds.bbci.co.uk/news/science_and_environment/rss.xml", "Science", "BBC News", 8),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Science.xml", "Science", "The New York Times", 6),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Climate.xml", "Climate", "The New York Times", 9),
    ("https://feeds.bbci.co.uk/news/health/rss.xml", "Health", "BBC News", 8),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Health.xml", "Health", "The New York Times", 6),
    ("https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml", "Culture", "BBC News", 8),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Arts.xml", "Culture", "The New York Times", 8),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Books.xml", "Culture", "The New York Times", 5),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Style.xml", "Lifestyle", "The New York Times", 6),
    ("https://rss.nytimes.com/services/xml/rss/nyt/Travel.xml", "Travel", "The New York Times", 6),
    ("https://feeds.bbci.co.uk/sport/rss.xml", "Sports", "BBC Sport", 12),
]

# Topics we tag stories with. Order matters: first matches are used first.
TOPICS = {
    "Ukraine": r"\bukrain|kyiv|zelensk|kremlin|kharkiv|odesa",
    "Russia": r"\brussia|putin|moscow",
    "Gaza": r"\bgaza|rafah|hamas",
    "Israel": r"\bisrael|netanyahu|tel aviv|jerusalem",
    "Middle East": r"\bmiddle east|syria|lebanon|hezbollah|iran|iraq|yemen|houthi|saudi",
    "United States": r"\bunited states|\bu\.s\.|\busa\b|washington|white house|congress|senate|pentagon|supreme court",
    "Trump administration": r"\btrump\b|maga\b",
    "China": r"\bchina\b|chinese|beijing|xi jinping|taiwan|hong kong",
    "Europe": r"\beurope|european union|\beu\b|brussels|berlin|paris|london|britain|uk\b|france|germany|italy|spain|nato",
    "United Kingdom": r"\bbritain|british|\buk\b|london|england|scotland|wales|westminster|starmer",
    "India": r"\bindia\b|indian|delhi|mumbai|modi",
    "Africa": r"\bafrica|nigeria|kenya|ethiopia|ghana|congo|sudan|somalia|south africa|sahel",
    "Latin America": r"\blatin america|mexico|brazil|argentina|chile|colombia|venezuela|peru|cuba|haiti",
    "Asia": r"\bchina\b|japan|korea|india|pakistan|indonesia|philippines|vietnam|thailand|bangladesh|afghanistan|asia",
    "Elections": r"\belection|vote|ballot|polling|campaign trail|primary\b|candidate",
    "Economy": r"\beconom|inflation|gdp|recession|growth|central bank|interest rate|unemployment|wages",
    "Markets": r"\bmarkets?\b|stocks?|wall street|s&p|dow jones|nasdaq|shares|bond yields|investors",
    "AI": r"\bartificial intelligence|\bai\b|chatbot|chatgpt|openai|machine learning|deepmind|anthropic|algorithm",
    "Technology": r"\btech|software|smartphone|iphone|android|google|apple|microsoft|meta\b|amazon|tesla|startup|semiconductor|chip",
    "Climate": r"\bclimate|carbon|emission|global warming|fossil fuel|heatwave|drought|wildfire|rising sea",
    "Weather": r"\bstorm|snow|blizzard|flood|hurricane|typhoon|tornado|winter weather|heat warning|rainfall",
    "Space": r"\bspace|nasa|spacex|rocket|satellite|moon|mars|asteroid|astronom|telescope",
    "Health": r"\bhealth|disease|virus|vaccine|cancer|hospital|medic|outbreak|mental health|obesity|drug",
    "Science": r"\bscientist|research|study finds|fossil|dinosaur|physics|genome|biolog|archaeolog",
    "Sports": r"\bfootball|soccer|tennis|cricket|rugby|olympic|champions league|premier league|nba|nfl|f1|grand prix|boxing|match|coach|athlete",
    "Culture": r"\bfilm|movie|cinema|music|album|actor|actress|theatre|theater|museum|art\b|artist|book|novel|author|literature|festival",
    "Travel": r"\btravel|flight|airline|airport|hotel|tourism|destination|rail|train journey|road trip",
    "Lifestyle": r"\bstyle|fashion|design|home|food|recipe|wellness|parenting|relationship|interior|beauty",
    "Business": r"\bbusiness|company|merger|acquisition|profit|revenue|layoff|factory|manufactur|retail|tariff",
    "Courts & Law": r"\bcourt|judge|trial|verdict|lawsuit|prosecutor|indict|sentenc|legal",
    "Immigration": r"\bimmigra|migrant|refugee|asylum|border|deport",
    "Conflict & War": r"\bwar\b|strike|airstrike|missile|ceasefire|troops|military|army|drone|attack",
    "Energy": r"\benergy|oil\b|opec|gas prices|nuclear plant|solar|wind power|electricity|power grid",
    "Movies & TV": r"\bfilm|movie|series|streaming|netflix|box office|oscar|emmy|tv show|television",
    "Music": r"\bmusic|album|song|singer|band|concert|tour|grammy|spotify|rapper",
    "Football": r"\bfootball|soccer|premier league|champions league|fifa|world cup|la liga|serie a",
    "Cricket": r"\bcricket|ashes|test match|ipl|wicket",
    "Tennis": r"\btennis|wimbledon|us open|australian open|french open|atp|wta",
    "Business of Sport": r"\bsport|club|transfer|contract|stadium|league|olympic",
}


def get(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def strip_html(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    s = (s.replace("&nbsp;", " ").replace("&amp;", "&").replace("&quot;", '"')
          .replace("&#8217;", "’").replace("&#8216;", "‘").replace("&#8220;", "“")
          .replace("&#8221;", "”").replace("&#39;", "'").replace("&lt;", "<").replace("&gt;", ">"))
    return re.sub(r"\s+", " ", s).strip()


def parse_date(s):
    for fmt in ("%a, %d %b %Y %H:%M:%S %z", "%a, %d %b %Y %H:%M:%S %Z",
                "%a, %d %b %Y %H:%M %z", "%Y-%m-%dT%H:%M:%S%z"):
        try:
            d = datetime.strptime(s.strip(), fmt)
            if d.tzinfo is None:
                d = d.replace(tzinfo=timezone.utc)
            return d.astimezone(timezone.utc)
        except Exception:
            continue
    return None


def item_image(item, source):
    """Return the best image URL for an RSS item, or None."""
    # media:content / media:thumbnail
    for tag in ("media:content", "media:thumbnail"):
        for el in item.findall(tag, NS):
            url = el.attrib.get("url")
            if url and re.search(r"\.(jpe?g|png|webp)(\?|$)", url, re.I):
                return url
    # enclosure
    for el in item.findall("enclosure"):
        url = el.attrib.get("url", "")
        if url and re.search(r"\.(jpe?g|png|webp)(\?|$)", url, re.I):
            return url
    # <image> element (CBS)
    img = item.find("image")
    if img is not None:
        url = img.attrib.get("url") or (img.text or "").strip()
        if url.startswith("http"):
            return url
    # <image><url> (RSS 2 <image> child)
    img = item.find("image/url")
    if img is not None and (img.text or "").startswith("http"):
        return img.text.strip()
    # first <img> in description / content:encoded
    for tag in ("description", "content:encoded"):
        el = item.find(tag, NS) if ":" in tag else item.find(tag)
        if el is not None and el.text:
            m = re.search(r'<img[^>]+src="([^"]+)"', el.text)
            if m:
                return m.group(1).replace("&amp;", "&")
    return None


def upsize(url):
    """Ask CDNs for a larger version of small thumbnails."""
    if "ichef.bbci.co.uk" in url:
        url = re.sub(r"/ace/(standard|ws)/\d+/", r"/ace/standard/976/", url)
    return url


def slugify(title):
    s = title.lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:70].rstrip("-")


def main():
    os.makedirs(OUT_IMG, exist_ok=True)
    raw = []
    for url, cat, source, limit in FEEDS:
        try:
            xml = get(url)
        except Exception as e:
            print(f"!! feed failed {url}: {e}")
            continue
        try:
            root = ET.fromstring(xml)
        except Exception as e:
            print(f"!! parse failed {url}: {e}")
            continue
        got = 0
        for it in root.findall("./channel/item"):
            title = strip_html(it.findtext("title") or "")
            link = (it.findtext("link") or "").strip()
            summary = strip_html(it.findtext("description") or "")
            date = parse_date(it.findtext("pubDate") or "")
            img = item_image(it, source)
            if not title or not link or not img or not date:
                continue
            creator = strip_html(it.findtext("dc:creator", namespaces=NS) or "")
            raw.append({
                "title": title, "link": link, "summary": summary,
                "published": date, "image": upsize(img),
                "category": cat, "source": source, "creator": creator,
            })
            got += 1
            if got >= limit:
                break
        print(f"   {source:<22} {cat:<11} {got}")

    # Dedupe on normalized title
    seen, items = set(), []
    for a in raw:
        key = re.sub(r"[^a-z0-9]+", " ", a["title"].lower()).strip()
        if len(key) < 12 or key in seen:
            continue
        seen.add(key)
        items.append(a)

    items.sort(key=lambda a: a["published"], reverse=True)

    kept, used_ids = [], set()
    for a in items:
        slug = slugify(a["title"])
        base, n = slug, 2
        while slug in used_ids:
            slug = f"{base}-{n}"
            n += 1
        used_ids.add(slug)
        text = (a["title"] + " " + a["summary"]).lower()
        topics = [t for t, pat in TOPICS.items() if re.search(pat, text, re.I)][:4]
        if a["category"] not in topics:
            topics.insert(0, a["category"])
        topics = topics[:4]
        a["id"] = slug
        a["topics"] = topics
        kept.append(a)

    # Download + resize photos
    final = []
    for i, a in enumerate(kept, 1):
        try:
            data = get(a["image"], timeout=30)
            im = Image.open(io.BytesIO(data)).convert("RGB")
            # center-crop to 3:2 then resize to 1200x800
            w, h = im.size
            target = 3 / 2
            if w / h > target:
                nw = int(h * target)
                im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
            else:
                nh = int(w / target)
                im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
            im = im.resize((1200, 800), Image.LANCZOS)
            fname = f"{a['id']}.jpg"
            im.save(os.path.join(OUT_IMG, fname), "JPEG", quality=78, optimize=True, progressive=True)
        except Exception as e:
            print(f"   skip image {a['id']}: {e}")
            continue
        final.append({
            "id": a["id"],
            "title": a["title"],
            "summary": a["summary"][:420],
            "link": a["link"],
            "source": a["source"],
            "creator": a["creator"],
            "category": a["category"],
            "topics": a["topics"],
            "published": a["published"].strftime("%Y-%m-%dT%H:%M:%SZ"),
            "image": "assets/img/news/" + fname,
        })
        if i % 10 == 0:
            print(f"   images: {i}/{len(kept)}")

    final.sort(key=lambda a: a["published"], reverse=True)
    os.makedirs(os.path.dirname(OUT_DATA), exist_ok=True)
    with open(OUT_DATA, "w", encoding="utf-8") as f:
        f.write("/* Real headlines and photos from public newsroom RSS feeds. Built " +
                datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC") + " */\n")
        f.write("window.PRESSRA_ARTICLES = ")
        json.dump(final, f, ensure_ascii=False, indent=1)
        f.write(";\n")

    cats = {}
    for a in final:
        cats[a["category"]] = cats.get(a["category"], 0) + 1
    srcs = {}
    for a in final:
        srcs[a["source"]] = srcs.get(a["source"], 0) + 1
    print(f"\nTOTAL {len(final)} articles")
    print("categories:", dict(sorted(cats.items(), key=lambda x: -x[1])))
    print("sources:", dict(sorted(srcs.items(), key=lambda x: -x[1])))


if __name__ == "__main__":
    main()
