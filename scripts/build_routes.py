"""Précalcule les tracés réalistes de la carte (exécuté une fois, hors de l'application).

- Mer : réseau maritime mondial du paquet `searoute` (lignes réelles : Malacca, Sri Lanka, Cap…).
- Route : plus court chemin sur les routes Natural Earth 1:10m (domaine public).
- Afrique : liaisons du schéma révisé de l'équipe (reference/schema_flux_afrique.json) :
  couloirs maritimes depuis Pointe-Noire (escale par escale) et routes depuis les ports ou les gateways.

Sortie : src/data/routes.json (tracés simplifiés, ~quelques dizaines de ko). L'application reste hors ligne.

Prérequis (environnement séparé) :
  pip install searoute==1.4.3 pyshp==2.3.1 shapely
  curl -O https://naciscdn.org/naturalearth/10m/cultural/ne_10m_roads.zip && unzip ne_10m_roads.zip -d roads
Usage :
  python scripts/build_routes.py <dossier_contenant_ne_10m_roads.shp>
"""
import heapq
import json
import math
import os
import sys

import searoute
import shapefile
from shapely.geometry import LineString

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROADS = os.path.join(sys.argv[1], "ne_10m_roads.shp")

# --- points (lon, lat), identiques à src/geo.ts ---
SHANGHAI_PORT = (121.9, 30.9)
P = {
    "durban": (31.03, -29.87), "pointe-noire": (11.86, -4.78), "nhava-sheva": (72.95, 18.95),
    "bom": (72.866, 19.09), "jnb": (28.246, -26.139), "bzv": (15.253, -4.252), "bhiwandi": (73.048, 19.281),
}
VILLES = {
    "Chennai": (80.2707, 13.0827), "Mumbai": (72.8777, 19.076), "New Delhi": (77.209, 28.6139), "Lucknow": (80.9462, 26.8467),
    "Bangalore": (77.5946, 12.9716), "Hyderabad": (78.4867, 17.385), "Jaipur": (75.7873, 26.9124), "Ahmedabad": (72.5714, 23.0225),
    "Kolkata": (88.3639, 22.5726), "Chandigarh": (76.7794, 30.7333), "Ranchi": (85.3096, 23.3441), "Pune": (73.8567, 18.5204),
    "Madurai": (78.1198, 9.9252), "Bhubaneswar": (85.8245, 20.2961), "Gurgaon": (77.0266, 28.4595), "Shillong": (91.8933, 25.5788),
    "Bhopal": (77.4126, 23.2599), "Gandhinagar": (72.6369, 23.2156),
}
SCHEMA = json.load(open(os.path.join(ROOT, "reference", "schema_flux_afrique.json"), encoding="utf-8"))
NOEUD = {k: tuple(v["at"]) for k, v in SCHEMA["noeuds"].items()}
TRAVERSEES = {("bzv", "kinshasa")}  # fleuve Congo sans pont : ligne directe dans l'application


def hav(a, b):
    lo1, la1, lo2, la2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    d = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(d))


# --- graphe routier (Afrique + Asie du Sud) ---
def build_graph():
    r = shapefile.Reader(ROADS)
    G = {}
    key = lambda p: (round(p[0], 3), round(p[1], 3))

    def add(a, b, w):
        G.setdefault(a, {})[b] = min(w, G.get(a, {}).get(b, 1e18))
        G.setdefault(b, {})[a] = min(w, G.get(b, {}).get(a, 1e18))

    ends = []
    for sr in r.iterShapeRecords():
        rec = sr.record
        if rec["continent"] not in ("Africa", "Asia"):
            continue
        ferry = rec["type"] == "Ferry Route"
        pts = sr.shape.points
        parts = list(sr.shape.parts) + [len(pts)]
        for i in range(len(parts) - 1):
            seg = [key(p) for p in pts[parts[i]:parts[i + 1]]]
            for a, b in zip(seg, seg[1:]):
                if a != b:
                    add(a, b, hav(a, b) * (3 if ferry else 1))
            if seg:
                ends += [seg[0], seg[-1]]
    # jonctions : extrémités à moins de 3 km reliées
    grid = {}
    for e in ends:
        grid.setdefault((int(e[0] / 0.05), int(e[1] / 0.05)), []).append(e)
    for (gx, gy), es in grid.items():
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for e2 in grid.get((gx + dx, gy + dy), []):
                    for e in es:
                        if e < e2:
                            d = hav(e, e2)
                            if d < 3:
                                add(e, e2, d + 0.5)
    return G


