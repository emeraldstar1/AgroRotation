from django.conf import settings
from django.http import FileResponse, HttpResponse
from django.urls import include, path

def index(request):
    file = settings.FRONTEND_DIST / "index.html"
    if not file.exists():
        return HttpResponse("Соберите фронтенд: npm run build (в папке frontend).", status=503)
    return FileResponse(file.open("rb"), content_type="text/html; charset=utf-8")

urlpatterns = [path("", index), path("api/", include("rotation.urls"))]
