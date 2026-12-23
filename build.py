#!/usr/bin/env python3
"""
build.py - turn Obsidian notes into write-up pages.

    1. Copy your notes (.md) into   writeups/_notes/
    2. Run                          python build.py
    3. Upload the changed files to GitHub

For each note it makes writeups/<Name>/<name>.html, copies the images next to it,
and updates posts.json, which feeds the home page and the write-ups page.
Running it again is safe: a note with the same name updates its existing page.

You don't have to copy a note first. This works too:
    python build.py "D:/vault/HackTheBox Labs/DevHub.md"

    --dry-run          say what would happen, change nothing
    --allow-missing    build even if some images can't be found (they are left out)

Everything is worked out from the note. To decide something yourself, put any of
these at the very top of the note:

    ---
    title: DevHub
    date: Oct 2026
    os: Linux
    summary: One or two sentences for the list.
    side: offensive        name colour in the list: offensive is red, defensive is blue
    box: DevHub.png        picture next to the name. A file name, or the address of any
                           player's achievement page for the box, such as
                           https://labs.hackthebox.com/achievement/machine/1629075/903
                           which also tells the script whether the box is retired
    retired: true          adds the "published for a retired machine" line
    draft: true            skips this note
    ---

Needs:  pip install markdown-it-py pillow
"""

import argparse
import datetime
import io
import json
import re
import shutil
import struct
import sys
import urllib.request
from html import escape, unescape
from pathlib import Path
from urllib.parse import quote, unquote

try:
    from markdown_it import MarkdownIt
    from markdown_it.token import Token
except ImportError:
    sys.exit("One library is missing. Run:  pip install markdown-it-py pillow")

ROOT = Path(__file__).resolve().parent
WRITEUPS = ROOT / "writeups"
NOTES = WRITEUPS / "_notes"      # GitHub Pages does not serve folders that start with _

# Where your images live. Searched by file name, first match wins.
IMAGE_FOLDERS = [
    "D:/obisidian/Java shit/gitbook/assets",
    "D:/obisidian/Java shit/assets",
    "C:/Users/Asus/Documents/ShareX/Screenshots",
]
IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".avif", ".bmp"}
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()

PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<script src="../../js/theme.js"></script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%%TITLE%% | Youssef Ashraf</title>
<meta name="description" content="%%SUMMARY%%">
<meta property="og:title" content="%%TITLE%% | Youssef Ashraf">
<meta property="og:description" content="%%SUMMARY%%">
<meta property="og:type" content="article">
<link rel="icon" href="../../assets/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="../../assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&family=Zen+Kaku+Gothic+New:wght@400;500;700&display=swap&text=%20%21%22%23%24%25%26%27%28%29%2A%2B%2C-.%2F0123456789%3A%3B%3C%3D%3E%3F%40ABCDEFGHIJKLMNOPQRSTUVWXYZ%5B%5C%5D%5E_%60abcdefghijklmnopqrstuvwxyz%7B%7C%7D~%E2%80%9C%E2%80%9D%E2%80%98%E2%80%99%E2%80%93%E2%80%94%E2%80%A6%C2%A9%E7%99%BD%E5%93%89%E6%95%A3%E3%82%8C%E5%8D%83%E6%9C%AC%E6%A1%9C%E3%80%81">
<link rel="stylesheet" href="../../css/style.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<header class="topnav">
  <a class="brand" href="../../index.html" aria-label="Youssef Ashraf, home">
    <span class="mark">YA</span>
    <span class="name">Youssef Ashraf</span>
    <span class="kanji" lang="ja">白哉</span>
  </a>
  <button class="menu" id="menu" type="button" aria-expanded="false" aria-controls="navlinks">Menu</button>
  <nav class="navlinks" id="navlinks" aria-label="Main">
    <a href="../../index.html#focus">Focus</a>
    <a href="../../index.html#certs">Certifications</a>
    <a href="../../writeups.html" class="active">Write-ups</a>
    <a href="../../index.html#projects">Projects</a>
    <a href="../../index.html#experience">Experience</a>
    <a href="../../index.html#skills">Skills</a>
    <a href="../../index.html#contact">Contact</a>
  </nav>
  <button class="theme" id="theme" type="button" aria-label="Toggle color theme"><span class="dot"></span><span id="themelabel">Light</span></button>
