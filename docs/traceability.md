# Матрица трассируемости

[← README](../README.md)

Матрица связывает [требования](project-description.md), модели, реализацию и проверки. Методы тестов реально существуют в [tests.py](../backend/rotation/tests.py). Ручные сценарии не выдаются за автотесты.

| Требование | Модели | Реализация | Проверка |
| --- | --- | --- | --- |
| FR-01 Поля | A1, P1, Field | [forms / views](../backend/rotation/views.py) | test_create_update_delete_field, test_invalid_area; поиск – UC-01 |
| FR-02 Культуры | A1, P1, Crop | [models](../backend/rotation/models.py), [React](../frontend/src/App.tsx) | test_crop_validation; редактирование – UC-02 |
| FR-03 Размещения | A21/A23, P2, Planting, BPMN-01 | [models / views](../backend/rotation/views.py) | test_duplicate_field_year, test_invalid_relation_year_status |
| FR-04 Хранение | A23, D3 | [settings](../backend/config/settings.py), [миграция](../backend/rotation/migrations/0001_initial.py) | Перезапуск в [демонстрации](demo.md) |
| FR-05 Предупреждения | A22, P2 | [warnings_by_id](../backend/rotation/services.py) | test_rotation_warning_and_edit, test_history_insert_updates_future_warnings |
| FR-06 Подбор | A22, P2, BPMN-01 | [suggestions_for_year](../backend/rotation/services.py) | test_suggestions_do_not_save_and_consider_future |
| FR-07 Сводка | A3, P3 | [summary](../backend/rotation/services.py) | test_summary_exact_area_and_csv |
| FR-08 CSV | A3, P3 | [export_report / safe_csv](../backend/rotation/views.py) | test_summary_exact_area_and_csv, test_csv_formula_prevention |
| FR-09 Удаление | A1, P1, PROTECT | [models](../backend/rotation/models.py), [views](../backend/rotation/views.py) | test_protected_delete |
| FR-10 Демо | A1, D1–D3 | [seed_demo](../backend/rotation/management/commands/seed_demo.py) | DemoTests.test_seed_repeat |
| NFR-01 Ввод | A21, BPMN-01 | [forms](../backend/rotation/forms.py), [views](../backend/rotation/views.py) | test_bad_json_and_year и тесты ограничений |
| NFR-02 CSRF | Архитектура API | [settings](../backend/config/settings.py), [api.ts](../frontend/src/api.ts) | test_csrf_required |
| NFR-03 Адаптивность | MM-01 / представление | [style.css](../frontend/src/style.css) | Узкий экран; статус в [протоколе](../TESTING.md) |
| NFR-04 Запуск | Архитектура | [requirements](../backend/requirements.txt), [lockfile](../frontend/package-lock.json), [README](../README.md) | Миграция, тесты, npm ci, сборка; [CI](../.github/workflows/checks.yml) |
| NFR-05 Ошибки | BPMN-01 | [api.ts](../frontend/src/api.ts), [App.tsx](../frontend/src/App.tsx) | Сервер – тесты; отображение – ручной сценарий |
| NFR-06 Согласованность | Все модели | README и docs | Относительные ссылки, SVG/XML; [протокол](../TESTING.md) |

Проверок полномочий пользователей нет вместе с авторизацией. Полного автоматического браузерного сценария и нагрузочных тестов пока нет.
