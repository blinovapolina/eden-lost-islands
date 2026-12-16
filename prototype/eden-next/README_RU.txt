EDEN: Lost Islands — v3

Автономная сборка: index.html. Исходники: source/.
Полная инструкция, включая контрольный маршрут: ../../START_RU.md.

Из корня репозитория:
  python3 -m http.server 8000 --bind 127.0.0.1
  http://127.0.0.1:8000/prototype/eden-next/

Сборка (Python 3):
  python3 prototype/eden-next/source/build.py
Результат: prototype/eden-next/index.html.

Тесты (Node.js 22):
  node --test app/tests/*.test.mjs
  node tools/verify_v3_modules.mjs

Игрок выбирает потомка после скрещивания. При сборе свежих
семян автоматически выполняется шаг имитации отжига, температура
потомства снижается. Признаки взрослого растения не изменяются.
Математическое ядро: ../../app/core/v3/.
Описание алгоритмов: ../../docs/v3/CONTRACT.md.
