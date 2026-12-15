# Вычислительные эксперименты EDEN Next

Текущая версия — прототип. [МетОпт, этап Е](../docs/05_example.md) содержит методику, таблицы и выводы. Запуск из корня:

```sh
shasum -a 256 -c experiments/next-prototype/inputs.sha256
node experiments/next-prototype/compare.mjs
shasum -a 256 -c experiments/next-policies/inputs.sha256
node experiments/next-policies/compare.mjs
shasum -a 256 -c experiments/next-policies/results.sha256
```

- [Поиск и точный перебор](next-prototype/README.md): 360 запусков, исходники, CSV, эталон.
- [Стратегии](next-policies/README.md): 400 симуляций, входные хеши, трассы, результаты.
- Графики `plots/budget.png`, `plots/convergence.png`, `plots/policies.png` относятся только к EDEN Next. Для повторного построения `python3 experiments/scripts/plots.py` (необязательная зависимость Matplotlib; для численных экспериментов Python не нужен).

Прежние `results/`, `scripts/compare.mjs`, `scripts/policies.mjs` временно остаются в переходной ветке для ещё не актуализированной ПрИС. Они не являются текущими результатами МетОпт и подлежат очистке после синхронизации ПрИС и финальной игры. Не объединять численные результаты разных версий. Утверждённый ГДД неизменен.
