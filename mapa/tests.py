"""Testes automáticos do EcoXanxerê.

Rodar com:  python manage.py test mapa

Os números entre colchetes indicam o cenário correspondente no Quadro 4 do artigo.
Os cenários 1 (filtro), 10 (ordenar por distância) e 11 (telas de celular) dependem
do navegador e não são cobertos aqui; a parte de dados deles (API) é coberta.
"""
import io
import json

from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from PIL import Image

from .models import Ponto, Relato


def imagem_png():
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), "green").save(buf, "PNG")
    return SimpleUploadedFile("foto.png", buf.getvalue(), content_type="image/png")


def criar_ponto(**kw):
    dados = dict(nome="Exemplo", bairro="Centro", tipo="pilhas",
                 lat=-26.877, lng=-52.404, status="aprovado")
    dados.update(kw)
    return Ponto.objects.create(**dados)


class Base(TestCase):
    def setUp(self):
        cache.clear()

    def sugerir(self, **kw):
        dados = {"nome": "Loja Teste", "bairro": "Centro", "tipo": "pilhas",
                 "lat": "-26.877", "lng": "-52.404"}
        dados.update(kw)
        return self.client.post("/api/sugerir/", dados)

    def entrar_como_admin(self):
        User.objects.create_user("admin", password="senha-forte-123", is_staff=True)
        r = self.client.post("/api/login/", json.dumps({"usuario": "admin", "senha": "senha-forte-123"}),
                             content_type="application/json")
        self.assertEqual(r.status_code, 200)


class ConsultaPublicaTests(Base):
    def test_api_mostra_so_aprovados(self):  # [1] dados usados pelo filtro
        criar_ponto(nome="Aprovado")
        criar_ponto(nome="Pendente", status="pendente")
        criar_ponto(nome="Rejeitado", status="rejeitado")
        nomes = [p["nome"] for p in self.client.get("/api/pontos/").json()]
        self.assertEqual(nomes, ["Aprovado"])

    def test_detalhes_do_ponto(self):  # [2]
        criar_ponto(horario="Seg a Sex", telefone="(49) 0000-0000", aceita="Pilhas AA",
                    endereco="Rua Exemplo, 100", email="contato@example.com")
        p = self.client.get("/api/pontos/").json()[0]
        self.assertEqual(p["endereco"], "Rua Exemplo, 100")
        self.assertEqual(p["email"], "contato@example.com")
        for campo in ("nome", "tipo", "bairro", "endereco", "horario", "telefone", "email",
                      "aceita", "verificado_em", "lat", "lng"):
            self.assertIn(campo, p)
        self.assertNotIn("status", p)  # o público não vê o status interno


class SugestaoTests(Base):
    def test_submissao_invalida_nao_salva(self):  # [3]
        casos = [
            {"nome": ""},
            {"tipo": "inexistente"},
            {"lat": "200"},
            {"lng": "abc"},
            {"imagem": SimpleUploadedFile("x.png", b"isto nao e imagem", content_type="image/png")},
        ]
        for caso in casos:
            with self.subTest(caso=list(caso)):
                cache.clear()
                r = self.sugerir(**caso)
                self.assertEqual(r.status_code, 400)
        self.assertEqual(Ponto.objects.count(), 0)

    def test_submissao_valida_fica_pendente(self):  # [4]
        r = self.sugerir(imagem=imagem_png())
        self.assertEqual(r.status_code, 201)
        p = Ponto.objects.get()
        self.assertEqual(p.status, "pendente")
        self.assertEqual(self.client.get("/api/pontos/").json(), [])
        p.imagem.delete(save=False)

    def test_status_enviado_pelo_publico_e_ignorado(self):
        self.sugerir(status="aprovado")
        self.assertEqual(Ponto.objects.get().status, "pendente")

    def test_limite_de_sugestoes(self):  # [8]
        codigos = [self.sugerir(nome=f"Local {i}").status_code for i in range(6)]
        self.assertEqual(codigos, [201] * 5 + [429])
        self.assertEqual(Ponto.objects.count(), 5)

    def test_campo_armadilha_descarta(self):
        r = self.sugerir(website="http://spam.example")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Ponto.objects.count(), 0)


