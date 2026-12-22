from django import forms
from .models import Field, Crop, Planting

class FieldForm(forms.ModelForm):
    class Meta:
        model = Field
        fields = ["name", "area", "soil", "notes"]

class CropForm(forms.ModelForm):
    class Meta:
        model = Crop
        fields = ["name", "family", "gap", "color"]

class PlantingForm(forms.ModelForm):
    class Meta:
        model = Planting
        fields = ["field", "crop", "year", "status", "notes"]
