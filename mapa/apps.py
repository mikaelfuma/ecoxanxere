from django.apps import AppConfig


class MapaConfig(AppConfig):
    # Mantém o tipo de id das migrações já existentes (o Django 6 mudou o padrão para BigAutoField)
    default_auto_field = 'django.db.models.AutoField'
    name = 'mapa'
