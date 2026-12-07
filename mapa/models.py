from django.db import models


class Ponto(models.Model):
    TIPOS = [
        ("pilhas", "Pilhas e Baterias"),
        ("medicamentos", "Medicamentos"),
        ("oleo", "Óleo de Cozinha Usado"),
        ("eletronicos", "Resíduos Eletrônicos"),
        ("lampadas", "Lâmpadas Fluorescentes/Vapor"),
    ]
    STATUS = [
        ("pendente", "Pendente"),
        ("aprovado", "Aprovado"),
        ("rejeitado", "Rejeitado"),
    ]

    nome = models.CharField(max_length=120)
    bairro = models.CharField(max_length=80, default="Xanxerê")
    tipo = models.CharField(max_length=20, choices=TIPOS)
    lat = models.FloatField()
    lng = models.FloatField()
    horario = models.CharField("horário de funcionamento", max_length=120, blank=True)
    endereco = models.CharField("endereço", max_length=200, blank=True)
    telefone = models.CharField(max_length=40, blank=True)
    email = models.EmailField("e-mail", blank=True)
    aceita = models.CharField("o que aceita", max_length=255, blank=True)
    verificado_em = models.DateField("última verificação", blank=True, null=True)
    imagem = models.ImageField(upload_to="pontos/", blank=True, null=True)
    status = models.CharField(max_length=10, choices=STATUS, default="pendente")
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-criado_em"]

    def __str__(self):
        return f"{self.nome} ({self.get_tipo_display()})"


class Relato(models.Model):
    MOTIVOS = [
        ("fechou", "O local fechou / não recebe mais"),
        ("horario", "Horário errado"),
        ("mudou", "Mudou de endereço"),
        ("outro", "Outro problema"),
    ]
    ponto = models.ForeignKey(Ponto, on_delete=models.CASCADE, related_name="relatos")
    motivo = models.CharField(max_length=10, choices=MOTIVOS)
    detalhe = models.CharField(max_length=300, blank=True)
    resolvido = models.BooleanField(default=False)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-criado_em"]

    def __str__(self):
        return f"{self.ponto.nome}: {self.get_motivo_display()}"


class Correcao(models.Model):
    """Atualização de um ponto sugerida pelo público; só vale depois que um admin aprova."""
    CAMPOS = ["nome", "bairro", "endereco", "horario", "telefone", "email", "aceita"]
    STATUS = [("pendente", "Pendente"), ("aprovada", "Aprovada"), ("rejeitada", "Rejeitada")]

    ponto = models.ForeignKey(Ponto, on_delete=models.CASCADE, related_name="correcoes")
    dados = models.JSONField("valores sugeridos", default=dict)
    observacao = models.CharField("observação", max_length=300, blank=True)
    status = models.CharField(max_length=10, choices=STATUS, default="pendente")
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-criado_em"]
        verbose_name = "correção"
        verbose_name_plural = "correções"

    def __str__(self):
        return f"Correção em {self.ponto.nome} ({self.get_status_display()})"


class ArquivoMidia(models.Model):
    """Fotos enviadas guardadas no próprio banco.

    O disco do Render é apagado a cada deploy/reinício, então arquivos
    salvos em media/ somem. No banco (PostgreSQL) eles ficam.
    """
    nome = models.CharField(max_length=255, unique=True)
    conteudo = models.BinaryField()
    tipo = models.CharField(max_length=100, default="application/octet-stream")
    criado_em = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.nome
