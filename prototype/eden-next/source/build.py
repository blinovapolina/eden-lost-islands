from pathlib import Path
import base64,re
root=Path(__file__).resolve().parent
def read(name):return (root/name).read_text(encoding="utf8")
def embed(m):
 f=root/m[0]
 mime={".jpeg":"image/jpeg",".png":"image/png",".ttf":"font/ttf",".webm":"video/webm"}[f.suffix]
 return "data:"+mime+";base64,"+base64.b64encode(f.read_bytes()).decode()
s=read("index.html").replace('<link rel="stylesheet" href="style.css">',"<style>"+read("style.css")+"</style>").replace('<script type="module" src="game.mjs"></script>','<script type="module">'+read("game.mjs")+"</script>")
s=re.sub(r"assets/[0-9]+_[A-Za-z0-9_-]+[.](?:png|jpeg|ttf|webm)",embed,s)
dest=root/"dist"/"EDEN_Next.html"
dest.parent.mkdir(exist_ok=True)
dest.write_bytes(s.replace("\n","\r\n").encode("utf8"))
print(dest)
