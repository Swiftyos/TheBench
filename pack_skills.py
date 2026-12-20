"""Run from the site root after changing the engineering skills."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path('.agents/skills')
phases = 'process concept requirements standards architecture sizing cad electronics simulation drawings bom dfm cam assembly verification pilot release'.split()
names = [family + '-' + phase for family in ('engineering', 'robot') for phase in phases]
names += ['engineering-render', 'engineering-video', 'engineering-web-gif']
files = []
for name in names:
    folder = root / name
    files.append(folder / 'SKILL.md')
    if name.endswith('-process'):
        files.extend([folder / 'project.py', folder / 'references.md'])
        files.extend(sorted(p for p in (folder / 'templates').iterdir() if p.suffix in {'.csv', '.md'}))
for script in ['render/scripts/studio.py', 'render/scripts/annotate.py', 'video/scripts/crt.py', 'web-gif/scripts/web_gif.py']:
    files.append(root / ('engineering-' + script))
contents = {p.relative_to(root.parent).as_posix(): p.read_bytes() for p in files}
with ZipFile('assets/engineering-skills.zip', 'w') as archive:
    for path, data in contents.items():
        archive.writestr(ZipInfo(path), data, compress_type=ZIP_DEFLATED)
print(len(names), 'skills,', len(contents), 'files')
