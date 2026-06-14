"""
Baixa fotos REAIS de equipamentos de academia via Pexels API (gratuita, 200req/h).
Precisa de API key gratuita: https://www.pexels.com/api/
"""
import os
import urllib.request
import urllib.parse
import time
import json
import ssl

# ============ CONFIGURE SUA API KEY AQUI ============
# Cadastre-se em https://www.pexels.com/api/ e cole sua key abaixo
API_KEY = "ZlJRnvYa6O1aGq1yQltQRdTR8PZTFgzfRXPgzJGJsjFJy5f85NPDFsnc"
# ====================================================

base = r"C:\Users\welin\OneDrive\Área de Trabalho\App Academia"
out_dir = os.path.join(base, "assets", "exercises", "equipment")
os.makedirs(out_dir, exist_ok=True)

# Mapeamento: nome do equipamento -> query de busca no Pexels
EQUIPMENTS = {
    "Halteres": {"slug": "halteres", "query": "dumbbell gym equipment"},
    "Barra": {"slug": "barra", "query": "olympic barbell gym"},
    "Peso corporal": {"slug": "peso_corporal", "query": "pull up bar gym bodyweight"},
    "Máquina específica": {"slug": "maquina_especifica", "query": "strength training machine gym"},
    "Polia": {"slug": "polia", "query": "cable pulley machine gym"},
    "Smith": {"slug": "smith", "query": "smith machine gym"},
    "Leg Press": {"slug": "legpress", "query": "leg press machine gym"},
    "Máquina": {"slug": "maquina", "query": "selectorized gym machine"},
    "Cross": {"slug": "cross", "query": "cable crossover machine gym"},
    "Hack": {"slug": "hack", "query": "hack squat machine gym"},
    "Cadeira extensora": {"slug": "cadeira_extensora", "query": "leg extension machine gym"},
    "Cadeira flexora": {"slug": "cadeira_flexora", "query": "seated leg curl machine gym"},
    "Mesa flexora": {"slug": "mesa_flexora", "query": "lying leg curl bench gym"},
    "Banco": {"slug": "banco", "query": "flat weight bench gym"},
}

HEADERS = {
    "Authorization": API_KEY,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
}

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE


def search_photo(query: str) -> str | None:
    """Busca a primeira foto no Pexels e retorna a URL medium."""
    encoded = urllib.parse.quote(query)
    url = f"https://api.pexels.com/v1/search?query={encoded}&per_page=1&orientation=landscape"
    req = urllib.request.Request(url, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=30) as resp:
            data = json.loads(resp.read())
            if data.get("photos"):
                return data["photos"][0]["src"]["large2x"]  # ~940px
    except Exception as e:
        print(f"  busca falhou: {e}")
    return None


def download(url: str, out_path: str) -> bool:
    """Baixa a imagem."""
    req = urllib.request.Request(url, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=60) as resp:
            data = resp.read()
            if len(data) < 1000:
                return False
            with open(out_path, "wb") as f:
                f.write(data)
            return True
    except Exception as e:
        print(f"  download falhou: {e}")
    return False


def main():
    if not API_KEY:
        print("=" * 60)
        print("ERRO: Você precisa configurar sua API key do Pexels!")
        print()
        print("1. Acesse: https://www.pexels.com/api/")
        print("2. Crie uma conta gratuita (gratuito: 200 req/hora)")
        print("3. Copie sua API Key")
        print("4. Cole no campo API_KEY neste script (linha 13)")
        print("=" * 60)
        return

    print(f"Destino: {out_dir}\n")
    sucessos = 0
    falhas = []

    for eq_name, info in EQUIPMENTS.items():
        out_path = os.path.join(out_dir, f"{info['slug']}.jpg")

        # Pula se já existe e é grande o suficiente
        if os.path.exists(out_path) and os.path.getsize(out_path) > 5000:
            print(f"[{eq_name}] já existe ({os.path.getsize(out_path):,} bytes), pulando")
            sucessos += 1
            continue

        print(f"[{eq_name}] Buscando: {info['query']}")
        img_url = search_photo(info["query"])
        if not img_url:
            print(f"  FALHA: nenhuma foto encontrada")
            falhas.append(eq_name)
            continue

        print(f"  Baixando de {img_url[:60]}...")
        if download(img_url, out_path):
            size = os.path.getsize(out_path)
            print(f"  OK -> {size:,} bytes")
            sucessos += 1
        else:
            falhas.append(eq_name)

        time.sleep(1)  # rate limit

    print(f"\nResumo: {sucessos}/{len(EQUIPMENTS)} sucesso(s)")
    if falhas:
        print(f"Falhas: {falhas}")


if __name__ == "__main__":
    main()
