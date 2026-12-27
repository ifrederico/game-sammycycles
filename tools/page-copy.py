"""Makes the copy for a claude.ai page from a project's dist/ and lists what differs from the copy that is up there: page-copy.py <project folder> <folder of the last copy> <new folder> <json with changes>"""
import filecmp, json, os, re, shutil, sys
project, old, new, out = [a.rstrip('/') for a in sys.argv[1:5]]
assert not os.path.exists(new), 'the new folder is there already'
shutil.copytree(project + '/dist', new)
skip = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-640.png']
TEXT = 'Sammy Cycles is a playable pixel-art bicycle game with two rides. In the hills of San Francisco, hold the space bar or a finger to dive, let go to fly over the next hill, and land in line with the slope. In New York, ride out from Harlem to the river with eleven other bikes: steer, swing a baguette, ride on one wheel, and finish near the front to open the next evening.'
page = open(new + '/index.html').read()
lines = page.splitlines(True)
assert sum('rel="manifest"' in l for l in lines) == 1
lines = [l for l in lines if 'rel="manifest"' not in l and 'claude:search' not in l]
lines.insert(6, '    <meta name="claude:search" content="' + TEXT + '">\n')
open(new + '/index.html', 'w').write(''.join(lines))
walk = lambda r: {os.path.relpath(os.path.join(d, f), r) for d, _, fs in os.walk(r) for f in fs if f != '.DS_Store'}
a, b = walk(old), walk(new) - set(skip)
changed = sorted(f for f in b if f not in a or not filecmp.cmp(old + '/' + f, new + '/' + f, shallow=False))
gone = sorted(a - b)
total = sum(os.path.getsize(new + '/' + f) for f in b)
print(len(b), 'files,', round(total / 1e6, 1), 'MB,', len(changed), 'changed or new,', len(gone), 'gone')
print('changed:', [f for f in changed if not f.startswith('audio/')], 'and', sum(f.startswith('audio/') for f in changed), 'sounds'); print('gone:', gone)
json.dump({'files': [{'as': f, 'path': new + '/' + f} for f in changed], 'remove': gone}, open(out, 'w'))
