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

Для воспроизведения расчётных результатов используйте указанные сценарии и контрольные суммы.

## Эксперимент наследования

`node experiments/v3/check.mjs` формирует `experiments/v3/results.json`: 3 стартовые линии × 2 набора параметров × 200 траекторий × 10 шагов. Сравниваются доля изменившихся генотипов, число предложений, принятых ухудшений и конечная температура. Это эксперимент изменчивости, а не полное прохождение сада. [Методика и математическая постановка](../docs/v3/CONTRACT.md).
