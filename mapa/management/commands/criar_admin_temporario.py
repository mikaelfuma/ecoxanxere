
import os

from django.core.management.base import BaseCommand, CommandError
from django.contrib.auth import get_user_model


class Command(BaseCommand):
    help = "Cria ou habilita o administrador inicial."

    def handle(self, *args, **options):
        User = get_user_model()

        username = os.environ.get("ADMIN_USERNAME")
        email = os.environ.get("ADMIN_EMAIL", "")
        password = os.environ.get("ADMIN_PASSWORD")

        if not username or not password:
            self.stdout.write(
                "Variáveis de administrador não configuradas. Ignorando."
            )
            return

        lookup = {User.USERNAME_FIELD: username}
        user = User.objects.filter(**lookup).first()

        if user:
            user.is_staff = True
            user.is_superuser = True
            user.is_active = True
            user.save()

            self.stdout.write(
                self.style.SUCCESS("Administrador habilitado com sucesso.")
            )
        else:
            fields = dict(lookup)

            if hasattr(User, "email") and User.USERNAME_FIELD != "email":
                fields["email"] = email

            User.objects.create_superuser(
                password=password,
                **fields
            )

            self.stdout.write(
                self.style.SUCCESS("Administrador criado com sucesso.")
            )