</header>

<main class="wrap" id="main" tabindex="-1">
  <a class="back" href="../../writeups.html">All write-ups</a>
  <header class="post-head">
    <h1>%%TITLE%%</h1>
    <p class="meta">%%META%%</p>
  </header>
  <article>
%%BODY%%
  </article>
  <p class="article-footer">Written by Youssef Ashraf.%%RETIRED%%</p>
  <footer class="site-footer">
    <span>&copy; <span id="yr">2026</span> Youssef Ashraf</span>
    <span class="nod"><span lang="ja">散れ、千本桜</span> Scatter, Senbonzakura</span>
  </footer>
</main>

<script src="../../js/main.js"></script>
</body>
</html>
"""

RETIRED = " Published for a retired HTB machine, in line with HTB's write-up policy."


# ---------------------------------------------------------------- the note
def read_note(path):
    """Return (settings from the top of the note, the rest of the text)."""
    text = path.read_text(encoding="utf-8-sig", errors="replace").replace("\r\n", "\n")
    m = re.match(r"\s*---[ \t]*\n(.*?)\n---[ \t]*(?:\n|\Z)", text, re.S)
    meta = {}
    if m:
        for line in m.group(1).splitlines():
            kv = re.match(r"([\w-]+)\s*:\s*(.+)", line)
            if kv:
                meta[kv.group(1).lower()] = kv.group(2).strip().strip("\"'")
        text = text[m.end():]
    return meta, text


def yes(value):
    return str(value).lower() in ("true", "yes", "1")


def slugify(text):
    return re.sub(r"[^a-z0-9]+", "", text.lower())


def clean_name(stem):
    """'Voleur Writeup(Kerberos)' -> 'Voleur'"""
    s = stem.replace("_", " ")
    s = re.sub(r"\([^)]*\)|\[[^\]]*\]", " ", s)
    s = re.sub(r"\b(htb|hack ?the ?box|write[ -]?ups?|writups?|walk ?through)\b", " ", s, flags=re.I)
    return re.sub(r"\s+", " ", s).strip(" -–—:")


def nice_date(value):
    m = re.match(r"(\d{4})-(\d{1,2})", value)
    if m and 1 <= int(m.group(2)) <= 12:
        return f"{MONTHS[int(m.group(2)) - 1]} {m.group(1)}"
    m = re.match(r"([A-Za-z]{3})[a-z]*\.? (?:\d{1,2},? )?(\d{4})$", value)
    if m and m.group(1).title() in MONTHS:
        return f"{m.group(1).title()} {m.group(2)}"
    return None


def guess_os(text):
    """Nmap says it outright when it can; otherwise count giveaways."""
    m = re.search(r"\bOS: (Linux|Windows)\b", text) or re.search(
        r"(?i)\b(?:OS|operating system)\**:\**\s*(Linux|Windows)\b", text)
    if m:
        return m.group(1).title()
    win = len(re.findall(r"(?i)evil-winrm|nt authority|kerbero|\bC:\\|domain admin|bloodhound|microsoft-ds|msrpc", text))
    lin = len(re.findall(r"(?i)\bubuntu|\bdebian|openssh|/home/|/root/|www-data|\bsuid\b|/var/www|linpeas", text))
    if max(win, lin) < 3 or win == lin:
        return ""
    return "Windows" if win > lin else "Linux"


def guess_side(text):
    """Sherlocks are Hack The Box's defensive labs. Everything else is treated as offensive."""
    return "defensive" if re.search(r"(?i)\bsherlocks?\b", text) else "offensive"


