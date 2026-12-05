from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand

from mapa.models import Ponto

IMG_DIR = Path(__file__).resolve().parents[2] / "static" / "mapa" / "imagens"

# (nome, bairro, tipo, lat, lng, usa_imagem)
PONTOS = [
    ("Exemplo Pilhas 1", "Centro", "pilhas", -26.8770, -52.4040, False),
    ("Exemplo Pilhas 2", "Zona Industrial", "pilhas", -26.8850, -52.4100, True),
    ("Exemplo Pilhas 3", "São Cristóvão", "pilhas", -26.8830, -52.3990, True),
    ("Exemplo Medicamentos 1", "Centro", "medicamentos", -26.8760, -52.4010, False),
    ("Exemplo Medicamentos 2", "Bela Vista", "medicamentos", -26.8695, -52.3980, True),
    ("Exemplo Medicamentos 3", "Centro", "medicamentos", -26.8820, -52.4060, True),
    ("Exemplo Óleo 1", "Vila Nova", "oleo", -26.8650, -52.4020, False),
    ("Exemplo Óleo 2", "Bairro Presidente", "oleo", -26.8950, -52.4020, True),
    ("Exemplo Óleo 3", "Centro", "oleo", -26.8790, -52.3950, True),
    ("Exemplo Eletrônicos 1", "Zona Industrial", "eletronicos", -26.8900, -52.4050, False),
    ("Exemplo Eletrônicos 2", "Bairro Norte", "eletronicos", -26.8730, -52.4120, True),
    ("Exemplo Eletrônicos 3", "Rio Verde", "eletronicos", -26.8680, -52.4110, True),
    ("Exemplo Lâmpadas 1", "Centro", "lampadas", -26.8780, -52.4070, False),
    ("Exemplo Lâmpadas 2", "Bairro Norte", "lampadas", -26.8700, -52.4090, True),
    ("Exemplo Lâmpadas 3", "Bairro Sul", "lampadas", -26.8930, -52.3960, True),
]


ACEITA = {
    "pilhas": "Pilhas e baterias de uso doméstico",
    "medicamentos": "Medicamentos vencidos ou sem uso, na embalagem",
    "oleo": "Óleo de cozinha usado, em garrafa PET fechada",
    "eletronicos": "Celulares, carregadores, cabos e pequenos eletrônicos",
    "lampadas": "Lâmpadas fluorescentes e de vapor, sem quebrar",
}


def contatos_exemplo(nome, bairro, indice):
    """Endereço, telefone e e-mail claramente fictícios (example.com é reservado para exemplos)."""
    slug = nome.lower().replace(" ", "").replace("ó", "o").replace("â", "a").replace("ô", "o")
    return {
        "endereco": f"Rua Exemplo, {100 + indice * 10} – {bairro}",
        "telefone": "(49) 0000-0000",
        "email": f"{slug}@example.com",
    }


class Command(BaseCommand):
    help = "Cria os pontos fictícios de exemplo (já aprovados)."

    def handle(self, *args, **opts):
        criados = 0
        for i, (nome, bairro, tipo, lat, lng, com_img) in enumerate(PONTOS):
            contatos = contatos_exemplo(nome, bairro, i)
            p, novo = Ponto.objects.get_or_create(
                nome=nome, bairro=bairro, tipo=tipo,
                defaults={"lat": lat, "lng": lng, "status": "aprovado",
                          "horario": "Seg a Sex, 8h às 18h (exemplo)",
                          "aceita": ACEITA[tipo], **contatos},
            )
            if not novo and not p.endereco:  # pontos de exemplo criados antes ganham os contatos
                for campo, valor in contatos.items():
                    setattr(p, campo, valor)
                p.save(update_fields=list(contatos))
            if novo and com_img:
                arq = IMG_DIR / f"{tipo}.jpg"
                p.imagem.save(f"{tipo}.jpg", ContentFile(arq.read_bytes()), save=True)
            criados += novo
        self.stdout.write(self.style.SUCCESS(f"{criados} pontos criados."))
