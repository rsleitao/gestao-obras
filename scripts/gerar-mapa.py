# Gera src/features/mapa/viseu.ts (contornos SVG dos concelhos) a partir da CAOP.
# Fonte: ContinenteConcelhos.geojson de github.com/nmota/caop_GeoJSON (EPSG:3763).
# Limites: CAOP © Direção-Geral do Território (CC BY 4.0).
# Uso: python3 -I scripts/gerar-mapa.py ContinenteConcelhos.geojson src/features/mapa/viseu.ts /tmp/concelhos.sql
# (o terceiro ficheiro é só o INSERT de referência; os concelhos vivem na migração.)
import json, sys, math
src, out_ts, out_sql = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(src, encoding="utf-8-sig"))
assert d["crs"]["properties"]["name"].endswith("3763")
NOMES = {
 "1801":"Armamar","1802":"Carregal do Sal","1803":"Castro Daire","1804":"Cinfães","1805":"Lamego","1806":"Mangualde",
 "1807":"Moimenta da Beira","1808":"Mortágua","1809":"Nelas","1810":"Oliveira de Frades","1811":"Penalva do Castelo",
 "1812":"Penedono","1813":"Resende","1814":"Santa Comba Dão","1815":"São João da Pesqueira","1816":"São Pedro do Sul",
 "1817":"Sátão","1818":"Sernancelhe","1819":"Tabuaço","1820":"Tarouca","1821":"Tondela","1822":"Vila Nova de Paiva",
 "1823":"Viseu","1824":"Vouzela"}
feats = [f for f in d["features"] if f["properties"]["Distrito"] == "VISEU"]
assert sorted(f["properties"]["DICO"] for f in feats) == sorted(NOMES), "concelhos inesperados"
for f in feats:
    a = f["properties"]["Concelho"].upper(); b = NOMES[f["properties"]["DICO"]].upper()
    assert a == b, (a, b)

def dp(pts, tol):
    if len(pts) < 3: return pts
    (x1,y1),(x2,y2) = pts[0], pts[-1]
    dx, dy = x2-x1, y2-y1; n = math.hypot(dx, dy) or 1e-9
    imax, dmax = 0, -1
    for i in range(1, len(pts)-1):
        x,y = pts[i]
        dist = abs(dy*x - dx*y + x2*y1 - y2*x1)/n if n > 1e-9 else math.hypot(x-x1, y-y1)
        if dist > dmax: imax, dmax = i, dist
    if dmax > tol:
        return dp(pts[:imax+1], tol)[:-1] + dp(pts[imax:], tol)
    return [pts[0], pts[-1]]

def aneis(g):
    if g["type"] == "Polygon": return [g["coordinates"]]
    return g["coordinates"]

TOL = 120.0  # metros
todos = [p for f in feats for poli in aneis(f["geometry"]) for anel in poli for p in anel]
minx = min(p[0] for p in todos); maxx = max(p[0] for p in todos)
miny = min(p[1] for p in todos); maxy = max(p[1] for p in todos)
ESC = 1/100.0  # 1 unidade = 100 m
W = round((maxx-minx)*ESC); H = round((maxy-miny)*ESC)
tx = lambda x: round((x-minx)*ESC, 1)
ty = lambda y: round((maxy-y)*ESC, 1)

def area_centroide(anel):
    a = cx = cy = 0.0
    for (x1,y1),(x2,y2) in zip(anel, anel[1:]):
        c = x1*y2 - x2*y1; a += c; cx += (x1+x2)*c; cy += (y1+y2)*c
    a /= 2
    return abs(a), (cx/(6*a), cy/(6*a)) if a else anel[0]

saida = []
for f in sorted(feats, key=lambda f: f["properties"]["DICO"]):
    partes, maior = [], (0, None)
    for poli in aneis(f["geometry"]):
        for i, anel in enumerate(poli):
            s = dp(anel, TOL)
            if len(s) < 4: continue
            partes.append("M" + "L".join(f"{tx(x):g} {ty(y):g}" for x, y in s[:-1]) + "Z")
            if i == 0:
                ar, c = area_centroide(anel)
                if ar > maior[0]: maior = (ar, c)
    cx, cy = maior[1]
    saida.append({"dico": f["properties"]["DICO"], "nome": NOMES[f["properties"]["DICO"]], "d": "".join(partes), "x": tx(cx), "y": ty(cy)})

with open(out_ts, "w", encoding="utf-8") as o:
    o.write("// GERADO por script a partir da CAOP (Carta Administrativa Oficial de Portugal),\n")
    o.write("// © Direção-Geral do Território, licença CC BY 4.0. Distrito de Viseu, coordenadas\n")
    o.write("// PT-TM06/ETRS89 (EPSG:3763) em hectómetros, contornos simplificados (~120 m).\n")
    o.write("// Não editar à mão.\n\n")
    o.write(f"export const MAPA_VISEU_VIEWBOX = \"0 0 {W} {H}\";\n\n")
    o.write("export const CONCELHOS_VISEU: readonly { dico: string; nome: string; d: string; x: number; y: number }[] = ")
    o.write(json.dumps(saida, ensure_ascii=False, indent=1))
    o.write(";\n")
with open(out_sql, "w", encoding="utf-8") as o:
    o.write(",\n".join(f"  ('{c['dico']}', '{c['nome']}', 'Viseu')" for c in saida))
import os
print(W, H, len(saida), os.path.getsize(out_ts), "bytes")