SECRET = re.compile(r"(?i)\bcreds?\b|credential|passw|\bhash(es)?\b|\bflags?\b|[0-9a-f]{16}|\b[\w.]+ ?[:/] ?\S*\d\S*[!@#$%^&*]")


def guess_summary(body_html, title, system, side):
    """The note's opening paragraph if it reads like an introduction, else a plain sentence.
    Never one that could show a login or a flag."""
    m = re.match(r"\s*<p>(.*?)</p>", body_html, re.S)
    t = re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", m.group(1)))).strip() if m else ""
    t = re.sub(r" ([,.;:])", r"\1", t)
    if len(t) >= 70 and not SECRET.search(t) and not re.search(r"(?i)\b[nr](map|ustscan)\b|\w:.*\w: ", t):
        if len(t) > 190:
            stop = max(t.rfind(". ", 70, 190), t.rfind(", ", 70, 190))
            t = t[:stop].rstrip(" ,.") + "." if stop > 0 else t[:187].rsplit(" ", 1)[0] + "..."
        return t[0].upper() + t[1:]
    kind = "defensive lab" if side == "defensive" else f"{system + ' ' if system else ''}machine"
    return f"A step-by-step walkthrough of {title}, a {kind} on Hack The Box."


# ---------------------------------------------------------------- images
class Images:
    """Finds the images a note uses and gives each one its address on the site."""
    index = None

    def __init__(self, note, slug, title, published=()):
        self.note, self.slug, self.title = note, slug, title
        self.published = published       # images on the current page, in order, if it matches this note
        self.found, self.missing, self.remote, self.reused = [], [], [], []
        self.count = 0

    @classmethod
    def by_name(cls, name):
        if cls.index is None:
            cls.index = {}
            for folder in [WRITEUPS / "_notes", *map(Path, IMAGE_FOLDERS)]:
                if folder.is_dir():
                    for f in sorted(folder.rglob("*")):
                        if f.suffix.lower() in IMAGE_TYPES:
                            cls.index.setdefault(f.name.lower(), f)
        return cls.index.get(name.lower())

    def locate(self, src):
        path = unquote(src)
        path = re.sub(r"^file:/+(?=[A-Za-z]:)", "", path, flags=re.I)
        path = path.split("#")[0].replace("\\", "/")
        near = self.note.parent / path          # an absolute path replaces the folder
        try:
            if near.is_file():
                return near.resolve()
        except OSError:
            pass
        return self.by_name(path.rsplit("/", 1)[-1])

    def tag(self, src, alt):
        self.count += 1
        width = ""
        m = re.search(r"(?:^|\|)\s*(\d+)(?:x\d+)?\s*$", alt)     # Obsidian size: ![[x.png|400]]
        if m:
            width, alt = m.group(1), alt[:m.start()]
        if re.match(r"https?://", src, re.I):
            self.remote.append(src)
            url, size, number = src, "", None
        else:
            path = self.locate(src)
            if not path and self.count <= len(self.published) and self.published[self.count - 1].is_file():
                path = self.published[self.count - 1]
                self.reused.append(path)
            if not path or path.suffix.lower() not in IMAGE_TYPES:
                self.missing.append(unquote(src).replace("\\", "/").rsplit("/", 1)[-1])
                return ""
            if path not in self.found:
                self.found.append(path)
            number = self.found.index(path) + 1
            url = f"images/{self.slug}/{self.filename(number, path)}"
            w, h = png_size(path)
            size = f' width="{w}" height="{h}"' if w else ""
        if not alt.strip() or re.search(r"(?i)^pasted image|^image$|\.\w{3,4}$", alt.strip()):
            alt = f"{self.title} screenshot" + (f" {number}" if number else "")
        style = f' style="width:{width}px"' if width else ""
        return f'<img src="{escape(url)}" alt="{escape(alt.strip())}"{size}{style} loading="lazy">'

    @staticmethod
    def filename(number, path):
        return f"img{number:02d}{path.suffix.lower()}"

    def copy_to(self, folder):
        folder.mkdir(parents=True, exist_ok=True)
        # reused images are in this folder already and may get a new number, so read them first
        held = {p: p.read_bytes() for p in self.reused}
        keep = set()
        for i, path in enumerate(self.found, 1):
            name = self.filename(i, path)
            keep.add(name)
            if path in held:
                (folder / name).write_bytes(held[path])
            else:
                shutil.copyfile(path, folder / name)
        for old in folder.glob("img[0-9][0-9]*.*"):              # left over from an earlier build
            if old.name not in keep:
                old.unlink()


