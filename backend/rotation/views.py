import csv
import json
from datetime import date
from django.db import IntegrityError, transaction
from django.db.models.deletion import ProtectedError
from django.http import HttpResponse, JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods, require_GET
from .models import Field, Crop, Planting
from .forms import FieldForm, CropForm, PlantingForm
from .services import all_plantings, warnings_by_id, field_json, crop_json, planting_json, summary

ENTITIES = {"fields": (Field, FieldForm, field_json), "crops": (Crop, CropForm, crop_json),
            "plantings": (Planting, PlantingForm, None)}

def error(message, status=400):
    return JsonResponse({"error": message}, status=status)

def parse_year(request):
    try:
        year = int(request.GET.get("year", date.today().year))
        if 2000 <= year <= 2100:
            return year
    except (ValueError, TypeError):
        pass
    return None

@ensure_csrf_cookie
@require_GET
def data(request):
    year = parse_year(request)
    if year is None:
        return error("Год должен быть от 2000 до 2100.")
    fields = list(Field.objects.all())
    crops = list(Crop.objects.all())
    plantings = all_plantings()
    warnings = warnings_by_id(plantings)
    return JsonResponse({"fields": [field_json(f) for f in fields],
                         "crops": [crop_json(c) for c in crops],
                         "plantings": [planting_json(p, warnings) for p in plantings],
                         "summary": summary(fields, crops, plantings, year, warnings)})

@require_http_methods(["POST", "PUT", "DELETE"])
def entity(request, kind, pk=None):
    if kind not in ENTITIES:
        return error("Раздел не найден.", 404)
    model, form_type, serialize = ENTITIES[kind]
    if (request.method == "POST") != (pk is None):
        return error("Некорректный адрес операции.", 405)
    try:
        with transaction.atomic():
            obj = model.objects.filter(pk=pk).first() if pk is not None else None
            if pk is not None and obj is None:
                return error("Запись не найдена.", 404)
            if request.method == "DELETE":
                obj.delete()
                return JsonResponse({"ok": True})
            try:
                payload = json.loads(request.body)
                if not isinstance(payload, dict) or any(isinstance(v, (list, dict, bool)) for v in payload.values()):
                    raise ValueError()
            except (ValueError, UnicodeDecodeError):
                return error("Некорректный JSON.")
            form = form_type(payload, instance=obj)
            if not form.is_valid():
                details = {str(k): [str(m) for m in v] for k, v in form.errors.items()}
                return JsonResponse({"error": "Проверьте введённые данные.", "fields": details}, status=400)
            obj = form.save()
            result = serialize(obj) if serialize else planting_json(obj, warnings_by_id(all_plantings()))
            return JsonResponse(result, status=201 if request.method == "POST" else 200)
    except ProtectedError:
        return error("Запись используется в плане. Сначала удалите связанные размещения.", 409)
    except IntegrityError:
        return error("Такая запись уже существует или нарушает ограничение базы.", 409)

def safe_csv(value):
    """Текст, введённый пользователем, не должен стать формулой Excel."""
    text = str(value)
    return "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) or text.startswith(("\r", "\t")) else text

@require_GET
def export_report(request):
    year = parse_year(request)
    if year is None:
        return error("Год должен быть от 2000 до 2100.")
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="rotation-{year}.csv"'
    response.write("\ufeff")
    writer = csv.writer(response, delimiter=";")
    writer.writerow(["Поле", "Площадь, га", "Год", "Культура", "Статус", "Предупреждения", "Примечание"])
    plantings = all_plantings()
    warnings = warnings_by_id(plantings)
    entries = {p.field_id: p for p in plantings if p.year == year}
    for field in Field.objects.all():
        p = entries.get(field.pk)
        writer.writerow([safe_csv(field.name), str(field.area).replace(".", ","), year,
                         safe_csv(p.crop.name) if p else "", p.get_status_display() if p else "Не назначено",
                         safe_csv(" | ".join(warnings[p.pk])) if p else "", safe_csv(p.notes) if p else ""])
    return response

@require_GET
def suggestions(request):
    from .services import suggestions_for_year
    year = parse_year(request)
    try:
        field_id = int(request.GET.get("field", ""))
    except ValueError:
        return error("Укажите поле.")
    if year is None:
        return error("Год должен быть от 2000 до 2100.")
    field = Field.objects.filter(pk=field_id).first()
    if field is None:
        return error("Поле не найдено.", 404)
    return JsonResponse({"options": suggestions_for_year(field, Crop.objects.all(), all_plantings(), year)})
