"""Build the static demo pages from the canvas screens (.dc.html).

Usage: python3 build.py <folder with the .dc.html files>
Writes one .html page per screen next to this script.
"""
import html
import re
import sys
from pathlib import Path

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent

PAGES = {
    'Main': 'home', 'Plans': 'plans', 'Book': 'book',
    'Portal': 'portal', 'Client': 'client', 'Time': 'timekeeping',
    'PM-Board': 'projects-board', 'PM-List': 'projects-list',
    'PM-MyTasks': 'my-tasks', 'PM-Team': 'team-workload',
}

PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="robots" content="noindex">
<style>
.demo-home{{position:fixed;right:16px;bottom:16px;z-index:50;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 18px;border-radius:99px;background:#15302A;color:#FFFFFF !important;font:600 14px/1 Inter,system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 20px rgba(21,48,42,.25)}}
.demo-home:hover{{background:#24453D}}
.demo-home:focus-visible{{outline:3px solid #E8B04B;outline-offset:2px}}
</style>
</head>
<body>
<div id="app"></div>
<a class="demo-home" href="index.html">&larr; All screens</a>
<template id="screen">
{markup}
</template>
<script type="text/plain" id="screen-logic">
{logic}
</script>
<script src="assets/demo.js"></script>
</body>
</html>
"""


def convert(name: str) -> str:
    src = (SRC / f'{name}.dc.html').read_text(encoding='utf-8')
    title = re.search(r'<title>(.*?)</title>', src, re.S).group(1)
    markup = re.search(r'<x-dc>(.*)</x-dc>', src, re.S).group(1)
    logic = re.search(r'<script type="text/x-dc" data-dc-script[^>]*>(.*?)</script>', src, re.S).group(1)
    for old, new in PAGES.items():
        markup = markup.replace(f'href="{old}.dc.html"', f'href="{new}.html"')
    assert '.dc.html' not in markup, name
    markup = re.sub(r'<sc-(for|if)\b', r'<template data-sc="\1"', markup)
    markup = re.sub(r'</sc-(for|if)>', '</template>', markup)
    assert '</script' not in logic.lower()
    return PAGE.format(title=html.escape(html.unescape(title)), markup=markup.strip(), logic=logic.strip())


for name, slug in PAGES.items():
    (OUT / f'{slug}.html').write_text(convert(name), encoding='utf-8')
    print(f'{name}.dc.html -> {slug}.html')
