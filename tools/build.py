"""Bundle the apartment viewer as a local file including drawings and textures."""
from pathlib import Path
import base64, hashlib, json
directory=Path(__file__).resolve().parent.parent
assets={}
urls={}
def versioned(path):
    fp=directory/path
    return path+'?v='+hashlib.sha256(fp.read_bytes()).hexdigest()[:12]
for sub in ['sheets','interior','references','renders','overlays','stairviews','overview']:
    for p in sorted((directory/'assets'/sub).glob('*')):
        if p.suffix.lower() not in ('.jpg','.png','.webp'): continue
        key=p.relative_to(directory).as_posix()
        urls[key]=versioned(key)
        # The self-contained edition carries the JPEG drawing. The web edition
        # also offers the full-resolution PNG as a separate download.
        if key=='assets/overview/levels.png': continue
        assets[key]='data:'+{'.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'}[p.suffix.lower()]+';base64,'+base64.b64encode(p.read_bytes()).decode()
album=next((p.name for p in directory.parent.glob('РД*.pdf')), 'РД_ЖК Настроние_30.07.24.pdf')
manifest='window.ALBUM_FILE='+json.dumps(album,ensure_ascii=False)+';window.ASSETS='+json.dumps(assets)+';'
scripts=['assets/core/three.min.js','phases.js','architecture.js','stairs.js','services.js','guest-layout.js','interior.js','upper-doors.js','viewport.js','interactions.js','room-scenes.js','overlays.js','app.js']
chunks=[manifest]+[(directory/f).read_text('utf-8-sig') for f in scripts]
shell=(directory/'app.tpl').read_text('utf-8-sig').replace('/*STYLE*/',(directory/'interface.css').read_text('utf-8-sig'))
shell=shell.replace('<!--SCRIPTS-->',''.join('<script>'+x.replace('</script','<\\/script')+'</script>\n' for x in chunks))
out=directory/'Модель ремонта.html'
out.write_text(shell,'utf8')
print(out.name,round(out.stat().st_size/1024**2,1),'MB')
# The online edition loads panoramas and PDF previews only when requested.
web=(directory/'app.tpl').read_text('utf-8-sig')
web=web.replace('<style>/*STYLE*/</style>','<link rel="stylesheet" href="'+versioned('interface.css')+'">')
web_manifest='window.ASSETS='+json.dumps(urls,separators=(',',':'))+';'
web=web.replace('<!--SCRIPTS-->','<script>'+web_manifest+'</script>\n'+
                '\n'.join('<script src="'+versioned(f)+'"></script>' for f in scripts))
(directory/'index.html').write_text(web,'utf8')

