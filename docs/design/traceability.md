# 11.4 Матрица трассируемости


Таблица 17 — 11.4 Матрица трассируемости

| Требование | Элемент решения | Компонент | Проверка |
| --- | --- | --- | --- |
| FR-01 | G, О1–О2 | ECO.validGenome | TC-01 |
| FR-02 | Экология | ECO.advance | TC-02; GT-02 |
| FR-03 | Экология | ECO.advance | TC-02; GT-06 |
| FR-04 | Устойчивость | ECO.advance | TC-08; GT-07 |
| FR-05 | S_GA, область GA | SEARCH.search; genetic | TC-03; GT-01 |
| FR-06 | S_SA, область SA | SEARCH.search; annealing | TC-04; GT-01 |
| FR-07 | S_GA, S_SA | SEARCH.evaluateGenome | TC-03; TC-04; TC-07 |
| FR-08 | Применение | M.ecoCommit | TC-05; GT-01; GT-11 |
| FR-09 | Ресурсы | M.ecoPlant; ecoHarvest; UI | TC-02; GT-02 |
| FR-10 | Ресурсы | game.mjs, UI запаса | GT-03 |
| FR-11 | Состояние | saved; save; localStorage | GT-04 |
| FR-12 | Суточный цикл | game.mjs; ecoStep | GT-05 |
| FR-13 | Обратная связь | game.mjs; gardenUI | GT-06 |
| FR-14 | Устойчивость | wonNow; victory | GT-07 |
| FR-15 | Состояние | Проектируемый менеджер островов | GT-08 |
| FR-16 | Генотип | traitCard; showFamily | GT-09 |
| FR-17 | Сравнение | CLI; сравнение в учебном задании | TC-08; GT-10 |
| FR-18 | Линии | showJournal; showFamily | GT-09 |
| FR-19 | Декомпозиция | CLI; игровые сценарии | TC-05; GT-10 |
| FR-20 | Рост | M.ecoLightGrow; UI | GT-02 |
| FR-21 | Вход | next-validation.mjs | TC-06 |
| FR-22 | Связанная схема | next-runner.mjs | TC-05 |
| FR-23 | Выход | next-cli.mjs; next-checks.mjs | TC-07 |
| FR-24 | Отказ | next-runner.mjs; next-cli.mjs | TC-06; TC-07 |
| NFR-01 | RNG | SEARCH; runner | TC-03; TC-04; TC-09 |
| NFR-02 | NFE | SEARCH; runner | TC-07 |
| NFR-03 | Инварианты | ECO; M; save | TC-05; GT-04; GT-11 |
| NFR-04 | Валидация | CLI; safeText; storage | TC-06; GT-04; GT-11 |
| NFR-05 | Среда | CLI; browser UI | TC-07; GT-12 |
| NFR-06 | Обратная связь | UI; README | GT-06; GT-10; GT-12 |
| NFR-07 | Декомпозиция | app/core/next; app/src | TC-09 |
| NFR-08 | Учебное задание | Дневник; CLI; преподаватель | GT-10 |
