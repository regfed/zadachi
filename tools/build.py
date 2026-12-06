#!/usr/bin/env python3
"""Збирає PWA (dist/) з файлів Apps Script (../src). Використання: build.py API_URL VERSION"""
import re, sys, os, shutil
SRC = os.path.join(os.path.dirname(__file__), '..', 'src')
HERE = os.path.dirname(os.path.abspath(__file__))
api_url, version = sys.argv[1], sys.argv[2]

def read(name): return open(os.path.join(SRC, name), encoding='utf-8').read()

def expand(html):
    return re.sub(r"<\?!=\s*include\('([^']+)'\);\s*\?>", lambda m: expand(read(m.group(1) + '.html')), html)

html = expand(read('Index.html'))
shim = open(os.path.join(HERE, 'shim.js'), encoding='utf-8').read().replace('__API_URL__', api_url)
after = open(os.path.join(HERE, 'after.js'), encoding='utf-8').read()

init_tag = re.search(r"<script>window\.INITIAL_DATA = <\?!= initialData \?>;</script>", html)
assert init_tag, 'INITIAL_DATA tag not found'
html = html.replace(init_tag.group(0), '<script>\n' + shim + '\n</script>')
assert '<?' not in html, 'unexpanded scriptlet'

head = '''  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#16171b">
  <title>Задачі</title>
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="icon" href="icon-192.png">
  <link rel="apple-touch-icon" href="apple-touch-icon.png">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
'''
html = html.replace('<base target="_top">', head.strip('\n'), 1)
i = html.rfind('</body>')
assert i > 0
html = html[:i] + '<script>\n' + after + '\n</script>\n' + html[i:]

out = os.path.join(HERE, 'dist')
shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
open(os.path.join(out, 'sw.js'), 'w', encoding='utf-8').write(
    open(os.path.join(HERE, 'sw.js'), encoding='utf-8').read().replace('__VERSION__', version))
for f in ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']:
    shutil.copy(os.path.join(HERE, f), out)
open(os.path.join(out, '.nojekyll'), 'w').write('')
print('built', len(html), 'bytes')
