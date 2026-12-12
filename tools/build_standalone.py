"""Build an offline HTML demo from the same app modules and pixel assets."""
from pathlib import Path
import base64, json, re
root=Path(__file__).resolve().parents[1]
app=root/'app'
def data(p):
    mime={'.jpg':'image/jpeg','.png':'image/png','.webm':'video/webm'}[p.suffix]
    return 'data:'+mime+';base64,'+base64.b64encode(p.read_bytes()).decode()
model=(app/'model.mjs').read_text()
# Convert ESM into an isolated object for the single-file build.
exports=re.findall(r'export (?:const|function)\s+(\w+)',model)
# Multiple declarations in first line.
exports += ['COST','NAMES','BUDGET','SOURCE_COST','LIMIT']
model=model.replace('export ','')
model='const M=(()=>{\n'+model+'\nreturn {'+','.join(dict.fromkeys(exports))+'};})();\n'
js=(app/'game.mjs').read_text().replace("import * as M from './model.mjs';",model)
assets={p.stem:data(p) for p in sorted((root/'assets/sprites').glob('*.png'))}
island={str(p.relative_to(root/'assets/island01').with_suffix('')):data(p)
        for p in sorted((root/'assets/island01').rglob('*.png'))}
js='const EMBEDDED='+json.dumps(assets,separators=(',',':'))+';\n'+js
js=js.replace("im.src=path+name+'.png'",'im.src=EMBEDDED[name]').replace('${path}${icon}.png','${EMBEDDED[icon]}')
island_loader="return '../assets/island01/'+key+'.png'"
assert island_loader in js
# Dynamic world and toolbar keys are loaded from the approved island directory.
js='const ISLAND_EMBEDDED='+json.dumps(island,separators=(',',':'))+';\n'+js.replace(island_loader,'return ISLAND_EMBEDDED[key]')
js=js.replace('../assets/intro.webm',data(root/'assets/intro.webm'))
def embed_refs(source):
    def replace(match):
        relative=match.group(1)
        return data(root/relative)
    return re.sub(r"\.\./((?:assets|docs/design)/[\w/.-]+\.(?:jpg|png))",replace,source)
css=embed_refs((app/'style.css').read_text())
html=embed_refs((app/'index.html').read_text())
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>').replace('<script type="module" src="game.mjs"></script>','<script type="module">'+js+'</script>')
(root/'EDEN_demo.html').write_text(html)
