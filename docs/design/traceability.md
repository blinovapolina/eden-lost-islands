# 11.4 Матрица трассируемости


Таблица 17 — 11.4 Матрица трассируемости

| Требование | Элемент решения | Компонент | Проверка |
| --- | --- | --- | --- |
| FR-01 | G, О1–О2, параметры линии | ECO.validGenome; B.valid | TC-01; TC-10 |
| FR-02 | Экология | ECO.advance | TC-02; GT-02 |
| FR-03 | Экология | ECO.advance | TC-02; GT-06 |
| FR-04 | Устойчивость | ECO.advance | TC-13; GT-07 |
| FR-05 | Классический GA; интерактивный отбор | SEARCH.genetic; B.cross; V3.previewCross | TC-03; TC-10; GT-01 |
| FR-06 | S_SA, наследуемый шаг SA | SEARCH.annealing; B.seedStep; V3.harvest | TC-04; TC-12; GT-01 |
| FR-07 | Критерии и признаки | SEARCH.evaluateGenome; B.traits; B.seedStep | TC-03; TC-04; TC-07; TC-12 |
| FR-08 | Подтверждение выбора | V3.commitCross; B.commitCross | TC-10; TC-11; GT-01; GT-11 |
| FR-09 | Ресурсы | M.ecoPlant; V3.harvest; UI | TC-02; TC-11; GT-02 |
| FR-10 | Ресурсы | game.mjs, UI запаса | GT-03 |
| FR-11 | Состояние | decodeSave; saved; save; localStorage | TC-11; GT-04 |
| FR-12 | Суточный цикл | game.mjs; ecoStep | GT-05 |
| FR-13 | Обратная связь | game.mjs; gardenUI | GT-06 |
| FR-14 | Устойчивость | wonNow; victory | GT-07 |
| FR-15 | Состояние | Проектируемый менеджер островов | GT-08 |
| FR-16 | Генотип и параметры линии | B.traits; traitCard; showFamily | TC-10; GT-09 |
| FR-17 | Сравнение | CLI; эксперименты наследования | TC-08; TC-14; GT-10 |
| FR-18 | Линии | showJournal; showFamily | GT-09 |
| FR-19 | Декомпозиция | CLI; B.cross; B.seedStep; V3.harvest | TC-05; TC-13; GT-10 |
| FR-20 | Рост | M.ecoLightGrow; UI | GT-02 |
| FR-21 | Вход | next-validation.mjs | TC-06 |
| FR-22 | Связанная схема | next-runner.mjs | TC-05 |
| FR-23 | Выход | next-cli.mjs; next-checks.mjs | TC-07 |
| FR-24 | Отказ | next-runner.mjs; next-cli.mjs | TC-06; TC-07 |
| NFR-01 | RNG и контекст | SEARCH; runner; session.mjs (deriveSeed) | TC-03; TC-04; TC-09; TC-11 |
| NFR-02 | NFE и размер окрестности | SEARCH; runner; B.seedStep | TC-07; TC-12 |
| NFR-03 | Инварианты | ECO; M; V3; save | TC-05; TC-11; GT-04; GT-11 |
| NFR-04 | Валидация | CLI; safeText; storage | TC-06; GT-04; GT-11 |
| NFR-05 | Среда | CLI; browser UI | TC-07; GT-12 |
| NFR-06 | Обратная связь | UI; README | GT-06; GT-10; GT-12 |
| NFR-07 | Декомпозиция | app/core/next; app/core/v3; app/src; build.py | TC-09; TC-10; TC-11 |
| NFR-08 | Учебное задание | Дневник; CLI; преподаватель | GT-10 |
