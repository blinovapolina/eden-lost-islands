# Вычислительные эксперименты EDEN: Lost Islands

Описание постановки, исходных данных, результатов и ограничений экспериментов: [docs/05_example.md](../docs/05_example.md).

## Воспроизведение

Запускать из корня репозитория. Числовые расчёты используют Node.js 22.16.0 и стандартную библиотеку, без установки сторонних пакетов. Все эксперименты импортируют `app/core/eco.mjs` и `app/core/search.mjs`. Математическое ядро не дублируется.

```sh
mkdir -p experiments/results
node --test app/tests/*.test.mjs > experiments/results/unit-tests.txt
node app/src/cli.mjs app/data/example-ga.json > experiments/results/example-ga.json
node app/src/cli.mjs app/data/example-sa.json > experiments/results/example-sa.json
node app/src/cli.mjs app/data/example-chain.json > experiments/results/example-chain.json
node experiments/scripts/compare.mjs
node experiments/scripts/policies.mjs > experiments/results/policies.csv
```

Проверка ошибочного входа (ожидается код 2):

```sh
node app/src/cli.mjs app/data/example-invalid.json
```

Для повторного построения PNG и агрегированных таблиц необходим Python с `matplotlib==3.10.8`. Готовые графики включены; Python не нужен для запуска приложения или числовых экспериментов.

```sh
python3 -m pip install matplotlib==3.10.8
python3 experiments/scripts/plots.py
```

## Содержимое

| Файл | Назначение |
|---|---|
| `scripts/compare.mjs` | Перебор 12288 комбинаций, вычисление 5308 допустимых, 240 сравнительных запусков с одинаковым контекстом, проверка всех оценённых генотипов и трасс |
| `scripts/policies.mjs` | 300 испытаний пяти фиксированных политик восстановления; семенной инвентарь стенда, без транзакций сохранения |
| `scripts/plots.py` | Построение графиков и расчёт агрегатов из CSV |
| `results/example-*.json` | Полный вывод CLI для трёх контрольных сценариев |
| `results/exhaustive.csv`, `exhaustive.json` | Все допустимые генотипы, критерии, расход воды, точный максимум и максимизаторы |
| `results/comparison.csv`, `comparison-summary.csv` | 240 запусков, генотипы, разрывы, бюджеты, итерации и агрегаты |
| `results/convergence.csv` | Лучшее значение F после каждой оценки |
| `results/policies.csv`, `policies-summary.csv` | Исходные результаты 300 испытаний и сводные показатели |
| `results/unit-tests.txt`, `invalid-input.txt` | Журналы проверок |
| `results/core-sha256.txt` | Контрольные суммы использованного ядра (проверка `shasum -a 256 -c experiments/results/core-sha256.txt` на macOS) |
| `plots/*.png` | Графики для академического документа |

## Условия интерпретации

Время выполнения зависит от среды. Остальные результаты детерминированы при неизменных входах и ядре. Бюджет относится к отдельному вызову поиска; комбинированное сравнение выделяет половину общего бюджета каждому методу. Связанный сценарий с выращиванием использует отдельные бюджеты 32+32+8. Результаты не доказывают превосходство гибрида над простым выбором исходных сортов; модели поведения игроков и полноценные игровые транзакции не входят в эксперимент.
