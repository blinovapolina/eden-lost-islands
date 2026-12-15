"""Plot the EDEN Next prototype results; optional Matplotlib dependency."""
from pathlib import Path
import subprocess, json, csv
R=Path(__file__).resolve().parents[2]
rows=list(csv.DictReader((R/'experiments/next-prototype/summary.csv').open()))
rga,rsa,rch=[json.loads(subprocess.check_output(['node',str(R/'app/src/next-cli.mjs'),str(R/f'app/data/next-{x}.json')],text=True)) for x in ('ga','sa','chain')]
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':10,'axes.spines.top':False,'axes.spines.right':False})
plotdir=R/'experiments/plots';plotdir.mkdir(parents=True,exist_ok=True)
fig,axs=plt.subplots(1,3,figsize=(10.5,3.8),sharey=True)
for ax,case,title in zip(axs,['ga-water','sa-nectar-soft','sa-nectar-strong'],['GA · вода','SA · мягкий','SA · сильный']):
 rr=[r for r in rows if r['case']==case];
 for m,col,name in [(rr[0]['method'],'#366747','Метод'),('random-feasible','#8a8a8a','Случайный')]:
  q=[r for r in rr if r['method']==m];ax.plot([int(r['budget']) for r in q],[5*int(r['hits']) for r in q],marker='o',label=name,color=col)
 ax.set_title(title);ax.set_xticks([16,32,64]);ax.set_ylim(-3,105);ax.set_xlabel('Лимит NFE');ax.grid(axis='y',alpha=.25)
axs[0].set_ylabel('Точный максимум, %');axs[-1].legend(loc='lower right',fontsize=8);fig.tight_layout();fig.savefig(plotdir/'budget.png',dpi=180);plt.close(fig)
fig,axs=plt.subplots(1,3,figsize=(10.5,3.8),sharey=True)
for ax,r,title in zip(axs,[rga,rsa,rch['stages'][-1]],['GA · вода','SA · нектар','GA · плоды (цепочка)']):
 vals=[x['f'] for x in r['trace']];mx=[max(vals[:i+1]) for i in range(len(vals))];ax.step(range(1,len(mx)+1),mx,where='post',color='#366747');ax.set_title(title);ax.set_xlabel('NFE');ax.grid(alpha=.22);ax.set_ylim(0,1.05)
axs[0].set_ylabel('Максимум оценок к шагу');fig.tight_layout();fig.savefig(plotdir/'convergence.png',dpi=180);plt.close(fig)
fig,ax=plt.subplots(figsize=(8,3.4));labels=['Исходные сорта','Только GA','Только SA','GA + SA','Случайные исследования'];pol=list(csv.DictReader((R/'experiments/next-policies/summary.csv').open())); vals=[sum(int(x['wins']) for x in pol if x['mode']==m) for m in ['starter','ga-only','sa-only','hybrid','random-research']];ax.barh(labels,vals,color='#437553');ax.invert_yaxis();ax.set_xlim(0,88);ax.set_xlabel('Восстановления из 80');ax.grid(axis='x',alpha=.22);[ax.text(v+1,i,str(v),va='center') for i,v in enumerate(vals)];fig.tight_layout();fig.savefig(plotdir/'policies.png',dpi=180);plt.close(fig)
