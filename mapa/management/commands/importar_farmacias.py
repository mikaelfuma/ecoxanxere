"""Cadastra farmácias de Xanxerê como pontos de medicamentos PENDENTES (a confirmar).

Uso:  python manage.py importar_farmacias

Os dados (nome, endereço, telefone e horário) vieram de uma busca pública em
03/11/2026. Ainda NÃO foi confirmado se cada farmácia recebe medicamentos para
descarte. Por isso todas entram como "pendente": só a administração vê. Depois
de ligar e confirmar, aprove o ponto (✓), preencha "Última verificação" e
coloque uma foto tirada pela equipe.
"""
from django.core.management.base import BaseCommand

from mapa.models import Ponto

A_CONFIRMAR = "A CONFIRMAR: ligar e perguntar se recebe medicamentos vencidos para descarte"

# (nome, endereço, lat, lng, telefone, horário)
FARMACIAS = [
    ("Farmácia Avenida", "Av. Brasil, 700", -26.8771048, -52.4006435,
     "(49) 3433-6941", "Seg a Sex 7h30–20h; Sáb 8h–17h"),
    ("Farma e Farma (R. Mal. Borman)", "R. Mal. Borman, 50", -26.8797573, -52.4033368,
     "0800 302 6000", "Seg a Sáb 7h30–0h; Dom 9h–12h e 13h–21h"),
    ("Farma e Farma (R. Olavo Bilac)", "R. Olavo Bilac, 49", -26.8761866, -52.4068608,
     "0800 302 6000", "Seg a Sáb 7h30–0h; Dom 8h–12h e 13h–21h"),
    ("Farmácia Brasil Popular", "Av. La Salle, 78", -26.876853, -52.4076974,
     "(49) 3433-3481", "Seg a Sex 7h–19h; Sáb 7h–12h"),
    ("Farmácia Xanxerê", "Av. Brasil, 400", -26.8762788, -52.4037964,
     "(49) 3433-5531", "Seg a Sex 7h30–20h; Sáb 8h–12h"),
    ("Farmácia Preço Popular (R. Cel. Passos Maia)", "R. Cel. Passos Maia, 657", -26.8768986, -52.4070502,
     "(49) 3433-3565", "Seg a Sáb 7h30–22h; Dom 8h–19h"),
    ("Farmácia Rede Fabrimed", "R. Independência, 213", -26.8794154, -52.4063551,
     "(49) 3433-1977", "Todos os dias 7h30–22h"),
    ("Farmácia Preço Popular (R. Dr. Victor Konder)", "R. Dr. Victor Konder, 1081, sala 01", -26.8744081, -52.409725,
     "(49) 3513-1193", "Seg a Sex 7h30–20h; Sáb 8h–18h"),
    ("Droga Raia", "R. Dr. Victor Konder, 595, salas 1 a 3", -26.8775227, -52.4078436,
     "(49) 99111-5513", "Todos os dias 7h–22h"),
    ("Drogaria Celipam", "R. Dr. Victor Konder, 1050", -26.8744841, -52.4091306,
     "(49) 3431-0418", "Seg a Sex 7h30–20h; Sáb e Dom 8h–12h e 15h–20h"),
]


class Command(BaseCommand):
    help = "Cadastra 10 farmácias de Xanxerê como pontos de medicamentos pendentes (a confirmar)."

    def handle(self, *args, **opts):
        criados = 0
        for nome, endereco, lat, lng, telefone, horario in FARMACIAS:
            _, novo = Ponto.objects.get_or_create(
                nome=nome, tipo="medicamentos",
                defaults={
                    "bairro": "Centro",
                    "endereco": endereco,
                    "lat": lat, "lng": lng,
                    "telefone": telefone,
                    "horario": horario,
                    "aceita": A_CONFIRMAR,
                    "status": "pendente",
                },
            )
            criados += novo
        self.stdout.write(self.style.SUCCESS(
            f"{criados} farmácias cadastradas como PENDENTES. Elas só aparecem no modo administrador "
            "até serem confirmadas e aprovadas."))
