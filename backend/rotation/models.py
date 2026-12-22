from decimal import Decimal
from django.core.validators import MinValueValidator, MaxValueValidator, RegexValidator
from django.db import models

class Field(models.Model):
    """Паспорт поля: уникальное название и площадь."""
    name = models.CharField("Название поля", max_length=80, unique=True)
    area = models.DecimalField("Площадь, га", max_digits=9, decimal_places=2,
                               validators=[MinValueValidator(Decimal("0.01"))])
    soil = models.CharField("Тип почвы", max_length=80, blank=True)
    notes = models.CharField("Примечание", max_length=300, blank=True)

    class Meta:
        ordering = ["name"]
        constraints = [models.CheckConstraint(condition=models.Q(area__gt=0), name="positive_area")]

class Crop(models.Model):
    """Справочник культур и редактируемое учебное правило возврата."""
    name = models.CharField("Культура", max_length=80, unique=True)
    family = models.CharField("Группа", max_length=80)
    gap = models.PositiveSmallIntegerField("Минимальный интервал, лет", default=3,
                                          validators=[MinValueValidator(1), MaxValueValidator(10)])
    color = models.CharField("Цвет", max_length=7, default="#52764d",
                             validators=[RegexValidator(r"^#[0-9a-fA-F]{6}$", "Введите цвет #RRGGBB.")])

    class Meta:
        ordering = ["name"]
        constraints = [models.CheckConstraint(condition=models.Q(gap__gte=1, gap__lte=10), name="valid_gap")]

class Planting(models.Model):
    """Основная культура на одном поле в одном году."""
    class Status(models.TextChoices):
        PLANNED = "planned", "План"
        ACTUAL = "actual", "Факт"
    field = models.ForeignKey(Field, on_delete=models.PROTECT, related_name="plantings")
    crop = models.ForeignKey(Crop, on_delete=models.PROTECT, related_name="plantings")
    year = models.PositiveSmallIntegerField(validators=[MinValueValidator(2000), MaxValueValidator(2100)])
    status = models.CharField(max_length=7, choices=Status.choices, default=Status.PLANNED)
    notes = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["year", "field__name"]
        constraints = [
            models.UniqueConstraint(fields=["field", "year"], name="one_crop_per_field_year"),
            models.CheckConstraint(condition=models.Q(year__gte=2000, year__lte=2100), name="valid_year"),
            models.CheckConstraint(condition=models.Q(status__in=["planned", "actual"]), name="valid_status"),
        ]
