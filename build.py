"""Build the pages from src/ (a plain concatenation), in two editions.

Source between @dm markers is for the DM only (the Amber Moon and its 9179 pass):
  /*@dm*/ ... /*@end*/  in JS and CSS,  <!--@dm--> ... <!--@end-->  in HTML,
  /*@dm*/ dm text /*@end*//*@player player text*/  to swap a value (the source stays valid JS for Node).

  site/index.html            player edition, full HTML document; Cloudflare deploys only site/ (wrangler.jsonc)
  site/dm/index.html         DM edition, full HTML document; served at /dm, open to anyone with the address
  dm/moons-of-ganthia.html   DM edition as a full document with the Claude artifact's meta tags; the form published as the artifact

The player page never links to /dm, and the DM page asks search engines not to list it.
dm/ is gitignored.
"""
import re
import sys
from pathlib import Path

root = Path(__file__).parent
src = root / "src"
MARK = re.compile(r"(?:/\*|<!--)@dm(?:\*/|-->)(.*?)(?:/\*|<!--)@end(?:\*/|-->)", re.S)
PLAYER = re.compile(r"/\*@player (.*?)\*/", re.S)
# words that must never reach the player edition
LEAKS = ("amber", "lure", "sinclair", "impact", "chronomancy", "@dm", "@player", "@end")

def edition(text, dm):
    text = MARK.sub(lambda m: m.group(1) if dm else "", text)
    return PLAYER.sub(lambda m: "" if dm else m.group(1), text)

def fragment(dm):
    head, body = (edition((src/f).read_text(), dm) for f in ("head.html", "body.html"))
    script = ("<script>\n" + edition((src/"core.js").read_text(), dm) + "\n"
              + (src/"places.js").read_text() + "\n"
              + edition((src/"app.js").read_text(), dm) + "\n</script>\n")
    return head, body, script

# what the Claude artifact gallery and search read about the page (shown to anyone who can open it)
SEARCH = ("An animated night sky over the planet Ganthia with its moons, an orrery of their orbits, and a flat map "
          "and globe of their ley lines. Pick a year, date, hour and latitude, play the nights forward and look around "
          "the sky. A dark observatory look with a moon roster and brass-edged controls; a fantasy planetarium and "
          "moon-phase calendar.")

def document(head, body, script, artifact=False, unlisted=False):
    """A full HTML document. artifact=True keeps the Claude artifact's meta tags (viewport-fit sides, search text).
    unlisted=True asks search engines not to list the page."""
    doc_head = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
                '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
                '<meta name="description" content="Moons of Ganthia: the sky, orrery and ley lines of Ganthia\'s moons.">\n')
    if artifact:
        head = head.replace('</title>\n', f'</title>\n<meta name="claude:search" content="{SEARCH}">\n', 1)
    else:
        head = head.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '')
    if unlisted:
        doc_head += '<meta name="robots" content="noindex,nofollow">\n'
    return (doc_head + head + '<style>html,body{margin:0}</style>\n</head>\n<body>\n' + body + script + '</body>\n</html>\n')

def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)
    print(f"wrote {path.relative_to(root)}, {len(text.encode())} bytes")

player = document(*fragment(dm=False))
found = [w for w in LEAKS if w in player.lower()]
if found:
    sys.exit(f"!! player edition NOT written: it still contains {', '.join(found)}")
write(root / "site" / "index.html", player)

dm = fragment(dm=True)
write(root / "site" / "dm" / "index.html", document(*dm, unlisted=True))
write(root / "dm" / "moons-of-ganthia.html", document(*dm, artifact=True))