def png_size(path):
    """Width and height stop the page jumping while images load."""
    with open(path, "rb") as f:
        head = f.read(24)
    return struct.unpack(">II", head[16:24]) if head[:8] == b"\x89PNG\r\n\x1a\n" else (0, 0)


# ---------------------------------------------------------------- the box picture
ACHIEVEMENT = re.compile(r"https://labs\.hackthebox\.com/achievement/\w+/\d+/\d+/?$")
AVATAR = re.compile(r"https://[\w.-]+\.(?:htb\.systems|hackthebox\.com)/[\w./-]*/avatar/[\w.-]+\.(?:png|jpe?g|webp)")


def download(url, limit=5_000_000):
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=30) as r:
        data = r.read(limit + 1)
    if len(data) > limit:
        raise ValueError("the file is too large")
    return data


def read_achievement(url, slug):
    """Return (picture address, is the box retired) from a public achievement page."""
    page = download(url).decode("utf-8", "replace")
    name = re.search(r"Owned (.+?) from Hack The Box", page)
    if not name or slugify(name.group(1)) != slug:
        raise ValueError(f"that page is about {name.group(1) if name else 'something else'}")
    picture = AVATAR.search(page)
    if not picture:
        raise ValueError("there is no box picture on that page")
    return picture.group(0), bool(re.search(r">\s*RETIRED\s*<", page))


