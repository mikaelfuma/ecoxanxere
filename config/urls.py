"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import include, path

from mapa.views import entrar_admin, servir_midia

urlpatterns = [
    # /admin abre o mapa já com o login da equipe (não há botão visível no site)
    path('admin/', entrar_admin, name='entrar_admin'),
    path('admin', entrar_admin),
    # painel padrão do Django (uso técnico)
    path('django-admin/', admin.site.urls),
    path('media/<path:nome>', servir_midia, name='midia'),
    path('', include('mapa.urls')),
]
