# Вычислительные эксперименты EDEN: Lost Islands

[МетОпт, этап Е](../docs/05_example.md) содержит методику, таблицы и выводы. Запуск из корня:

```sh
shasum -a 256 -c experiments/next-prototype/inputs.sha256
node experiments/next-prototype/compare.mjs
shasum -a 256 -c experiments/next-policies/inputs.sha256
node experiments/next-policies/compare.mjs
shasum -a 256 -c experiments/next-policies/results.sha256
```

- [Поиск и точный перебор](next-prototype/README.md): 360 запусков, исходники, CSV, эталон.
- [Стратегии](next-policies/README.md): 400 симуляций, входные хеши, трассы, результаты.
- Графики `plots/budget.png`, `plots/convergence.png`, `plots/policies.png` построены по результатам описанных здесь экспериментов. Для повторного построения `python3 experiments/scripts/plots.py` (необязательная зависимость Matplotlib; для численных экспериментов Python не нужен).

Для воспроизведения приведённых в отчёте результатов используйте указанные выше сценарии и контрольные суммы.
