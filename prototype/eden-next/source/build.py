from pathlib import Path
import argparse,base64,re
root=Path(__file__).resolve().parent
def read(name):return (root/name).read_text(encoding="utf8")
def embed(m):
 f=root/m[0]
 mime={".jpeg":"image/jpeg",".png":"image/png",".ttf":"font/ttf",".webm":"video/webm"}[f.suffix]
 return "data:"+mime+";base64,"+base64.b64encode(f.read_bytes()).decode()
def factory(name, export):
 source=read("../../../app/core/v3/"+name+".mjs")
 source=re.sub(r"^import .*;\n", "", source, flags=re.MULTILINE)
 source=re.sub(r"^export default .*;\n?", "", source, flags=re.MULTILINE)
 return source.replace("export function "+export, "function "+export)

game=re.sub(r"^import .*;\n", "", read("game.mjs"), flags=re.MULTILINE)
marker="/* EDEN v3 factories */"
factories=factory("breeding","createBreeding")+factory("session","createBreedingSession")
game=game.replace(marker, marker+"\n"+factories)
s=read("index.html").replace('<link rel="stylesheet" href="style.css">',"<style>"+read("style.css")+"</style>").replace('<script type="module" src="game.mjs"></script>','<script type="module">'+game+"</script>")
s=re.sub(r"assets/[0-9]+_[A-Za-z0-9_-]+[.](?:png|jpeg|ttf|webm)",embed,s)
parser=argparse.ArgumentParser(description="Build the standalone EDEN v3 game")
parser.add_argument("--output", type=Path, default=root.parent/"index.html")
dest=parser.parse_args().output.resolve()
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_bytes(s.encode("utf8"))
print(dest)