def nearest(G, p, max_km=60):
    best, bd = None, 1e18
    for n in G:
        if abs(n[0] - p[0]) > 1 or abs(n[1] - p[1]) > 1:
            continue
        d = hav(n, p)
        if d < bd:
            best, bd = n, d
    return best if bd < max_km else None


def dijkstra(G, s, t):
    dist = {s: 0}
    prev = {}
    pq = [(0, s)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == t:
            break
        if d > dist[u]:
            continue
        for v, w in G[u].items():
            nd = d + w
            if nd < dist.get(v, 1e18):
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))
    if t not in dist:
        return None
    path = [t]
    while path[-1] != s:
        path.append(prev[path[-1]])
    return path[::-1]


def simplify(coords, tol):
    ls = LineString(coords).simplify(tol, preserve_topology=False)
    return [[round(x, 3), round(y, 3)] for x, y in ls.coords]


def road(G, a, b):
    s, t = nearest(G, a), nearest(G, b)
    if not s or not t:
        return None
    p = dijkstra(G, s, t)
    if not p:
        return None
    return simplify([a] + p + [b], 0.02)


def sea(a, b):
    r = searoute.searoute(a, b, units="km")
    return simplify(r["geometry"]["coordinates"], 0.08), round(r["properties"]["length"])


out = {"meta": {"source": "searoute (réseau maritime) ; Natural Earth 1:10m roads (domaine public)", "simplification": "Douglas-Peucker", "note": "Brazzaville → Kinshasa : traversée du fleuve Congo (pas de pont), tracée en ligne directe dans l'application. Afrique : liaisons de reference/schema_flux_afrique.json."}, "mer": {}, "route": {}, "km": {}}
for k in ("durban", "pointe-noire", "nhava-sheva"):
    out["mer"][k], out["km"][f"mer:{k}"] = sea(SHANGHAI_PORT, P[k])
    print("mer", k, len(out["mer"][k]), "points", out["km"][f"mer:{k}"], "km")
# couloirs maritimes Afrique, escale par escale
for nom, escales in SCHEMA["couloirs_mer"].items():
    for a, b in zip(escales, escales[1:]):
        k = f"{a}>{b}"
        r = searoute.searoute(NOEUD[a], NOEUD[b], units="km")
        coords = [NOEUD[a]] + [tuple(c) for c in r["geometry"]["coordinates"]] + [NOEUD[b]]
        out["mer"][k] = simplify(coords, 0.05)
        out["km"][f"mer:{k}"] = max(round(r["properties"]["length"]), round(hav(NOEUD[a], NOEUD[b])))
        print("mer", nom, k, out["km"][f"mer:{k}"], "km")

G = build_graph()
print("graphe", len(G), "noeuds")
legs = {
    "durban>jnb": (P["durban"], P["jnb"]), "pointe-noire>bzv": (P["pointe-noire"], P["bzv"]),
    "nhava-sheva>bhiwandi": (P["nhava-sheva"], P["bhiwandi"]), "bom>bhiwandi": (P["bom"], P["bhiwandi"]),
}
for v, c in VILLES.items():
    legs[f"bhiwandi>ville:{v}"] = (P["bhiwandi"], c)
AFRIQUE = set()
for p in SCHEMA["pays"].values():
    chaine = p.get("route", [])
    for a, b in zip(chaine, chaine[1:]):
        if (a, b) not in TRAVERSEES:
            legs[f"{a}>{b}"] = (NOEUD[a], NOEUD[b])
            AFRIQUE.add(f"{a}>{b}")
for k, (a, b) in legs.items():
    # livraison locale (port → ville, < 40 km) : ligne directe, le graphe 1:10m est trop grossier en ville
    path = [list(a), list(b)] if k in AFRIQUE and hav(a, b) < 40 else road(G, a, b)
    if path:
        out["route"][k] = path
        out["km"][k] = round(sum(hav(p, q) for p, q in zip(path, path[1:])))
    print("route", k, "ok" if path else "ÉCHEC (repli : arc)", len(path or []), out["km"].get(k))

dst = os.path.join(ROOT, "src", "data", "routes.json")
os.makedirs(os.path.dirname(dst), exist_ok=True)
with open(dst, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
print("écrit", dst, os.path.getsize(dst), "octets")
