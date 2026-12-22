from datetime import date
from django.core.management.base import BaseCommand
from django.db import transaction
from rotation.models import Field, Crop, Planting

class Command(BaseCommand):
    help = "Заполнить пустую базу условными демонстрационными данными."

    @transaction.atomic
    def handle(self, *args, **options):
        if Field.objects.exists() or Crop.objects.exists() or Planting.objects.exists():
            self.stdout.write("База не пуста. Данные не изменены.")
            return
        fields = [Field.objects.create(name=n, area=a, soil=s) for n,a,s in [
            ("Северное", 120, "Чернозём"), ("Заречное", 85.5, "Суглинок"),
            ("Восточное", 64, "Чернозём"), ("Лесное", 47.5, "Супесь"),
            ("Приозёрное", 93, "Суглинок"), ("Южное", 110, "Чернозём")]]
        crops = [Crop.objects.create(name=n, family=f, gap=g, color=c) for n,f,g,c in [
            ("Пшеница", "Злаковые", 2, "#b98b42"), ("Горох", "Бобовые", 3, "#538450"),
            ("Подсолнечник", "Астровые", 4, "#d5a223"), ("Кукуруза", "Злаковые", 2, "#c57942"),
            ("Рапс", "Капустные", 3, "#a99c42"), ("Гречиха", "Гречишные", 2, "#8c6384")]]
        year = date.today().year
        rotations = [[0,1,2,0],[1,0,4,0],[3,0,1,4],[4,2,4,1],[5,4,0,3],[2,1,None,5]]
        for field, row in zip(fields, rotations):
            for offset, index in enumerate(row, -2):
                if index is not None:
                    Planting.objects.create(field=field,crop=crops[index],year=year+offset,
                                            status="actual" if offset<0 else "planned")
        self.stdout.write(self.style.SUCCESS("Созданы 6 полей, 6 культур и 23 размещения."))
