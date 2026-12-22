from django.urls import path
from . import views
urlpatterns = [
    path("data/", views.data),
    path("suggestions/", views.suggestions),
    path("report.csv", views.export_report),
    path("<str:kind>/", views.entity),
    path("<str:kind>/<int:pk>/", views.entity),
]
