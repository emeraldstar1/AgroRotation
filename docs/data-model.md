# ER-модель и словарь данных

[← README](../README.md)

Таблицы соответствуют [models.py](../backend/rotation/models.py) и [миграции](../backend/rotation/migrations/0001_initial.py). Предметных сущностей три.

```mermaid
erDiagram
  FIELD ||--o{ PLANTING : "размещения поля"
  CROP ||--o{ PLANTING : "размещения культуры"
  FIELD {
    bigint id PK
    varchar name UK
    decimal area
    varchar soil
    varchar notes
  }
  CROP {
    bigint id PK
    varchar name UK
    varchar family
    smallint gap
    varchar color
  }
  PLANTING {
    bigint id PK
    bigint field_id FK
    bigint crop_id FK
    smallint year
    varchar status
    varchar notes
  }
```

Каждое размещение связано ровно с одним полем и одной культурой. Поле и культура могут существовать без размещений. Связь многие-ко-многим раскрыта сущностью Planting с годом и статусом.

## Field · rotation_field

| Поле | Тип Django | Назначение и ограничения |
| --- | --- | --- |
| id | BigAutoField | Автоматический первичный ключ |
| name | CharField(80) | Название, обязательное, уникальное |
| area | DecimalField(9,2) | Площадь в га, 0,01–9 999 999,99; CHECK > 0 |
| soil | CharField(80) | Описание почвы, может быть пустым |
| notes | CharField(300) | Примечание, может быть пустым |

## Crop · rotation_crop

| Поле | Тип Django | Назначение и ограничения |
| --- | --- | --- |
| id | BigAutoField | Первичный ключ |
| name | CharField(80) | Название, обязательное, уникальное |
| family | CharField(80) | Группа, обязательная; отдельной таблицы групп нет |
| gap | PositiveSmallIntegerField | Настроенный интервал 1–10 лет; по умолчанию 3; CHECK |
| color | CharField(7) | HEX #RRGGBB; по умолчанию #52764d; проверка регулярным выражением |

## Planting · rotation_planting

| Поле | Тип Django | Назначение и ограничения |
| --- | --- | --- |
| id | BigAutoField | Первичный ключ |
| field_id | ForeignKey(Field) | Обязательная ссылка, PROTECT, индекс FK |
| crop_id | ForeignKey(Crop) | Обязательная ссылка, PROTECT, индекс FK |
| year | PositiveSmallIntegerField | Год 2000–2100, CHECK |
| status | CharField(7) | planned («План») / actual («Факт»), CHECK; по умолчанию planned |
| notes | CharField(300) | Примечание, может быть пустым |

`one_crop_per_field_year` обеспечивает уникальность `(field_id, year)`. Культура может выращиваться на разных полях в одном году.

## Целостность и особенности

- API проверяет ввод через ModelForm; ограничения миграции дополнительно защищают БД.
- Удаление связанного поля или культуры вызывает ProtectedError; API возвращает 409.
- Предупреждения, варианты и сводки вычисляются, а не сохраняются таблицами.
- В Planting нет снимка площади, группы и интервала. Изменение справочников может изменить исторические отчёты и предупреждения.
- Рабочая SQLite не публикуется в Git. Демонстрационные записи создаёт seed_demo.
