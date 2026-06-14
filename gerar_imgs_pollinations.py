"""
Gera fotos reais de equipamentos de academia via Pollinations.ai (gratis, sem API key).
Baixa JPGs de 800x600 para assets/exercises/equipment/
"""
import os
import urllib.request
import urllib.parse
import time
import re
import ssl

# Caminhos
base = r"C:\Users\welin\OneDrive\Área de Trabalho\App Academia"
out_dir = os.path.join(base, "assets", "exercises", "equipment")
os.makedirs(out_dir, exist_ok=True)

# Mapeamento equipamento -> nome do arquivo + prompt em ingles
# Prompts otimizados para gerar foto realista de equipamento de academia em fundo branco/preto
EQUIPMENTS = {
    "Halteres": {
        "slug": "halteres",
        "prompt": "professional photo of a single adjustable dumbbell in a modern gym, realistic, sharp focus, neutral dark background, studio lighting, product photography",
    },
    "Barra": {
        "slug": "barra",
        "prompt": "professional photo of an Olympic barbell with weight plates on a gym rack, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Peso corporal": {
        "slug": "peso_corporal",
        "prompt": "professional photo of a person doing bodyweight exercise on a yoga mat, modern gym setting, realistic, sharp focus, neutral lighting",
    },
    "Máquina específica": {
        "slug": "maquina_especifica",
        "prompt": "professional photo of a modern plate-loaded strength machine in a commercial gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Polia": {
        "slug": "polia",
        "prompt": "professional photo of a cable pulley machine with adjustable cable column in a gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Smith": {
        "slug": "smith",
        "prompt": "professional photo of a Smith machine with barbell on guide rails in a gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Leg Press": {
        "slug": "legpress",
        "prompt": "professional photo of a 45 degree leg press machine with weight plates in a gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Máquina": {
        "slug": "maquina",
        "prompt": "professional photo of a modern pin-loaded selectorized gym machine, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Cross": {
        "slug": "cross",
        "prompt": "professional photo of a cable crossover machine with two adjustable pulley columns in a gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Hack": {
        "slug": "hack",
        "prompt": "professional photo of a hack squat machine with shoulder pads in a gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Cadeira extensora": {
        "slug": "cadeira_extensora",
        "prompt": "professional photo of a leg extension machine in a gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Cadeira flexora": {
        "slug": "cadeira_flexora",
        "prompt": "professional photo of a seated leg curl machine in a gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Mesa flexora": {
        "slug": "mesa_flexora",
        "prompt": "professional photo of a lying leg curl bench machine in a gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
    "Banco": {
        "slug": "banco",
        "prompt": "professional photo of a flat weightlifting bench in a gym, realistic, sharp focus, dark background, studio lighting, product photography",
    },
}

# User-Agent para evitar bloqueios
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
}

# Tamanho da imagem
WIDTH = 800
HEIGHT = 600
SEED_BASE = 42


def build_url(prompt: str, seed: int) -> str:
    """Constroi a URL da API do Pollinations. Formato: /prompt/<encoded>?width=&height=&seed=&nologo=true&model=flux"""
    encoded = urllib.parse.quote(prompt, safe="")
    # Sem o parametro model= (modelo padrao gratuito) — flux virou pago
    return (
        f"https://image.pollinations.ai/prompt/{encoded}"
        f"?width={WIDTH}&height={HEIGHT}&seed={seed}&nologo=true"
    )


def download(name: str, prompt: str, seed: int, out_path: str, max_retries: int = 3) -> bool:
    url = build_url(prompt, seed)
    print(f"[{name}] Baixando de {url[:80]}...")

    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE

    for attempt in range(1, max_retries + 1):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, context=ctx, timeout=90) as resp:
                if resp.status != 200:
                    print(f"  tentativa {attempt}: status {resp.status}")
                    time.sleep(3)
                    continue
                data = resp.read()
                if len(data) < 1000:
                    print(f"  tentativa {attempt}: payload muito pequeno ({len(data)} bytes)")
                    time.sleep(3)
                    continue
                with open(out_path, "wb") as f:
                    f.write(data)
                print(f"  OK -> {out_path} ({len(data):,} bytes)")
                return True
        except Exception as e:
            print(f"  tentativa {attempt} falhou: {e}")
            time.sleep(3)

    print(f"  FALHA ao baixar {name}")
    return False


def main():
    print(f"Destino: {out_dir}\n")
    sucessos = 0
    falhas = []
    for i, (eq_name, info) in enumerate(EQUIPMENTS.items()):
        out_name = f"{info['slug']}.jpg"
        out_path = os.path.join(out_dir, out_name)
        # Se ja existir e for > 5 KB, pula
        if os.path.exists(out_path) and os.path.getsize(out_path) > 5000:
            print(f"[{eq_name}] ja existe ({os.path.getsize(out_path):,} bytes), pulando")
            sucessos += 1
            continue
        seed = SEED_BASE + i
        ok = download(eq_name, info["prompt"], seed, out_path)
        if ok:
            sucessos += 1
        else:
            falhas.append(eq_name)
        # Pausa para nao sobrecarregar a API
        time.sleep(2)

    print(f"\nResumo: {sucessos}/{len(EQUIPMENTS)} sucessos")
    if falhas:
        print(f"Falhas: {falhas}")


if __name__ == "__main__":
    main()
