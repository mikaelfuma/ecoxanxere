import io
import mimetypes

from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible

LADO_MAXIMO = 1280  # fotos maiores são reduzidas para não pesar no banco


def reduzir(dados):
    try:
        from PIL import Image, ImageOps
        img = Image.open(io.BytesIO(dados))
        formato = img.format
        if max(img.size) <= LADO_MAXIMO or formato not in ("JPEG", "PNG", "WEBP"):
            return dados
        img = ImageOps.exif_transpose(img)
        img.thumbnail((LADO_MAXIMO, LADO_MAXIMO))
        saida = io.BytesIO()
        img.save(saida, formato, quality=82, optimize=True)
        return saida.getvalue()
    except Exception:
        return dados


@deconstructible
class BancoStorage(Storage):
    def _modelo(self):
        from .models import ArquivoMidia
        return ArquivoMidia

    def _open(self, name, mode="rb"):
        arq = self._modelo().objects.get(nome=name)
        return ContentFile(bytes(arq.conteudo), name=name)

    def _save(self, name, content):
        dados = content.read()
        if isinstance(dados, str):
            dados = dados.encode()
        tipo = mimetypes.guess_type(name)[0] or "application/octet-stream"
        if tipo.startswith("image/"):
            dados = reduzir(dados)
        self._modelo().objects.create(nome=name, conteudo=dados, tipo=tipo)
        return name

    def exists(self, name):
        return self._modelo().objects.filter(nome=name).exists()

    def delete(self, name):
        self._modelo().objects.filter(nome=name).delete()

    def size(self, name):
        return len(self._modelo().objects.get(nome=name).conteudo)

    def url(self, name):
        return f"/media/{name}"
