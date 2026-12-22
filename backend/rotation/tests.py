import json
from datetime import date
from django.test import TestCase, Client
from django.core.management import call_command
from .models import Field, Crop, Planting

class ApiTests(TestCase):
    def setUp(self):
        self.field = Field.objects.create(name="Тестовое", area="12.25")
        self.crop = Crop.objects.create(name="Пшеница", family="Злаковые", gap=3)
        self.client = Client()
    def post(self, url, data):
        return self.client.post(url, json.dumps(data), content_type="application/json")
    def planting(self, year, status="planned", crop=None):
        return {"field": self.field.pk,"crop": (crop or self.crop).pk,
                "year": year,"status":status,"notes":""}
    def test_create_update_delete_field(self):
        r=self.post("/api/fields/",{"name":"Второе","area":"5.50","soil":"Чернозём","notes":""})
        self.assertEqual(r.status_code,201)
        pk=r.json()["id"]
        self.assertEqual(self.client.put(f"/api/fields/{pk}/",json.dumps({"name":"Новое","area":"6","soil":"","notes":""}),content_type="application/json").status_code,200)
        self.assertEqual(Field.objects.get(pk=pk).name,"Новое")
        self.assertEqual(self.client.delete(f"/api/fields/{pk}/").status_code,200)
    def test_invalid_area(self):
        self.assertEqual(self.post("/api/fields/",{"name":"Ноль","area":0}).status_code,400)
    def test_crop_validation(self):
        self.assertEqual(self.post("/api/crops/",{"name":"Горох","family":"Бобовые","gap":0,"color":"#000000"}).status_code,400)
        self.assertEqual(self.post("/api/crops/",{"name":"Горох","family":"Бобовые","gap":3,"color":"invalid"}).status_code,400)
    def test_duplicate_field_year(self):
        self.assertEqual(self.post("/api/plantings/",self.planting(2026)).status_code,201)
        self.assertEqual(self.post("/api/plantings/",self.planting(2026)).status_code,400)
        self.assertEqual(Planting.objects.count(),1)
    def test_invalid_relation_year_status(self):
        data=self.planting(2026); data["field"]=999999
        self.assertEqual(self.post("/api/plantings/",data).status_code,400)
        self.assertEqual(self.post("/api/plantings/",self.planting(2101)).status_code,400)
        self.assertEqual(self.post("/api/plantings/",self.planting(2026,"invalid")).status_code,400)
    def test_rotation_warning_and_edit(self):
        self.post("/api/plantings/",self.planting(2025,"actual"))
        response=self.post("/api/plantings/",self.planting(2026))
        self.assertEqual(len(response.json()["warnings"]),2)
        pk=response.json()["id"]
        new=Crop.objects.create(name="Горох",family="Бобовые",gap=3)
        r=self.client.put(f"/api/plantings/{pk}/",json.dumps(self.planting(2026,crop=new)),content_type="application/json")
        self.assertEqual(r.status_code,200); self.assertEqual(r.json()["warnings"],[])
        self.assertEqual(self.client.get("/api/data/?year=2026").json()["summary"]["warning_count"],0)
    def test_history_insert_updates_future_warnings(self):
        self.post("/api/plantings/",self.planting(2028))
        self.post("/api/plantings/",self.planting(2027,"actual"))
        self.assertEqual(self.client.get("/api/data/?year=2028").json()["summary"]["warning_count"],1)
    def test_protected_delete(self):
        self.post("/api/plantings/",self.planting(2026))
        self.assertEqual(self.client.delete(f"/api/fields/{self.field.pk}/").status_code,409)
        self.assertEqual(self.client.delete(f"/api/crops/{self.crop.pk}/").status_code,409)
    def test_summary_exact_area_and_csv(self):
        Field.objects.create(name="Свободное",area="3.75")
        self.post("/api/plantings/",self.planting(2026,"actual"))
        data=self.client.get("/api/data/?year=2026").json()["summary"]
        self.assertEqual((data["total_area"],data["assigned_area"],data["free_area"],data["actual_area"]),(16,12.25,3.75,12.25))
        self.assertEqual(data["distribution"][0]["area"],12.25)
        r=self.client.get("/api/report.csv?year=2026")
        self.assertIn("Свободное",r.content.decode("utf-8-sig"))
        self.assertIn("12,25",r.content.decode("utf-8-sig"))
    def test_csrf_required(self):
        c=Client(enforce_csrf_checks=True)
        self.assertEqual(c.post("/api/fields/",json.dumps({"name":"X","area":3}),content_type="application/json").status_code,403)
        c.get("/api/data/")
        self.assertEqual(c.post("/api/fields/",json.dumps({"name":"X","area":3}),content_type="application/json",HTTP_X_CSRFTOKEN=c.cookies["csrftoken"].value).status_code,201)
    def test_suggestions_do_not_save_and_consider_future(self):
        new=Crop.objects.create(name="Горох",family="Бобовые",gap=3)
        self.post("/api/plantings/",self.planting(2028))
        r=self.client.get(f"/api/suggestions/?field={self.field.pk}&year=2027")
        options=r.json()["options"]
        self.assertEqual(options[0]["crop_id"],new.pk)
        risky=next(x for x in options if x["crop_id"]==self.crop.pk)
        self.assertTrue(any("2028" in x for x in risky["warnings"]))
        self.assertEqual(Planting.objects.count(),1)
        self.assertEqual(self.client.get("/api/suggestions/?field=99999&year=2027").status_code,404)
    def test_bad_json_and_year(self):
        self.assertEqual(self.client.post("/api/fields/","{",content_type="application/json").status_code,400)
        self.assertEqual(self.client.get("/api/data/?year=abc").status_code,400)
    def test_csv_formula_prevention(self):
        Field.objects.create(name="=1+1",area="2")
        self.assertIn("'=1+1",self.client.get("/api/report.csv").content.decode("utf-8-sig"))

class DemoTests(TestCase):
    def test_seed_repeat(self):
        call_command("seed_demo")
        count=Planting.objects.count()
        self.assertEqual((Field.objects.count(),Crop.objects.count(),count),(6,6,23))
        call_command("seed_demo")
        self.assertEqual(Planting.objects.count(),count)
        year=date.today().year
        self.assertEqual(self.client.get(f"/api/data/?year={year}").json()["summary"]["total_area"],520)