class ModeracaoTests(Base):
    def test_aprovar_publica(self):  # [5]
        p = criar_ponto(status="pendente")
        self.entrar_como_admin()
        r = self.client.post(f"/api/admin/pontos/{p.id}/status/", json.dumps({"status": "aprovado"}),
                             content_type="application/json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(self.client.get("/api/pontos/").json()), 1)

    def test_rejeitar_oculta_sem_excluir(self):  # [6]
        p = criar_ponto(status="pendente")
        self.entrar_como_admin()
        self.client.post(f"/api/admin/pontos/{p.id}/status/", json.dumps({"status": "rejeitado"}),
                         content_type="application/json")
        self.assertEqual(self.client.get("/api/pontos/").json(), [])
        self.assertTrue(Ponto.objects.filter(pk=p.id, status="rejeitado").exists())

    def test_admin_exige_login(self):  # [7]
        p = criar_ponto(status="pendente")
        self.assertEqual(self.client.get("/api/admin/pontos/").status_code, 403)
        r = self.client.post(f"/api/admin/pontos/{p.id}/status/", json.dumps({"status": "aprovado"}),
                             content_type="application/json")
        self.assertEqual(r.status_code, 403)

    def test_bloqueio_apos_cinco_senhas_erradas(self):  # [7]
        User.objects.create_user("admin", password="senha-forte-123", is_staff=True)
        def tentar(senha):
            return self.client.post("/api/login/", json.dumps({"usuario": "admin", "senha": senha}),
                                    content_type="application/json").status_code
        self.assertEqual([tentar("errada") for _ in range(5)], [401] * 5)
        self.assertEqual(tentar("senha-forte-123"), 429)  # bloqueado mesmo com a senha certa

    def test_usuario_sem_permissao_de_equipe_nao_entra(self):
        User.objects.create_user("comum", password="senha-forte-123", is_staff=False)
        r = self.client.post("/api/login/", json.dumps({"usuario": "comum", "senha": "senha-forte-123"}),
                             content_type="application/json")
        self.assertEqual(r.status_code, 401)


class RelatoTests(Base):
    def test_reportar_problema(self):  # [9]
        p = criar_ponto()
        r = self.client.post("/api/reportar/", json.dumps({"ponto": p.id, "motivo": "horario", "detalhe": "Fecha às 17h"}),
                             content_type="application/json")
        self.assertEqual(r.status_code, 201)
        self.entrar_como_admin()
        relatos = self.client.get("/api/admin/relatos/").json()
        self.assertEqual(len(relatos), 1)
        self.assertEqual(relatos[0]["ponto_nome"], p.nome)

    def test_nao_reporta_ponto_nao_publicado(self):
        p = criar_ponto(status="pendente")
        r = self.client.post("/api/reportar/", json.dumps({"ponto": p.id, "motivo": "horario"}),
                             content_type="application/json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(Relato.objects.count(), 0)


class DuplicadoTests(Base):
    def test_alerta_de_possivel_duplicado(self):  # [12]
        criar_ponto(nome="Original", lat=-26.8770, lng=-52.4040)
        perto = criar_ponto(nome="Sugestão perto", status="pendente", lat=-26.8772, lng=-52.4041)  # ~25 m
        longe = criar_ponto(nome="Sugestão longe", status="pendente", lat=-26.8900, lng=-52.4040)  # ~1,4 km
        outro_tipo = criar_ponto(nome="Outro tipo", tipo="oleo", status="pendente", lat=-26.8771, lng=-52.4040)
        self.entrar_como_admin()
        dados = {p["id"]: p["duplicado_de"] for p in self.client.get("/api/admin/pontos/").json()}
        self.assertEqual(dados[perto.id], ["Original"])
        self.assertEqual(dados[longe.id], [])
        self.assertEqual(dados[outro_tipo.id], [])
