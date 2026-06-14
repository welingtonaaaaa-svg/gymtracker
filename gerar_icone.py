"""
Gerador de ícones PWA para o GymTracker.
Cria PNGs em todos os tamanhos exigidos pelo manifest (72, 96, 128, 144, 152, 192, 384, 512).
Usa a biblioteca PIL (Pillow) - já vem em projetos de imagem ou instala com: pip install Pillow
"""

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print("ERRO: Pillow nao instalado. Instale com: pip install Pillow")
    raise SystemExit(1)

import os

raiz = os.path.dirname(os.path.abspath(__file__))
out_dir = os.path.join(raiz, "assets", "icons")
os.makedirs(out_dir, exist_ok=True)

# Cores do app (mesmas do style.css)
COR_FUNDO = (15, 20, 25)       # #0f1419
COR_PRIMARIA = (93, 255, 209)  # #5dffd1
COR_SECUNDARIA = (140, 146, 166)  # #8a92a6

TAMANHOS = [72, 96, 128, 144, 152, 192, 384, 512]

def criar_icone(tamanho):
    """Cria um icone redondo com haltere estilizado."""
    # Cria imagem com fundo
    img = Image.new("RGBA", (tamanho, tamanho), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Fundo redondo
    margem = max(2, tamanho // 32)
    draw.ellipse(
        [margem, margem, tamanho - margem, tamanho - margem],
        fill=COR_FUNDO
    )

    # Anel decorativo
    anel = max(2, tamanho // 48)
    draw.ellipse(
        [margem + anel, margem + anel, tamanho - margem - anel, tamanho - margem - anel],
        outline=COR_PRIMARIA,
        width=max(1, tamanho // 64)
    )

    # Haltere estilizado
    cx = tamanho / 2
    cy = tamanho / 2
    # barra central
    bw = tamanho * 0.50
    bh = max(2, tamanho * 0.04)
    draw.rectangle(
        [cx - bw/2, cy - bh/2, cx + bw/2, cy + bh/2],
        fill=COR_SECUNDARIA
    )
    # pesos esquerda
    pw = tamanho * 0.10
    ph = tamanho * 0.22
    draw.rounded_rectangle(
        [cx - bw/2 - pw, cy - ph/2, cx - bw/2, cy + ph/2],
        radius=max(1, tamanho // 64),
        fill=COR_PRIMARIA
    )
    # pesos direita
    draw.rounded_rectangle(
        [cx + bw/2, cy - ph/2, cx + bw/2 + pw, cy + ph/2],
        radius=max(1, tamanho // 64),
        fill=COR_PRIMARIA
    )

    # Pequena estrela/detalhe em cima
    if tamanho >= 96:
        s = tamanho * 0.06
        sx, sy = cx, cy - tamanho * 0.25
        draw.ellipse([sx - s/2, sy - s/2, sx + s/2, sy + s/2], fill=COR_PRIMARIA)

    return img

def criar_icone_maskable(tamanho):
    """Versao maskable: conteudo centralizado dentro de safe-zone (80% do tamanho)."""
    img = Image.new("RGBA", (tamanho, tamanho), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Fundo PREENCHE a imagem toda (maskable)
    draw.rectangle([0, 0, tamanho, tamanho], fill=COR_FUNDO)

    # Conteudo centralizado em 80% (safe zone)
    margem = tamanho * 0.10
    inner = tamanho - 2 * margem

    # Anel
    anel = max(2, int(inner // 48))
    draw.ellipse(
        [int(margem + anel), int(margem + anel),
         int(tamanho - margem - anel), int(tamanho - margem - anel)],
        outline=COR_PRIMARIA,
        width=max(1, int(inner // 64))
    )

    # Haltere
    cx = tamanho // 2
    cy = tamanho // 2
    bw = int(inner * 0.50)
    bh = max(2, int(inner * 0.04))
    draw.rectangle(
        [cx - bw//2, cy - bh//2, cx + bw//2, cy + bh//2],
        fill=COR_SECUNDARIA
    )
    pw = int(inner * 0.10)
    ph = int(inner * 0.22)
    draw.rounded_rectangle(
        [cx - bw//2 - pw, cy - ph//2, cx - bw//2, cy + ph//2],
        radius=max(1, int(inner // 64)),
        fill=COR_PRIMARIA
    )
    draw.rounded_rectangle(
        [cx + bw//2, cy - ph//2, cx + bw//2 + pw, cy + ph//2],
        radius=max(1, int(inner // 64)),
        fill=COR_PRIMARIA
    )

    return img


print("Gerando icones PWA...")
for t in TAMANHOS:
    # Versao "any"
    img = criar_icone(t)
    path = os.path.join(out_dir, f"icon-{t}.png")
    img.save(path, "PNG", optimize=True)
    print(f"  OK icon-{t}.png ({t}x{t})")

# Versao maskable (192 e 512)
for t in [192, 512]:
    img = criar_icone_maskable(t)
    path = os.path.join(out_dir, f"icon-maskable-{t}.png")
    img.save(path, "PNG", optimize=True)
    print(f"  OK icon-maskable-{t}.png ({t}x{t}) maskable")

# Favicon
img = criar_icone(64)
img.save(os.path.join(raiz, "favicon.png"), "PNG", optimize=True)
print(f"  OK favicon.png (64x64)")

print(f"\nTodos os icones salvos em: {out_dir}")
print(f"Total: {len(os.listdir(out_dir))} arquivos")
