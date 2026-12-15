#!/usr/bin/env python3
"""
Extrai e estrutura os 86 experimentos de Física a partir da pasta do Google Drive
(1qpti5laBjzLQzTEl4V-5861jNJ4q0Zev), cruzando os IDs exatos dos PDFs do Google Site
com o conteúdo completo dos respectivos Google Docs.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

FOLDER_ID = "1qpti5laBjzLQzTEl4V-5861jNJ4q0Zev"
ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
DEFAULT_SCRATCH = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/"
    "jetski_remote_agents_3p_devbox/1a40f1d0-58ff-40b8-bef4-370b951b9137/scratch"
)

# Ordem canônica das áreas (alinhada entre menu, cards da home e catálogo)
CATEGORIES = [
    {
        "id": "mecanica",
        "name": "Mecânica",
        "slug": "mecanica",
        "prefix": "M",
        "count": 38,
        "image": "assets/images/cat-mecanica.webp",
        "shortDescription": (
            "Descubra como materiais simples revelam leis da física, transformando "
            "objetos do cotidiano em incríveis experimentos sobre inércia, forças, "
            "energia e movimento mecânico."
        ),
        "intro": (
            "Explore forças, inércia, queda livre, colisões, máquinas simples e "
            "hidrostática com 38 roteiros organizados por subtema."
        ),
    },
    {
        "id": "optica",
        "name": "Óptica",
        "slug": "optica",
        "prefix": "O",
        "count": 13,
        "image": "assets/images/cat-optica.webp",
        "shortDescription": (
            "Explore os fascinantes mistérios da luz através de experimentos práticos, "
            "desvendando fenômenos ópticos como reflexão, refração e dispersão "
            "utilizando materiais simples do cotidiano."
        ),
        "intro": (
            "Observe a propagação retilínea da luz, espelhos, lentes caseiras, "
            "câmara escura e a decomposição das cores."
        ),
    },
    {
        "id": "eletricidade",
        "name": "Eletricidade",
        "slug": "eletricidade",
        "prefix": "E",
        "count": 8,
        "image": "assets/images/cat-eletricidade.webp",
        "shortDescription": (
            "Desvende os segredos da eletricidade com experimentos práticos e "
            "materiais do cotidiano, explorando eletrostática, circuitos simples, "
            "efeito Joule e associação de pilhas."
        ),
        "intro": (
            "Investigue cargas elétricas, condutores e isolantes, circuitos em "
            "série e paralelo usando apenas pilhas de baixa tensão."
        ),
    },
    {
        "id": "magnetismo",
        "name": "Magnetismo",
        "slug": "magnetismo",
        "prefix": "MG",
        "count": 7,
        "image": "assets/images/cat-magnetismo.webp",
        "shortDescription": (
            "Explore o fascinante universo magnético criando seus próprios ímãs e "
            "bússolas caseiras, desvendando como campos invisíveis orientam o "
            "nosso mundo."
        ),
        "intro": (
            "Teste interações magnéticas, imantação temporária, mapeamento de "
            "linhas de campo e orientação com bússolas."
        ),
    },
    {
        "id": "eletromagnetismo",
        "name": "Eletromagnetismo",
        "slug": "eletromagnetismo",
        "prefix": "EM",
        "count": 6,
        "image": "assets/images/cat-eletromagnetismo.webp",
        "shortDescription": (
            "Explore a conexão entre eletricidade e magnetismo construindo motores "
            "e eletroímãs através de experimentos práticos com objetos do cotidiano."
        ),
        "intro": (
            "Descubra como correntes elétricas geram campos magnéticos, construa "
            "eletroímãs e monte um motor elétrico simples."
        ),
    },
    {
        "id": "termodinamica",
        "name": "Termodinâmica",
        "slug": "termodinamica",
        "prefix": "T",
        "count": 14,
        "image": "assets/images/cat-termodinamica.webp",
        "shortDescription": (
            "Explore os fascinantes mistérios do calor com experimentos práticos, "
            "desvendando conceitos de temperatura, transferência de energia térmica "
            "e mudanças de estado."
        ),
        "intro": (
            "Diferencie calor e temperatura e observe condução, convecção, "
            "irradiação, dilatação térmica e mudanças de fase."
        ),
    },
]

# Mapeamento exato: código -> (categoria_id, título_site, subtema, iconKey, pdf_id_esperado)
EXPECTED_EXPERIMENTS: dict[str, tuple[str, str, str, str, str]] = {
    # Eletricidade (8)
    "E1": ("eletricidade", "Bexigas Carregadas", "Eletrostática", "lightning", "1Qy1B1QEuXBhJ2FyrucTFETkjyALnTKA3"),
    "E2": ("eletricidade", "Eletroscópio", "Eletrostática", "lightning", "10bTRUnWpqNc5RPp3zdYqYKzfdddiBrp6"),
    "E3": ("eletricidade", "Corrente Elétrica I", "Corrente e Circuitos", "circuit", "1J6nRc10k4lubSnlHzAWhfW5GeSP5BCRC"),
    "E4": ("eletricidade", "Corrente Elétrica II", "Corrente e Circuitos", "circuit", "1S1J2WQ1jeSrLEznglRQi0MLSqRzOm4UQ"),
    "E5": ("eletricidade", "Acende ou Não?", "Corrente e Circuitos", "bulb", "1usICIG9ooWfHYZlqxNdqDDn1lraGb0gR"),
    "E6": ("eletricidade", "Efeito Quente", "Corrente e Circuitos", "bulb", "10x2jbxacstlwxbQ3ZUmq5scOyzxQz-_l"),
    "E7": ("eletricidade", "Associação de Resistores", "Associações", "circuit", "1HkjkxRglCLWmRGcL-HMIXsmogIsxY-Bf"),
    "E8": ("eletricidade", "Associação de Pilhas", "Associações", "circuit", "14bENpXNW1wj3ldGuYf1Q5NxUrwl3DjJ-"),
    # Eletromagnetismo (6)
    "EM1": ("eletromagnetismo", "Fio Cria Campo Magnético", "Campo por Corrente", "coil", "1zU13kxREhPX7tpS__FeWBYEuu9rApS7x"),
    "EM2": ("eletromagnetismo", "Fio Vira Ímã", "Campo por Corrente", "coil", "157ClccykGlUoKvRKO2z29hNhq_IA8tiQ"),
    "EM3": ("eletromagnetismo", "Eletroímã", "Eletroímãs e Força Magnética", "coil", "1zMtYQ_QxVNkMZDnw6Y5jdngspZozk6pv"),
    "EM4": ("eletromagnetismo", "Criação do Campo Magnético", "Campo por Corrente", "coil", "1kLu9UMSh7hwlHibkIAEUDY2TzDTI10IT"),
    "EM5": ("eletromagnetismo", "Fio Atrai Fio", "Eletroímãs e Força Magnética", "coil", "1BLE0PgZrIHP9KPDifp89cdi0TXr8U1_I"),
    "EM6": ("eletromagnetismo", "Motor Elétrico", "Motores Elétricos", "motor", "1U-B2rfgLHDP3BoHMN1JCyP5jJ3gy3cS_"),
    # Magnetismo (7)
    "MG1": ("magnetismo", "Atrai ou Não I", "Ímãs e Interações", "magnet", "1ZPYO5-MIMsXXCXJtCuglqKfV1hhdY7DV"),
    "MG2": ("magnetismo", "Atrai ou Não II", "Ímãs e Interações", "magnet", "1SEKxHFv0gOFXRKczhec9LjapXu9k4srt"),
    "MG3": ("magnetismo", "Criando um Ímã", "Ímãs e Interações", "magnet", "1x_JpVp1_1yLTlqaMa-tvhXXkpsaTLoR6"),
    "MG4": ("magnetismo", "Clonagem Magnética", "Ímãs e Interações", "magnet", "1LcifrC8MtmqfA4ftonmCEGopLFUoz2IB"),
    "MG5": ("magnetismo", "Mapeamento de Campo", "Campos Magnéticos e Bússolas", "compass", "1GLOMi_tsCN8uMjFkerp4q8y8QFcWehkE"),
    "MG6": ("magnetismo", "Bússola de Copo d'Água", "Campos Magnéticos e Bússolas", "compass", "1DyYNzXfmbLXPeCZHexf1GCdJ3TUDlmku"),
    "MG7": ("magnetismo", "Guiando-se com Bússola", "Campos Magnéticos e Bússolas", "compass", "1ad3Ed_M3iPDeAFzFA_AG19uYN3kxyvvt"),
    # Mecânica (38)
    "M1": ("mecanica", "Disco Flutuante", "Inércia e Atrito", "motion", "11nqvTkwb_zqZWqG0mX6EDUBJ7CAYwixM"),
    "M2": ("mecanica", "Arrastão", "Inércia e Atrito", "motion", "153kIgxQ0xqForQvS9LTxz02rVJVaWlf-"),
    "M3": ("mecanica", "Segredo da Caixa", "Inércia e Atrito", "motion", "1pGwlLbhYXiRemlkk7Ip-uSNCvK-9n_E7"),
    "M4": ("mecanica", "Lixa", "Inércia e Atrito", "motion", "18t_pvWU-kbYY9fWAy_1vdS48DYTxi3Ub"),
    "M5": ("mecanica", "Rolamento", "Inércia e Atrito", "motion", "1dFpHYDNj6eehd89hFjuc2CwZgM6380gk"),
    "M6": ("mecanica", "Bolhas Confinadas", "Inércia e Atrito", "droplet", "12rgv9MktoYbpcMe-L04QbPCNzHJL0H1g"),
    "M7": ("mecanica", "Gotas Marcantes", "Inércia e Atrito", "droplet", "1zv5oYkECoPz_ikhRYzGBitddNKFqSp6u"),
    "M8": ("mecanica", "Trombada", "Leis de Newton e Movimento", "motion", "1RM77VNCDBcEHUfiKCBXW5yKKHA473UVt"),
    "M9": ("mecanica", "Peteleco", "Leis de Newton e Movimento", "motion", "13FlqjHGBoxeI7YVOTNkZyl23JdV7V23Z"),
    "M10": ("mecanica", "Canhão Borrachinha", "Leis de Newton e Movimento", "rocket", "1Za_PQsg5ZfqdlgjXHe4njPbLswc2HH-4"),
    "M11": ("mecanica", "Canhão de Sal de Frutas I", "Leis de Newton e Movimento", "rocket", "1FtWTAa1QV5Dyq5cMib71VBluzlVO8wO8"),
    "M12": ("mecanica", "Canhão de Sal de Frutas II", "Leis de Newton e Movimento", "rocket", "1xwIJ3g3pQqdQZAJmkW0A0FepvHzdMqYi"),
    "M13": ("mecanica", "Balão Foguete", "Leis de Newton e Movimento", "rocket", "1yxCUzchfavecsCSSLWSG9j1aylyaGii2"),
    "M14": ("mecanica", "Carrinho Bate-Bate", "Leis de Newton e Movimento", "motion", "1wkcGaIix6jFzlm3nIkmvDOLc89yIZoP2"),
    "M15": ("mecanica", "Bolinhas de Vidro", "Leis de Newton e Movimento", "pendulum", "1OaDnwAVPJK7YWN0KUceyLnWqT2PSHS1u"),
    "M16": ("mecanica", "Queda de Moedas", "Queda Livre e Gravidade", "gravity", "1zyBVzDfiXnw6VsYN26oYdxO2udLwnu3r"),
    "M17": ("mecanica", "Polias", "Rotação, Equilíbrio e Máquinas Simples", "pulley", "1K8BciK4kJRY2bPyAV2zJFVkA-h3cnQkO"),
    "M18": ("mecanica", "Quedas Iguais I", "Queda Livre e Gravidade", "gravity", "1YG8h3JNAa5kGkxBkSrtW9r9xg-ZGrI75"),
    "M19": ("mecanica", "Quedas Iguais II", "Queda Livre e Gravidade", "gravity", "1Pi1Ds81_08ZTVuWfz2pOXeam2jW3ygjn"),
    "M20": ("mecanica", "Quedas Iguais III", "Queda Livre e Gravidade", "gravity", "1W7N7GZUt0EE7jvp3QWDGu2tWSQd43fKx"),
    "M21": ("mecanica", "Quedas Iguais IV", "Queda Livre e Gravidade", "gravity", "15m_tnBDQL5ssUcrH8Qfd5XO45survryy"),
    "M22": ("mecanica", "Gira-Gira I", "Rotação, Equilíbrio e Máquinas Simples", "pulley", "1MCPUjP3pPhPoT_XpSWG_qrK5U5dTMOt3"),
    "M23": ("mecanica", "Gira-Gira II", "Rotação, Equilíbrio e Máquinas Simples", "pulley", "1nScpr76rRvA2Dvp_go9kQMV_k-giK3KH"),
    "M24": ("mecanica", "Gira-Gira III", "Rotação, Equilíbrio e Máquinas Simples", "pulley", "1c6m77Lqyu4ZcdqoFyhd2QjaakDIu7j1j"),
    "M25": ("mecanica", "O Desafio da Corda", "Rotação, Equilíbrio e Máquinas Simples", "pulley", "1FoLc6HAeYNFo8zs8P00s6W_8bkRE9JXH"),
    "M26": ("mecanica", "Gangorra", "Rotação, Equilíbrio e Máquinas Simples", "pulley", "1pkgWzo52aAvrU3zKO_KZehWdTwz9vJs6"),
    "M27": ("mecanica", "Alicate", "Rotação, Equilíbrio e Máquinas Simples", "pulley", "1cO-X1K6VLfcWGAAl2D61NlnrOcnCQvz6"),
    "M28": ("mecanica", "Energia de Movimento", "Energia e Colisões", "pendulum", "1jYaOBAuaryy02YdaFGX59AZTGuSyBKTH"),
    "M29": ("mecanica", "Bate e Não Volta", "Energia e Colisões", "pendulum", "1I1-RsQSaB4DZiSJxS3CcDa8xORjxh3tH"),
    "M30": ("mecanica", "Bate e Volta", "Energia e Colisões", "pendulum", "1SHVc9H-yjXGLr78AghEpc9JliUVW_tVq"),
    "M31": ("mecanica", "Conservação de Energia I", "Energia e Colisões", "pendulum", "1Fv335xPQRBC9px2-RBnSH2V_tg5E2zAZ"),
    "M32": ("mecanica", "Conservação de Energia II", "Energia e Colisões", "pendulum", "13rxXGkv3Ff8r7HCmJtoy0Nk17wzNtuax"),
    "M33": ("mecanica", "Conservação de Energia III", "Energia e Colisões", "pendulum", "1Uuh662qACBAZWXkyCkovk_QD3yQ0vTtV"),
    "M34": ("mecanica", "Economia de Força I", "Rotação, Equilíbrio e Máquinas Simples", "pulley", "1XXAwxicPGJpRfpUdGniiffh5VltXpSHP"),
    "M35": ("mecanica", "Economia de Força II", "Rotação, Equilíbrio e Máquinas Simples", "pulley", "1bvcBwUwiyUR5XybchNlye__aadjtakxi"),
    "M36": ("mecanica", "Transformação de Energia", "Energia e Colisões", "pendulum", "17FWw6y96MIuvOiB8e2hc4leTw54yCcgs"),
    "M37": ("mecanica", "Submarino na Garrafa", "Hidrostática e Fluidos", "droplet", "1HrGHtpoLVNbSecFz8XwPZY6epxeCAaZl"),
    "M38": ("mecanica", "Elevador Hidráulico", "Hidrostática e Fluidos", "droplet", "1FBEk6UnZikCdWqw34pRYyq2ZXkjdJWog"),
    # Óptica (13)
    "O1": ("optica", "Pulverizador", "Propagação da Luz", "lightray", "1656abdIA3JGQyxcGW3jgvGft1QRujmwz"),
    "O2": ("optica", "Cartões Furados", "Propagação da Luz", "lightray", "1y2_NacZ4Emh2HUt9InwqYtTUbm6dyOnb"),
    "O3": ("optica", "Pente Reflexivo", "Reflexão e Espelhos", "mirror", "1ior0mE1YGB72Mxd8qvxzV3Cz9jPAXHtK"),
    "O4": ("optica", "Faça Dinheiro", "Reflexão e Espelhos", "mirror", "1e_2GJPypsm1wBq7R3rcTY-sGRXTwdc9x"),
    "O5": ("optica", "Refração", "Refração e Lentes", "lens", "13lpfZeUFGkaxgwbiOmaAdBnZJ1qA_bAc"),
    "O6": ("optica", "Lente d'Água", "Refração e Lentes", "lens", "1ABJU54nTpWpzYzK0Yw-sOlsDGP32ZhGI"),
    "O7": ("optica", "Lente Convergente", "Refração e Lentes", "lens", "1B9U_YADUGEfas2O809bsXcvbvk-gl7Ed"),
    "O8": ("optica", "Espelho Côncavo", "Reflexão e Espelhos", "mirror", "1DLr1EDDp4rC2FweQrbLDGMTsW2kWdQqQ"),
    "O9": ("optica", "Água Óptica", "Refração e Lentes", "lens", "1fheOGRdEJKyUu8sGVLGgHCCjZXq52ouW"),
    "O10": ("optica", "Câmara Escura", "Propagação da Luz", "lightray", "19CLCK9YoV7D4nz-yTlQqBh00qOMzPjOx"),
    "O11": ("optica", "Fábrica de Arco-Íris", "Cores e Dispersão", "prism", "1ri3TzRhoRehfocN3qk92oKjZ1lXaq-Ru"),
    "O12": ("optica", "Aquarela", "Cores e Dispersão", "prism", "1llyPZofQ4AJAO-9-jtnMwZ7xA3NcetFE"),
    "O13": ("optica", "Buraquinho", "Propagação da Luz", "lightray", "1n95IqM4YbObFcfiiumC2n7yUJDFKDjU-"),
    # Termodinâmica (14)
    "T1": ("termodinamica", "Temperatura × Calor I", "Calor e Temperatura", "thermometer", "1IYGtrCYvpD1A7n0Jp_IHqi3TuNXkit3Y"),
    "T2": ("termodinamica", "Temperatura × Calor II", "Calor e Temperatura", "thermometer", "1FSOmeUMRWV7D4NL1lCZSg4SPaEeoV3bg"),
    "T3": ("termodinamica", "Equilíbrio Térmico", "Calor e Temperatura", "thermometer", "1Yrtj-qfoOZGDp-we3jWeJjQq9j8kCs2w"),
    "T4": ("termodinamica", "Condução", "Propagação de Calor", "flame", "1NJv-lajGGX4mWOnrQCzCBexqsvDFjdqZ"),
    "T5": ("termodinamica", "Convecção I", "Propagação de Calor", "flame", "1WQz7DGdPh_WCwFNIcAqFgPkspvD9yDpU"),
    "T6": ("termodinamica", "Convecção II", "Propagação de Calor", "flame", "10d7ol9ZvQ9b_XTy-bXEmZjHZd8l9RqN3"),
    "T7": ("termodinamica", "Irradiação", "Propagação de Calor", "flame", "1MQ7Uho2j9bBQQy5etalyt6fWBomCHkW-"),
    "T8": ("termodinamica", "Dilatação Térmica I", "Dilatação e Mudanças de Estado", "thermometer", "16Bfdng3LRcm7-cWMCkwLTQXVn2hED8Nj"),
    "T9": ("termodinamica", "Dilatação Térmica II", "Dilatação e Mudanças de Estado", "thermometer", "1fZbdszHDtoNWqslKe84MPiCTycBVbu5b"),
    "T10": ("termodinamica", "Mudança de Estado I", "Dilatação e Mudanças de Estado", "flame", "1y4mKbr6PuU2xmWAb5DqSOlHjfm5Inc8H"),
    "T11": ("termodinamica", "Mudança de Estado II", "Dilatação e Mudanças de Estado", "flame", "1tveb7Yo7W8DIX3J2Py5nCXBPC9AGMPtT"),
    "T12": ("termodinamica", "Dissipação de Energia", "Energia Térmica e Combustão", "flame", "1ZUD-f5cYR4L9mWIxWeeCcwfge4fhJ7YW"),
    "T13": ("termodinamica", "Combustão", "Energia Térmica e Combustão", "flame", "1zH9eq4bwCs_jNu3K1AupoeVfL1X_VrbK"),
    "T14": ("termodinamica", "Mais Frio ou Mais Quente?", "Calor e Temperatura", "thermometer", "1JPVzYreCcGGXE4g2UDvFHmxNVw3_RT0b"),
}


SECTION_RE = re.compile(
    r"^(OBJETIVO|CONTEXTO|ID[EÉ]IA DO EXPERIMENTO|"
    r"TABELA D[OA]S? MATERIA(?:L|IS)|MATERIAIS|"
    r"MONTAGEM EM S[EÉ]RIE E EM PARALELO|MONTAGEM|PROCEDIMENTO|COMO FAZER|"
    r"COMENT[AÁ]RIOS?|ESQUEMA GERAL DE MONTAGEM|ESQUEMA DE MONTAGEM)\s*:\s*(.*)$",
    re.IGNORECASE,
)


def fold_text(value: str) -> str:
    nfd = unicodedata.normalize("NFD", value.lower())
    return "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")


def clean_line_spaces(text: str) -> str:
    return re.sub(r"[ \t]+", " ", text).strip()


def parse_material_lines(raw_lines: list[str]) -> list[dict[str, str]]:
    """Extrai linhas estruturadas [{item, note}] de uma seção TABELA DO MATERIAL."""
    cells: list[str] = []
    for raw in raw_lines:
        stripped = raw.strip()
        if not stripped or re.fullmatch(r"_+", stripped):
            continue
        # Ignora cabeçalhos de tabela
        if stripped.lower() in {"item", "observações", "observacoes", "material"}:
            continue
        # Suporta caso haja duas colunas separadas por tab na mesma linha
        if "\t" in raw.lstrip("\t"):
            parts = [clean_line_spaces(p) for p in raw.lstrip("\t").split("\t")]
            for p in parts:
                if p and p.lower() not in {"item", "observações", "observacoes"}:
                    cells.append(p)
        else:
            # Em arquivos exportados do Google Docs, células vazias podem vir como '\t'
            cells.append(clean_line_spaces(stripped))

    # Reprocessa respeitando pares (Item, Observação) via linhas originais com '\t'
    # quando há células de observação vazias
    paired: list[dict[str, str]] = []
    # Estratégia fiel à estrutura tabular de exportação do Docs:
    # Após "Item" e "\tObservações", cada linha iniciada por '\t' alterna item/obs,
    # exceto linhas só com '\t' seguido de '' que representam observação vazia.
    raw_cells: list[str] = []
    started = False
    for raw in raw_lines:
        s = raw.strip()
        if re.fullmatch(r"_+", s):
            continue
        if not started:
            if s.lower() == "item":
                started = True
                continue
            if not s:
                continue
            started = True
        if s.lower() in {"observações", "observacoes"} and not raw_cells:
            continue
        if raw.startswith("\t"):
            val = clean_line_spaces(raw[1:])
            # Caso raro de tab interna separando item e obs na mesma linha
            if "\t" in raw[1:]:
                p1, p2 = (clean_line_spaces(x) for x in raw[1:].split("\t", 1))
                raw_cells.append(p1)
                raw_cells.append(p2)
            else:
                raw_cells.append(val)
        elif s:
            # Linha sem tab dentro da tabela: anexa à célula anterior se houver
            if raw_cells:
                raw_cells[-1] = f"{raw_cells[-1]} {clean_line_spaces(s)}".strip()
            else:
                raw_cells.append(clean_line_spaces(s))

    # Limpa possíveis sobras vazias no início
    while raw_cells and not raw_cells[0]:
        raw_cells.pop(0)

    i = 0
    while i < len(raw_cells):
        item = raw_cells[i]
        note = raw_cells[i + 1] if i + 1 < len(raw_cells) else ""
        if item:
            # Normaliza capitalização inicial se estiver todo minúsculo
            paired.append({"item": item, "note": note})
        i += 2

    # Fallback se algum doc não seguiu tabulação padrão
    if not paired and cells:
        for c in cells:
            paired.append({"item": c, "note": ""})

    return paired


def parse_bullet_steps(lines: list[str]) -> list[str]:
    """Transforma linhas de montagem/comentário em uma lista limpa de passos/itens."""
    items: list[str] = []
    current_group = ""
    for raw in lines:
        s = raw.strip()
        if not s or re.fullmatch(r"_+", s):
            continue
        if s.upper().startswith("ESQUEMA "):
            continue
        # Detecta subgrupos como "* Montagem em Série:" seguidos de sub-itens "   * ..."
        is_sub = raw.startswith("   *") or raw.startswith("  *") or raw.startswith("\t*")
        cleaned = re.sub(r"^[*\-•]+\s*", "", s)
        cleaned = clean_line_spaces(cleaned)
        if not cleaned:
            continue
        if not is_sub and re.match(r"^Montagem\s+em\s+.+:$", cleaned, re.IGNORECASE):
            current_group = cleaned.rstrip(":")
            continue
        if is_sub and current_group:
            items.append(f"[{current_group}] {cleaned}")
        elif re.match(r"^[*\-•]", s):
            if not is_sub:
                current_group = ""
            items.append(cleaned)
        else:
            if items:
                items[-1] = f"{items[-1]} {cleaned}"
            else:
                items.append(cleaned)
    return items


def parse_paragraphs(lines: list[str]) -> list[str]:
    paras: list[str] = []
    buf: list[str] = []
    for raw in lines:
        s = clean_line_spaces(raw)
        if not s or re.fullmatch(r"_+", s):
            if buf:
                paras.append(" ".join(buf))
                buf = []
            continue
        if s.upper().startswith("ESQUEMA "):
            continue
        buf.append(s)
    if buf:
        paras.append(" ".join(buf))
    return paras


def parse_block(text: str) -> dict[str, Any]:
    """Faz parsing das seções de um bloco (experimento principal ou anexo)."""
    sections: dict[str, list[str]] = {
        "objective": [],
        "context": [],
        "idea": [],
        "materials": [],
        "steps": [],
        "comments": [],
    }
    current_key: str | None = None
    for raw in text.splitlines():
        candidate = raw.lstrip(" \t")
        m = SECTION_RE.match(candidate)
        if m:
            hdr = fold_text(m.group(1))
            rest = m.group(2).strip()
            if hdr.startswith("objetivo"):
                current_key = "objective"
            elif hdr.startswith("contexto"):
                current_key = "context"
            elif hdr.startswith("ideia"):
                current_key = "idea"
            elif "materia" in hdr:
                current_key = "materials"
            elif "montagem" in hdr or "procedimento" in hdr or "como fazer" in hdr:
                current_key = "steps"
            elif hdr.startswith("coment"):
                current_key = "comments"
            elif hdr.startswith("esquema"):
                current_key = None
            if current_key and rest:
                sections[current_key].append(rest)
        else:
            if current_key:
                sections[current_key].append(raw)

    objective = " ".join(parse_paragraphs(sections["objective"]))
    context = parse_paragraphs(sections["context"])
    idea = parse_paragraphs(sections["idea"])
    materials = parse_material_lines(sections["materials"])
    steps = parse_bullet_steps(sections["steps"])
    comments = parse_bullet_steps(sections["comments"])
    return {
        "objective": objective,
        "context": context,
        "idea": idea,
        "materials": materials,
        "steps": steps,
        "comments": comments,
    }


def parse_doc_text(raw_text: str) -> dict[str, Any]:
    text = raw_text.lstrip("\ufeff").replace("\r\n", "\n")

    # Separa possível ANEXO (ex.: ANEXO / ANEXO 1 / ANEXO I)
    annex_match = re.search(r"\n\s*(ANEXO(?:\s+(?:1|I))?\b.*)", text, re.DOTALL | re.IGNORECASE)
    main_text = text[: annex_match.start()] if annex_match else text
    annex_text = annex_match.group(1) if annex_match else ""

    main_data = parse_block(main_text)

    annex_data = None
    if annex_text:
        annex_lines = [l.strip() for l in annex_text.splitlines()]
        # Extrai título e introdução antes da TABELA DO MATERIAL
        intro_lines: list[str] = []
        annex_title = "Anexo: Lamparinas e Suportes"
        for l in annex_lines:
            if not l or re.fullmatch(r"_+", l):
                continue
            if re.match(r"^ANEXO(?:\s+(?:1|I))?\b", l, re.IGNORECASE):
                continue
            if SECTION_RE.match(l):
                break
            if l.isupper() and len(l) < 60:
                words = l.title().split()
                connectors = {"e", "de", "da", "do", "das", "dos"}
                annex_title = " ".join(
                    w.lower() if i > 0 and w.lower() in connectors else w
                    for i, w in enumerate(words)
                )
            else:
                intro_lines.append(l)
        parsed_annex = parse_block(annex_text)
        annex_data = {
            "title": annex_title,
            "intro": " ".join(intro_lines),
            "materials": parsed_annex["materials"],
            "steps": parsed_annex["steps"],
            "comments": parsed_annex["comments"],
        }

    return {
        **main_data,
        "annex": annex_data,
    }


def detect_safety_flags(
    category_id: str, materials: list[dict[str, str]], steps: list[str], idea: list[str]
) -> list[str]:
    """Detecta alertas de segurança reais (calor/fogo, cortante/vidro, elétrico)."""
    mat_text = fold_text(" ".join(m["item"] + " " + m["note"] for m in materials))
    step_text = fold_text(" ".join(steps))
    mat_and_steps = f"{mat_text} {step_text}"
    # Remove "caixa(s) de fosforo" usada apenas como pesinho/recipiente
    mat_and_steps_clean = re.sub(r"caixas?\s+de\s+fosforo\w*", "", mat_and_steps)

    flags: list[str] = []

    heat_patterns = [
        r"\bvela\b",
        r"\bvelas\b",
        r"\bchama\b",
        r"\bfogo\b",
        r"\bisqueiro\b",
        r"\blamparina",
        r"\bfogao\b",
        r"\bfervent",
        r"\bferver\b",
        r"\bcombust",
        r"\bespiriteira\b",
        r"\bagua\s+quente\b",
        r"\bqueim(?:e|ar|ando)\b",
    ]
    has_match_fire = bool(
        re.search(r"\bfosforo", mat_and_steps_clean)
        and re.search(r"acend|queim|fogo|chama|lamparina|vela", mat_and_steps_clean)
    )
    has_direct_heat = any(re.search(p, mat_and_steps_clean) for p in heat_patterns)
    has_wire_heat = category_id in ("eletricidade", "eletromagnetismo") and bool(
        re.search(r"aquec|esquent", mat_and_steps_clean)
    )
    if has_direct_heat or has_match_fire or has_wire_heat:
        flags.append("heat")

    sharp_patterns = [
        r"\bestilete\b",
        r"\blamina\b",
        r"\bfaca\b",
        r"\btesoura\b",
        r"\bagulha\b",
        r"\balfinete\b",
        r"\bprego\b",
        r"\bvidro\b",
        r"\blatinha",
    ]
    if any(re.search(p, mat_and_steps) for p in sharp_patterns):
        flags.append("sharp")

    if category_id in ("eletricidade", "eletromagnetismo") and re.search(
        r"\bpilha|\bbateria|\bfio|\bcircuito|\bresistor|\besquentar|\bcurto", mat_and_steps
    ):
        flags.append("electric")

    return flags


def export_docs(docs_map: dict[str, str], docs_dir: Path, force: bool = False) -> None:
    docs_dir.mkdir(parents=True, exist_ok=True)
    todo = [
        (code, doc_id)
        for code, doc_id in sorted(docs_map.items())
        if force or not (docs_dir / f"{code}.txt").exists() or (docs_dir / f"{code}.txt").stat().st_size == 0
    ]
    if not todo:
        return

    def worker(code: str, doc_id: str) -> tuple[str, bool, str]:
        out = docs_dir / f"{code}.txt"
        last_err = ""
        for attempt in range(3):
            res = subprocess.run(
                ["gdrive", "readonly", "export", doc_id, str(out), "--format", "txt"],
                capture_output=True,
                text=True,
            )
            if res.returncode == 0 and out.exists() and out.stat().st_size > 0:
                return code, True, ""
            last_err = res.stderr.strip()
            time.sleep(0.5 * (attempt + 1))
        return code, False, last_err

    errors = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(worker, code, doc_id) for code, doc_id in todo]
        for fut in as_completed(futs):
            code, ok, err = fut.result()
            if not ok:
                errors.append((code, err))
    if errors:
        raise RuntimeError(f"Falha ao exportar {len(errors)} documentos: {errors}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh-list", action="store_true")
    parser.add_argument("--force-export", action="store_true")
    parser.add_argument("--scratch-dir", type=Path, default=DEFAULT_SCRATCH)
    args = parser.parse_args()

    args.scratch_dir.mkdir(parents=True, exist_ok=True)
    listing_path = args.scratch_dir / "drive_listing.json"

    if args.refresh_list or not listing_path.exists():
        res = subprocess.run(
            ["gdrive", "readonly", "ls", FOLDER_ID, "--json"],
            capture_output=True,
            text=True,
            check=True,
        )
        listing_path.write_text(res.stdout, encoding="utf-8")

    items = json.loads(listing_path.read_text(encoding="utf-8"))
    pdfs = {
        i["name"][:-4]: i["id"]
        for i in items
        if i["mimeType"] == "application/pdf" and i["name"].endswith(".pdf")
    }
    docs = {
        i["name"]: i["id"]
        for i in items
        if i["mimeType"] == "application/vnd.google-apps.document"
    }

    # Validação cruzada exata de todos os 86 IDs
    assert set(EXPECTED_EXPERIMENTS.keys()) == set(pdfs.keys()), "Divergência nos códigos de PDF!"
    assert set(EXPECTED_EXPERIMENTS.keys()) == set(docs.keys()), "Divergência nos códigos de Docs!"
    for code, (_, _, _, _, expected_pdf_id) in EXPECTED_EXPERIMENTS.items():
        if pdfs[code] != expected_pdf_id:
            raise AssertionError(
                f"PDF ID divergente para {code}: Drive={pdfs[code]} vs Site={expected_pdf_id}"
            )

    docs_dir = args.scratch_dir / "docs_txt"
    export_docs(docs, docs_dir, force=args.force_export)

    # Ordem canônica de exibição: segue CATEGORIES e numeração do código
    cat_order = [c["id"] for c in CATEGORIES]

    def sort_key(code: str) -> tuple[int, int]:
        cat_id = EXPECTED_EXPERIMENTS[code][0]
        num = int(re.search(r"\d+", code).group())
        return (cat_order.index(cat_id), num)

    experiments: list[dict[str, Any]] = []
    issues: list[str] = []

    for code in sorted(EXPECTED_EXPERIMENTS.keys(), key=sort_key):
        cat_id, title, subtopic, icon_key, pdf_id = EXPECTED_EXPERIMENTS[code]
        doc_id = docs[code]
        raw_txt = (docs_dir / f"{code}.txt").read_text(encoding="utf-8-sig")
        parsed = parse_doc_text(raw_txt)

        if not parsed["objective"]:
            issues.append(f"{code}: sem OBJETIVO")
        if not parsed["materials"]:
            issues.append(f"{code}: sem MATERIAIS")
        if not parsed["steps"]:
            issues.append(f"{code}: sem MONTAGEM")

        safety_flags = detect_safety_flags(
            cat_id, parsed["materials"], parsed["steps"], parsed["idea"]
        )

        # Slug amigável e estável para URL hash
        slug = f"{code.lower()}-{re.sub(r'[^a-z0-9]+', '-', fold_text(title)).strip('-')}"

        experiments.append(
            {
                "code": code,
                "slug": slug,
                "title": title,
                "categoryId": cat_id,
                "subtopic": subtopic,
                "icon": icon_key,
                "safetyFlags": safety_flags,
                "drivePdfId": pdf_id,
                "driveDocId": doc_id,
                "driveViewUrl": f"https://drive.google.com/file/d/{pdf_id}/view",
                "drivePreviewUrl": f"https://drive.google.com/file/d/{pdf_id}/preview",
                "driveDownloadUrl": f"https://drive.google.com/uc?export=download&id={pdf_id}",
                "objective": parsed["objective"],
                "idea": parsed["idea"],
                "materials": parsed["materials"],
                "steps": parsed["steps"],
                "comments": parsed["comments"],
                "context": parsed["context"],
                "annex": parsed["annex"],
            }
        )

    catalog = {
        "meta": {
            "title": "Experiências de Física — Professor Mateus",
            "totalExperiments": len(experiments),
            "sourceCredit": "G.E.F. — Grupo de Experimentação em Física (UNESP)",
            "sourceUrl": "https://www2.fc.unesp.br/experimentosdefisica/",
        },
        "categories": CATEGORIES,
        "experiments": experiments,
    }

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    json_path = DATA_DIR / "experiments.json"
    js_path = DATA_DIR / "experiments.js"

    json_str = json.dumps(catalog, ensure_ascii=False, indent=2)
    json_path.write_text(json_str, encoding="utf-8")
    js_path.write_text(
        f"// Gerado automaticamente por scripts/extract_catalog.py\nwindow.EXPERIMENTS_CATALOG = {json_str};\n",
        encoding="utf-8",
    )

    print(f"Catálogo gerado com sucesso: {len(experiments)} experimentos.")
    for cat in CATEGORIES:
        count = sum(1 for e in experiments if e["categoryId"] == cat["id"])
        print(f"  - {cat['name']}: {count} (esperado {cat['count']})")
        assert count == cat["count"], f"Contagem incorreta para {cat['name']}"
    if issues:
        print("AVISOS DE PARSING:")
        for iss in issues:
            print(" ", iss)
    else:
        print("0 avisos de parsing! Todos os 86 roteiros completos.")


if __name__ == "__main__":
    main()
