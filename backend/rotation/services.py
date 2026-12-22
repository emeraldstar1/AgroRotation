from .models import Planting

def warnings_by_id(plantings):
    """Сравниваем записи с прошлым на том же поле, включая плановые сезоны."""
    history = {}
    result = {}
    for entry in sorted(plantings, key=lambda p: (p.field_id, p.year)):
        previous = history.setdefault(entry.field_id, [])
        warnings = []
        same = next((p for p in reversed(previous) if p.crop_id == entry.crop_id), None)
        if same and entry.year - same.year < entry.crop.gap:
            warnings.append(f"{entry.crop.name}: повтор через {entry.year-same.year} г.; настроенный интервал — {entry.crop.gap} г.")
        if previous:
            last = previous[-1]
            if entry.year - last.year == 1 and last.crop.family.casefold() == entry.crop.family.casefold():
                warnings.append(f"Культуры одной группы ({entry.crop.family}) два года подряд.")
        result[entry.pk] = warnings
        previous.append(entry)
    return result

def field_json(f):
    return {"id": f.pk, "name": f.name, "area": float(f.area), "soil": f.soil, "notes": f.notes}

def crop_json(c):
    return {"id": c.pk, "name": c.name, "family": c.family, "gap": c.gap, "color": c.color}

def planting_json(p, warnings):
    return {"id": p.pk, "field": p.field_id, "crop": p.crop_id, "year": p.year,
            "status": p.status, "notes": p.notes, "warnings": warnings.get(p.pk, [])}

def all_plantings():
    return list(Planting.objects.select_related("field", "crop"))

def summary(fields, crops, plantings, year, warnings):
    from decimal import Decimal
    total = sum((f.area for f in fields), Decimal(0))
    selected = [p for p in plantings if p.year == year]
    assigned = sum((p.field.area for p in selected), Decimal(0))
    actual = sum((p.field.area for p in selected if p.status == "actual"), Decimal(0))
    distribution = []
    for c in crops:
        area = sum((p.field.area for p in selected if p.crop_id == c.pk), Decimal(0))
        if area:
            distribution.append({"id": c.pk, "name": c.name, "area": float(area), "color": c.color})
    return {"year": year, "total_area": float(total), "assigned_area": float(assigned),
            "free_area": float(total-assigned), "actual_area": float(actual),
            "field_count": len(fields), "assigned_count": len(selected),
            "warning_count": sum(bool(warnings.get(p.pk)) for p in selected),
            "distribution": sorted(distribution, key=lambda x: -x["area"])}

def suggestions_for_year(field, crops, records, year):
    """Проверяем каждый вариант, не записывая его в БД."""
    current = [p for p in records if p.field_id == field.pk]
    baseline = warnings_by_id(current)
    other_years = [p for p in current if p.year != year]
    options = []
    for c in crops:
        candidate = Planting(pk=-1, field=field, crop=c, year=year, status="planned")
        updated = warnings_by_id([*other_years, candidate])
        problems = list(updated[-1])
        for p in other_years:
            if p.year > year:
                new_warnings = [w for w in updated[p.pk] if w not in baseline.get(p.pk, [])]
                problems.extend(f"{p.year}: {w}" for w in new_warnings)
        options.append({"crop_id": c.pk, "name": c.name, "warnings": problems})
    return sorted(options, key=lambda x: (len(x["warnings"]), x["name"]))
