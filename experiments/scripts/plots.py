"""Build figures and aggregate tables from the numerical CSV results."""
from pathlib import Path
import csv
from collections import defaultdict
from statistics import mean, median
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

base = Path(__file__).resolve().parents[1]
results, plots = base/'results', base/'plots'
plots.mkdir(exist_ok=True)
def read(name):
    with (results/name).open(encoding='utf-8', newline='') as f: return list(csv.DictReader(f))
def write(name, fields, rows):
    with (results/name).open('w', encoding='utf-8', newline='') as f:
        w=csv.writer(f,lineterminator='\n'); w.writerow(fields); w.writerows(rows)
methods=['GA','SA-soft','SA-strong','GA-SA']
labels=['GA','SA мягкий','SA сильный','GA + SA']
colors=['#64748b','#2c7fb8','#15803d','#ad6c2b']
budgets=[16,32,64]
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':11,'axes.spines.top':False,'axes.spines.right':False,'figure.dpi':160})
comparison=read('comparison.csv'); groups=defaultdict(list)
for r in comparison: groups[(int(r['budget']),r['method'])].append(r)
summary=[]
for b in budgets:
    for m in methods:
        rs=groups[(b,m)]; vs=[float(r['F']) for r in rs]
        summary.append([b,m,len(rs),mean(vs),min(vs),max(vs),sum(int(r['optimum']) for r in rs),mean(float(r['gap']) for r in rs),median(float(r['elapsed_ms']) for r in rs)])
write('comparison-summary.csv',['budget','method','runs','mean_F','min_F','max_F','optimum_count','mean_gap','median_ms'],summary)
fig,ax=plt.subplots(figsize=(8,4.6),layout='constrained')
for m,l,c in zip(methods,labels,colors):
    ax.plot(budgets,[mean(float(r['F']) for r in groups[(b,m)]) for b in budgets],marker='o',label=l,color=c,linewidth=2)
ax.axhline(.615,color='#4b5563',linestyle='--',linewidth=1,label='Точный максимум')
ax.set(title='Качество поиска при разных бюджетах',xlabel='Бюджет оценок (NFE)',ylabel='Среднее лучшее F, 20 запусков',xticks=budgets,ylim=(.40,.64)); ax.grid(alpha=.22); ax.legend(ncol=2,loc='upper left',fontsize=9); fig.savefig(plots/'budget.png');plt.close(fig)
traces=read('convergence.csv'); tg=defaultdict(list)
for r in traces:
    if int(r['budget'])==64: tg[(r['method'],int(r['nfe']))].append(float(r['best_F']))
fig,ax=plt.subplots(figsize=(8,4.6),layout='constrained')
for m,l,c in zip(methods,labels,colors):ax.plot(range(1,65),[mean(tg[(m,n)]) for n in range(1,65)],label=l,color=c,linewidth=2)
ax.axhline(.615,color='#4b5563',linestyle='--',linewidth=1,label='Точный максимум');ax.axvline(32,color='#ad6c2b',linestyle=':',linewidth=1)
ax.set(title='Средняя сходимость при бюджете 64 NFE',xlabel='Число выполненных оценок',ylabel='Лучшее найденное F',ylim=(.40,.64));ax.grid(alpha=.22);ax.legend(loc='upper left',fontsize=9);fig.savefig(plots/'convergence.png');plt.close(fig)
policies=read('policies.csv'); pg=defaultdict(list)
for r in policies:pg[('41–70' if int(r['seed'])<100 else '101–130',r['policy'])].append(r)
ps=[]
for s in ['41–70','101–130']:
    for p in 'ABCDE':
        rs=pg[(s,p)];days=[int(r['daysToRestore']) for r in rs if r['won']=='1'];ps.append([s,p,len(rs),len(days),median(days) if days else '',min(days) if days else '',max(days) if days else '',mean(int(r['nfe']) for r in rs),mean(int(r['dead']) for r in rs),min(int(r['minWater']) for r in rs),max(int(r['minWater']) for r in rs)])
write('policies-summary.csv',['seeds','policy','runs','won','median_days_success','min_days_success','max_days_success','mean_nfe','mean_deaths','min_water','max_min_water'],ps)
fig,ax=plt.subplots(figsize=(8,4.8),layout='constrained');xs=list(range(5))
for idx,(s,col) in enumerate(zip(['41–70','101–130'],['#64748b','#15803d'])):
    wins=[sum(int(r['won']) for r in pg[(s,p)]) for p in 'ABCDE'];bars=ax.bar([x+(-.19 if idx==0 else .19) for x in xs],wins,width=.35,color=col,label='Seed '+s);ax.bar_label(bars,padding=3,fontsize=10)
ax.set(title='Восстановление острова за 20 суток',ylabel='Число успешных запусков из 30',xticks=xs,xticklabels=['A: стартовые','B: случайная','C: GA + SA','D: GA','E: SA'],ylim=(0,35));ax.grid(axis='y',alpha=.2);ax.legend(loc='upper right');fig.savefig(plots/'policies.png');plt.close(fig)
print('matplotlib',matplotlib.__version__)