def save_box(data, target):
    """Check it really is a picture and shrink it: the list shows it at 76 pixels."""
    try:
        from PIL import Image
    except ImportError:
        raise ValueError("one library is missing, run:  pip install pillow") from None
    try:
        img = Image.open(io.BytesIO(data)).convert("RGBA")
    except Exception:
        raise ValueError("the file is not a picture") from None
    img.thumbnail((156, 156), Image.LANCZOS)
    square = Image.new("RGBA", (156, 156))
    square.paste(img, ((156 - img.width) // 2, (156 - img.height) // 2))
    target.parent.mkdir(parents=True, exist_ok=True)
    square.save(target, optimize=True)


def get_box(value, note, slug, page, dry_run, known_retired):
    """Make images/box.png for a note. Returns (site address or None, retired or None, problem or None)."""
    target = page.parent / "images" / "box.png"
    here = quote(target.relative_to(ROOT).as_posix())
    current = here if target.is_file() else None
    retired = None
    try:
        if ACHIEVEMENT.match(value):
            if current and known_retired:
                return current, None, None                      # nothing left to look up
            address, retired = read_achievement(value, slug)
            if current:
                return current, retired, None
            data = None if dry_run else download(address)
        elif re.match(r"https?:", value, re.I):
            raise ValueError("use a file name or a labs.hackthebox.com/achievement/... address")
        elif value:
            path = Images(note, slug, "").locate(value)
            if not path:
                raise ValueError(f"{value} was not found")
            data = path.read_bytes()
        else:
            return current, None, None if current else "no picture yet, add  box:  to the note"
        if not dry_run:
            save_box(data, target)
        return here, retired, None
    except (OSError, ValueError) as e:
        return current, retired, f"box picture: {e}"


# ---------------------------------------------------------------- Obsidian markdown
def strip_comments(text):
    """Remove %%Obsidian comments%%, but leave code alone."""
    parts = re.split(r"(^[ \t>]*```.*?^[ \t>]*```[ \t]*$|`[^`\n]+`)", text, flags=re.S | re.M)
    return "".join(p if i % 2 else re.sub(r"%%.*?%%", "", p, flags=re.S) for i, p in enumerate(parts))


def unclosed_fence(text):
    """Line number of a code block that never ends, or None."""
    opened = None
    for n, line in enumerate(text.split("\n"), 1):
        m = re.match(r"[ \t>]*(`{3,}|~{3,})(.*)", line)
        if not m:
            continue
        if opened is None:
            opened = (n, m.group(1))
        elif m.group(1)[0] == opened[1][0] and len(m.group(1)) >= len(opened[1]) and not m.group(2).strip():
            opened = None
    return opened and opened[0]


def raw(html):
    return Token("html_inline", "", 0, content=html)


def wikilink(state, silent):
    """[[Note]], [[Note|text]], ![[image.png]] and ![[image.png|400]]"""
    m = re.compile(r"(!?)\[\[([^\[\]\n]+(?:\[\d+\][^\[\]\n]*)?)\]\]").match(state.src, state.pos)
    if not m:
        return False
    if not silent:
        target, _, label = m.group(2).partition("|")
        target = target.strip()
        images = state.env["images"]
        if m.group(1) and Path(target).suffix.lower() in IMAGE_TYPES:
            state.push("html_inline", "", 0).content = images.tag(target, label)
        else:
            name, _, heading = target.partition("#")
            url = state.env["pages"].get(slugify(clean_name(name.rsplit("/", 1)[-1])))
            text = escape(label.strip() or heading or name)
            if not name and heading:
                url = "#" + anchor(heading)
            state.push("html_inline", "", 0).content = f'<a href="{escape(url)}">{text}</a>' if url else text
    state.pos = m.end()
    return True


def anchor(text):
    return re.sub(r"[^\w]+", "-", text.lower()).strip("-") or "section"


def dress_text(text, in_link):
    """Plain text: safe HTML, ==highlights==, simple tags and bare links."""
    out = escape(text, quote=False)
    out = re.sub(r"&lt;(br) ?/?&gt;", "<br>", out, flags=re.I)
    out = re.sub(r"&lt;(u|kbd|sub|sup|mark)&gt;(.*?)&lt;/\1&gt;", r"<\1>\2</\1>", out, flags=re.I)
    out = re.sub(r"==(?=\S)([^=\n]+?)(?<=\S)==", r"<mark>\1</mark>", out)
    if not in_link:
        out = re.sub(r"(?<![\w/\"])https?://(?:(?!&[lg]t;)[^\s<])+(?<![.,;:!?)'\"])",
                     lambda m: f'<a href="{m.group(0)}" rel="noopener">{m.group(0)}</a>', out)
    return out


def dress_inline(children, env):
    out, in_link, dead = [], 0, []
    for t in children:
        if t.type == "image":
            alt = "".join(c.content for c in t.children or [])
            out.append(raw(env["images"].tag(t.attrs["src"], alt)))
        elif t.type == "link_open":
            href = t.attrs["href"]
            if re.match(r"https?:", href, re.I):
                t.attrs["rel"] = "noopener"
            elif not re.match(r"mailto:|#", href, re.I):          # a path on your computer
                page = env["pages"].get(slugify(clean_name(Path(unquote(href).split("#")[0]).stem)))
                if page:
                    t.attrs["href"] = page
                else:
                    dead.append(True)
                    continue
            in_link += 1
            dead.append(False)
            out.append(t)
        elif t.type == "link_close":
            if dead.pop():
                continue
            in_link -= 1
            out.append(t)
        elif t.type == "text":
            out.append(raw(dress_text(t.content, in_link)))
        else:
            out.append(t)
    # images are blocks on the page, so a line break beside one is just extra space
    is_img = lambda t: t.type == "html_inline" and t.content.startswith("<img")
    return [t for i, t in enumerate(out) if not (
        t.type in ("softbreak", "hardbreak")
        and (i == 0 or i == len(out) - 1 or is_img(out[i - 1]) or is_img(out[i + 1])))]


def render_fence(self, tokens, idx, options, env):
    """```shell fold:Name  is a closed box, ```php title:shell.php  shows the name."""
    info = unescape(tokens[idx].info).strip()
    code = "\n".join(l.rstrip().replace("\u00a0", " ") for l in tokens[idx].content.rstrip().split("\n"))
    lang = re.match(r"[\w+#-]+(?![\w:+#-])", info)
    cls = f' class="language-{escape(lang.group(0).lower())}"' if lang else ""
    pre = f"<pre><code{cls}>{escape(code, quote=False)}\n</code></pre>\n"
    m = re.search(r"\b(fold|title):\s*(?:\"([^\"]*)\"|(\S*))", info)
    fold = re.search(r"\bfold\b", info)
    name = escape((m.group(2) or m.group(3) or "") if m else "")
    if fold:
        return f"<details>\n<summary>{name or 'Show output'}</summary>\n{pre}</details>\n"
    return (f'<p class="file">{name}</p>\n' if name else "") + pre


def callouts(tokens):
    """> [!info] Title   and   > [!info]- Title  (closed until clicked)"""
    for i, t in enumerate(tokens):
        if t.type != "blockquote_open" or i + 2 >= len(tokens) or tokens[i + 2].type != "inline":
            continue
        kids = tokens[i + 2].children
        first = kids[0].content if kids else ""
        m = re.match(r"\[!(\w+)[^\]]*\]([+-]?)\s*", first)
        if not m:
            continue
        cut = next((n for n, k in enumerate(kids) if k.type in ("softbreak", "hardbreak")), len(kids))
        kids[0].content = first[m.end():]
        title, tokens[i + 2].children = kids[:cut], kids[cut + 1:]
        if not "".join(k.content for k in title).strip():
            title = [Token("text", "", 0, content=m.group(1).capitalize())]
        fold = bool(m.group(2))
        end = next(n for n in range(i, len(tokens))
                   if tokens[n].type == "blockquote_close" and tokens[n].level == t.level)
        open_ = " open" if m.group(2) == "+" else ""
        t.type, t.tag, t.nesting = "callout_open", "", 0
        t.content = f"<details{open_}>\n<summary>" if fold else '<aside class="callout">\n<p class="callout-title">'
        t.meta = {"title": title, "after": "</summary>\n" if fold else "</p>\n"}
        tokens[end].type, tokens[end].nesting = "callout_close", 0
        tokens[end].content = "</details>\n" if fold else "</aside>\n"


def convert(text, env):
    md = MarkdownIt("commonmark", {"html": False, "breaks": True}).enable(["table", "strikethrough"])
    md.validateLink = lambda url: not re.match(r"\s*(javascript|vbscript|data):", url, re.I)
    md.inline.ruler.before("link", "wikilink", wikilink)
    md.add_render_rule("fence", render_fence)
    md.add_render_rule("callout_open", lambda self, ts, i, o, env: ts[i].content + self.renderInline(
        dress_inline(ts[i].meta["title"], env), o, env) + ts[i].meta["after"])
    md.add_render_rule("callout_close", lambda self, ts, i, o, env: ts[i].content)

    tokens = md.parse(strip_comments(text), env)
    # the page already shows the title, so drop it from the top of the note
    if tokens and tokens[0].type == "heading_open" and slugify(env["title"]) in slugify(tokens[1].content):
        del tokens[:3]
    shift = any(t.type == "heading_open" and t.tag == "h1" for t in tokens)
    callouts(tokens)
    used = set()
    for i, t in enumerate(tokens):
        if t.type in ("heading_open", "heading_close") and shift:
            t.tag = f"h{min(6, int(t.tag[1]) + 1)}"
        if t.type == "heading_open":
            base = name = anchor(re.sub(r"[*_`]", "", tokens[i + 1].content))
            n = 2
            while name in used:
                name, n = f"{base}-{n}", n + 1
            used.add(name)
            t.attrs["id"] = name
        if t.type == "inline":
            t.children = dress_inline(t.children, env)
            if i > 1 and tokens[i - 2].type == "list_item_open" and t.children:
                box = re.match(r"\[([ xX])\] ", t.children[0].content)
                if box:
                    t.children[0].content = (
                        f'<input type="checkbox" disabled{" checked" if box.group(1) != " " else ""}> '
                        + t.children[0].content[4:])
    html = md.renderer.render(tokens, md.options, env)
    return re.sub(r"<p>\s*</p>\n?", "", html).strip()


# ---------------------------------------------------------------- build
def load_posts():
    path = ROOT / "posts.json"
    if not path.is_file():
        return []
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        sys.exit(f"posts.json has a mistake on line {e.lineno}, so nothing was changed. Fix it and run this again.")


def build(path, posts, args):
    """Build one note. Returns True if a page was made (or would be)."""
    meta, text = read_note(path)
    if yes(meta.get("draft")) or meta.get("publish", "").lower() == "false":
        print(f"\n{path.name}\n  skipped, marked as a draft")
        return False
    if not text.strip():
        print(f"\n{path.name}\n  skipped, the note is empty")
        return False

    title = clean_name(meta.get("title") or path.stem) or path.stem
    if title.islower() and "title" not in meta:
        title = title.title()
    slug = slugify(title)
    if not slug:
        print(f"\n{path.name}\n  skipped, add a title: line at the top using English letters")
        return False
    post = next((p for p in posts if slugify(Path(unquote(p["url"])).stem) == slug), None)
    if post:                                                     # keep the address and wording it already has
        page = ROOT / unquote(post["url"])
        if "title" not in meta:
            title = re.sub(r"^HTB:\s*", "", post["title"])
    else:
        page = WRITEUPS / re.sub(r"[^\w-]+", "-", title).strip("-") / f"{slug}.html"
    old = post or {}
    old_page = page.read_text(encoding="utf-8") if page.is_file() else ""

    # if an image is gone from your computer, the copy on the current page can stand in for it,
    # but only when page and note have the same number of images, so each one lines up
    in_page = re.findall(r'<img[^>]*?src="([^"]+)"', old_page.partition("<article>")[2])
    in_note = Images(path, slug, title)
    convert(text, {"images": in_note, "pages": {}, "title": title})
    same = len(in_page) == in_note.count
    images = Images(path, slug, title, [(page.parent / unquote(unescape(s))).resolve() for s in in_page] if same else ())
    pages = {}
    for p in posts:
        pages[slugify(Path(unquote(p["url"])).stem)] = "../../" + p["url"]
    body = convert(text, {"images": images, "pages": pages, "title": title})

    system = (meta.get("os") or old.get("platform") or guess_os(text)).title()
    side = meta.get("side", "").lower() or old.get("side") or guess_side(text)
    if side not in ("offensive", "defensive"):
        print(f"\n{path.name}\n  not built, side: must be offensive or defensive")
        args.failed += 1
        return False
    date = nice_date(meta.get("date", "")) or old.get("date")
    if not date:
        # the newest pasted screenshot says when the box was done; a copied file's date may not
        pasted = re.findall(r"Pasted(?: |%20)image(?: |%20)(20\d\d)(0[1-9]|1[0-2])\d{8}", text)
        made = datetime.datetime.fromtimestamp(path.stat().st_mtime)
        year, month = max((int(y), int(m)) for y, m in pasted) if pasted else (made.year, made.month)
        date = f"{MONTHS[month - 1]} {year}"
    summary = meta.get("summary") or meta.get("description") or old.get("summary") or guess_summary(body, title, system, side)
    retired = yes(meta["retired"]) if "retired" in meta else "retired HTB machine" in old_page

    print(f"\n{title}  ({path.name})")
    fence = unclosed_fence(text)
    if fence:
        start = path.read_text(encoding="utf-8-sig", errors="replace").replace("\r\n", "\n").count("\n") - text.count("\n")
        print(f"  ! the code block opened near line {fence + start} never closes, so the rest of the note may look like code")
    if images.missing:
        print(f"  ! {len(images.missing)} image(s) not found:")
        for name in images.missing:
            print(f"      {name}")
        if not args.allow_missing:
            print("  not built. Put them in writeups/_notes/, or run again with --allow-missing to leave them out")
            args.failed += 1
            return False
    if images.remote:
        print(f"  ! {len(images.remote)} image(s) load from other websites and will break if those sites remove them")

    box, box_retired, box_problem = get_box(meta.get("box", ""), path, slug, page, args.dry_run, retired)
    if box_retired is not None:
        if retired and not box_retired:
            print("  ! the note says retired, but Hack The Box says this machine is still active")
        retired = box_retired
    if box_problem:
        print(f"  ! {box_problem}")

    url = quote(page.relative_to(ROOT).as_posix())
    print(f"  page     {page.relative_to(ROOT).as_posix()}{'  (update)' if post else '  (new)'}")
    print(f"  images   {len(images.found)}" + (
        f"  ({len(images.reused)} no longer on this computer, kept from the current page)" if images.reused else ""))
    print(f"  listed   {system or 'unknown system, add os: to the note'}, {date}, {side}")
    print(f"  box      {box or 'none'}")
    print(f"  summary  {summary}")
    if not retired:
        args.unretired.append(title)
    if args.dry_run:
        return True

    images.copy_to(page.parent / "images" / slug)
    line = "Hack The Box" + (f", {system}" if system else "") + f". Published {date}."
    html = PAGE
    for key, value in (("TITLE", escape(title)), ("SUMMARY", escape(summary)), ("META", escape(line)),
                       ("RETIRED", RETIRED if retired else ""), ("BODY", body)):
        html = html.replace(f"%%{key}%%", value)
    page.write_text(html, encoding="utf-8", newline="\n")

    entry = {"title": f"HTB: {title}", "date": date, "tag": old.get("tag", "HackTheBox"),
             "summary": summary, "url": url, "platform": system, "side": side}
    if box:
        entry["image"] = box
    if post:
        posts[posts.index(post)] = entry
    else:
        posts.append(entry)
    return True


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="Turn Obsidian notes into write-up pages.")
    ap.add_argument("notes", nargs="*", help="notes to build (default: every .md in writeups/_notes)")
    ap.add_argument("--dry-run", action="store_true", help="say what would happen, change nothing")
    ap.add_argument("--allow-missing", action="store_true", help="leave out images that can't be found")
    args = ap.parse_args()
    args.failed, args.unretired = 0, []

    if args.notes:
        notes = [Path(n).expanduser().resolve() for n in args.notes]
        for n in notes:
            if not n.is_file():
                sys.exit(f"Not found: {n}")
    else:
        NOTES.mkdir(parents=True, exist_ok=True)
        notes = sorted(NOTES.rglob("*.md"))
        if not notes:
            sys.exit(f"No notes yet. Copy your .md files into {NOTES} and run this again.")

    posts, built, seen = load_posts(), 0, {}
    for note in notes:
        slug = slugify(clean_name(read_note(note)[0].get("title") or note.stem))
        if slug and slug in seen:
            print(f"\n{note.name}\n  skipped, it has the same name as {seen[slug]}")
            args.failed += 1
            continue
        seen[slug] = note.name
        if build(note, posts, args):
            built += 1
            if not args.dry_run:
                (ROOT / "posts.json").write_text(
                    json.dumps(posts, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    done = "would be built" if args.dry_run else "built"
    print(f"\n{built} {done}" + (f", {args.failed} need attention" if args.failed else ""))
    if args.unretired:
        print(f"\nNot marked as retired: {', '.join(args.unretired)}\n"
              "Hack The Box only allows public write-ups of retired machines. Once a machine is retired,\n"
              "add  retired: true  at the top of its note, or give it a box: achievement address and\n"
              "the script checks for you. Until then, don't upload its page.")
    sys.exit(1 if args.failed else 0)


if __name__ == "__main__":
    main()
