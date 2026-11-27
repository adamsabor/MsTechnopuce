import math
"""Modèle de coûts V7 · Technopuce · Afrique (2 sites d'assemblage) + Inde (entrepôt loué).
SUJET = donnée du sujet ; tout le reste = hypothèse de modélisation (paramètres ci-dessous)."""
import json
from math import radians, sin, cos, asin, sqrt

def hav(a, b):
    la1, lo1, la2, lo2 = map(radians, (a[0], a[1], b[0], b[1]))
    d = sin((la2-la1)/2)**2 + cos(la1)*cos(la2)*sin((lo2-lo1)/2)**2
    return 2*6371*asin(sqrt(d))

# ---------------- SUJET ----------------
BUDGET = dict(total=70.0, douane=30.0, tl=40.0, intl=18.0, secu=9.0, domest=8.0, express=4.0, logi=1.0)
AF_SHIP = 900; AF_UNIT = 20000*0.1361                 # 2 722 € / expédition (p.6)
AF_BASE = AF_SHIP*AF_UNIT/1e6                          # 2,45 M€
AF_T = 685; IN_T = 433
KIN = (-4.252, 15.253); JNB = (-26.139, 28.246)      # BZV Maya-Maya ; JNB OR Tambo
# pays, t, code aéroport, (lat,lon), port, hub, mode depuis le site
C = [
 ("Afrique du Sud",120,"JNB",(-26.139,28.246),"Durban","sa","local"),
 ("Ghana",90,"ACC",(5.605,-0.167),"Tema","co","air"),
 ("Nigeria",80,"LOS",(6.577,3.321),"Apapa / Lekki","co","air"),
 ("RD Congo",60,"FIH",(-4.386,15.445),"Matadi / Kinshasa","co","route"),
 ("Égypte",45,"CAI",(30.122,31.406),"Alexandrie / Sokhna","co","air"),
 ("Côte d’Ivoire",40,"ABJ",(5.261,-3.926),"Abidjan","co","air"),
 ("Kenya",35,"NBO",(-1.319,36.927),"Mombasa","sa","air"),
 ("Maroc",30,"CMN",(33.367,-7.59),"Casablanca / Tanger Med","co","air"),
 ("Libye",25,"MJI",(32.894,13.276),"Tripoli / Misrata","co","air"),
 ("Tanzanie",21,"DAR",(-6.878,39.203),"Dar es Salaam","sa","air"),
 ("Mali",20,"BKO",(12.534,-7.95),"enclavé (Dakar / Abidjan)","co","air"),
 ("Tunisie",15,"TUN",(36.851,10.227),"Radès","co","air"),
 ("Ouganda",15,"EBB",(0.042,32.443),"enclavé (Mombasa)","sa","air"),
 ("Guinée",15,"CKY",(9.576,-13.612),"Conakry","co","air"),
 ("Mozambique",13,"MPM",(-25.92,32.573),"Maputo","sa","route"),
 ("Cameroun",9,"DLA",(4.006,9.719),"Douala","co","air"),
 ("Angola",8,"LAD",(-8.858,13.231),"Luanda","co","air"),
 ("Bénin",7,"COO",(6.357,2.384),"Cotonou","co","air"),
 ("Libéria",7,"ROB",(6.234,-10.362),"Monrovia","co","air"),
 ("Algérie",6,"ALG",(36.691,3.215),"Alger","co","air"),
 ("Congo",6,"BZV",(-4.252,15.253),"Pointe-Noire","co","local"),
 ("Sénégal",6,"DSS",(14.67,-17.07),"Dakar","co","air"),
 ("Botswana",6,"GBE",(-24.555,25.918),"enclavé (Durban)","sa","route"),
 ("Zimbabwe",6,"HRE",(-17.932,31.093),"enclavé (Beira / Durban)","sa","route"),
]
assert len(C)==24 and abs(sum(c[1] for c in C)-AF_T)<1

# ---------------- HYPOTHÈSES ----------------
SC = {
 "prudent":   dict(air_gain=0.10, sea=0.20, sea_mult=1.30, val=0.70, hub=0.30, air_mult=1.15, road_mult=1.15),
 "central":   dict(air_gain=0.15, sea=0.35, sea_mult=1.00, val=0.50, hub=0.25, air_mult=1.00, road_mult=1.00),
 "ambitieux": dict(air_gain=0.25, sea=0.50, sea_mult=0.80, val=0.40, hub=0.20, air_mult=0.85, road_mult=0.85),
}
AIR_SHARE = 0.85                    # part « fret principal » dans les 3,58 €/kg du CIP (le reste = arrivée/livraison)
CARRY_RATE = 0.08                   # coût du capital sur le stock
CARDS_PER_KG = 100000/600           # sujet : 100 000 cartes ≈ 600 kg
HUB = {  # coût mer rendu au site (€/kg, central) et jours de transit : mer / air
  "sa": dict(sea=0.45, d_sea=28, d_air=5),   # Shanghai→Durban 22-35 j (DP World) ; route N3 vers Johannesburg
  "co": dict(sea=0.70, d_sea=38, d_air=8),   # Shanghai→Pointe-Noire 30-45 j (Goodhope) ; RN1 548 km vers Brazzaville
}
SAFETY_DAYS = 7
def carry(hub, val):  # €/kg
    days = HUB[hub]["d_sea"] + SAFETY_DAYS - HUB[hub]["d_air"]
    return val*CARDS_PER_KG*CARRY_RATE*days/365

def africa(sc, sea_override=None):
    p = SC[sc]; sea = p["sea"] if sea_override is None else sea_override
    base_kg = AF_BASE*1e6/(AF_T*1000)
    air_main_base = base_kg*AIR_SHARE
    air_main = air_main_base*(1-p["air_gain"])
    rows=[]; W=dict(sea=0,contrat=0,hub=0,reg=0,dest_base=0)
    tot=0
    for (n,t,ap,xy,port,hub,mode) in C:
        h = KIN if hub=="co" else JNB
        d = hav(h, xy); kg=t*1000
        sea_unit = HUB[hub]["sea"]*p["sea_mult"] + carry(hub,p["val"])
        up = (1-sea)*air_main + sea*sea_unit
        if mode=="local": r = 0.06
        elif mode=="route": r = (0.10 + 0.00025*d*1.3 + 0.10)*p["road_mult"]
        else: r = (0.35 + 0.00040*d)*p["air_mult"]
        unit = up + p["hub"] + r
        cost = unit*kg/1e6; base = base_kg*kg/1e6
        rows.append(dict(pays=n,t=t,hub=hub,km=round(d),mode=mode,aero=ap,port=port,reg=round(r,2),unit=round(unit,2),cost=cost,base=base))
        tot+=cost
        W["sea"]  += sea*(sea_unit-air_main_base)*kg/1e6                  # bascule d'une part en mer (vs fret aérien actuel)
        W["contrat"] += (1-sea)*(air_main-air_main_base)*kg/1e6            # remise contrat aérien groupé
        W["hub"]  += p["hub"]*kg/1e6
        W["reg"]  += r*kg/1e6
        W["dest_base"] += (base_kg-air_main_base)*kg/1e6                   # arrivée/livraison déjà comprise dans le CIP actuel
    W["reg_net"] = W["reg"]-W["dest_base"]
    return dict(base=AF_BASE,total=tot,rows=rows,W=W,base_kg=base_kg,air_main=air_main,air_main_base=air_main_base,
                sea_co=HUB["co"]["sea"]*p["sea_mult"]+carry("co",p["val"]), sea_sa=HUB["sa"]["sea"]*p["sea_mult"]+carry("sa",p["val"]))

# ---------------- INDE ----------------
SEA_IN = 0.60                                    # part du volume Inde par mer (un seul scénario)
EUR_INR = 108
# ---- Surface de l'entrepôt : besoin calculé depuis les flux, puis réserve ----
KG_PAL = 600            # 100 000 cartes = 600 kg = 1 palette (sujet)
CONT_T = 8              # tonnes de cartes par conteneur 40 pieds (modèle)
GROWTH = 1.5**(1/4)-1   # PFO x1,5 en 4 ans (sujet) -> +10,7 % par an, appliqué aux volumes
HORIZON = 5             # durée du bail (ans)
RESERVE = 2             # on loue le double du besoin à l'horizon (choix de prudence)
def besoin_surface(T, sea=SEA_IN):
    stock_moy = T*sea*21/365                     # tampon de 21 jours sur la part par mer
    pointe = stock_moy*1.5 + CONT_T              # aléa x1,5 + un conteneur en cours de déchargement
    pal = math.ceil(pointe*1000/KG_PAL)
    st = pal/4*1.44*2.5                          # rayonnage 4 niveaux, emplacement 1,44 m², allées x2,5
    pcont = math.ceil(CONT_T*1000/KG_PAL)
    z = [("Stockage", f"{pal} palettes de pointe ÷ 4 niveaux × 1,44 m² × 2,5 (allées)", st),
         ("Réception et contrôle", f"2 conteneurs de {pcont} palettes posés au sol + poste de contrôle (30 m²)", 2*pcont*1.44*1.5+30),
         ("Préparation et colisage", "2 postes de 15 m² + 2 palettes par ville livrée (19 villes)", 2*15+19*2*1.44),
         ("Regroupement et quai de départ", "19 villes × 4 m² + quai de 30 m²", 19*4+30),
         ("Zone sécurisée", "sas et poste de comptage (60 m²) ; le stock est dans la cage", 60),
         ("Retours, litiges, rebuts", "forfait", 30),
         ("Emballages, palettes vides", "forfait", 30),
         ("Bureaux, vestiaires, sanitaires", "14 personnes (équipe de 9 + 5 agents de sécurité)", 60)]
    sub = sum(x[2] for x in z); circ = 0.25*sub
    return dict(T=T, stock_moy=stock_moy, pointe=pointe, pal=pal, zones=[dict(n=a, rule=b, m2=c) for a,b,c in z], sub=sub, circ=circ, total=sub+circ)
BES0 = besoin_surface(IN_T); BES5 = besoin_surface(IN_T*(1+GROWTH)**HORIZON)
SQM = int(math.ceil(RESERVE*BES5['total']/100.0))*100
SQFT = SQM*10.764
def ops_bottom_up(sqm=SQM, sea=SEA_IN):
    """Exploitation 3PL, M€/an : le personnel suit l'activité (volumes), les charges suivent la surface."""
    inr = lambda x: x/108/1e6
    pers = (1*120000+2*55000+6*25000)*12*1.25     # 1 responsable, 2 superviseurs, 6 opérateurs, charges 25 %
    sec  = 5*22000*12*1.25                        # 5 agents de sécurité
    util = 60000*12*sqm/1000                      # énergie, eau, entretien : 60 000 ₹ par mois pour 1 000 m²
    stock_val = IN_T*1000*sea*(21/365)*CARDS_PER_KG*0.5/1e6
    d = dict(pers=inr(pers), sec=inr(sec), util=inr(util), ins=0.003*stock_val)
    d['direct']=sum(d.values()); d['marge']=0.15*d['direct']; d['sous_total']=d['direct']+d['marge']
    d['imprevus']=0.25*d['sous_total']; d['calc']=d['sous_total']+d['imprevus']; d['stock_val']=stock_val
    return d
OPS_RET = round(ops_bottom_up()['calc']*1.35, 2)  # exploitation retenue = calcul + 35 % (comme avant)
OPS_F = OPS_RET/0.15
def india(sc, phase):
    P = {
     "prudent":   dict(base_air=2.6, base_dest=0.90, cons=0.05, sea_landed=0.52, val=0.70, dist=0.40, rent_psf=32, ops=0.20*OPS_F, wms=0.05),
     "central":   dict(base_air=2.4, base_dest=0.80, cons=0.10, sea_landed=0.40, val=0.50, dist=0.30, rent_psf=28, ops=OPS_RET, wms=0.04),
     "ambitieux": dict(base_air=2.2, base_dest=0.70, cons=0.15, sea_landed=0.32, val=0.40, dist=0.25, rent_psf=24, ops=0.12*OPS_F, wms=0.035),
    }[sc]
    kg = IN_T*1000
    base_unit = P["base_air"]+P["base_dest"]; base = base_unit*kg/1e6
    sea = SEA_IN
    days = 20 + 21 - 4                             # mer 14-18 j + dédouanement ; 3 sem. de stock ; air 4 j
    carry_in = P["val"]*CARDS_PER_KG*CARRY_RATE*days/365
    up_air = P["base_air"]*(1-P["cons"]) + 0.10
    up_sea = P["sea_landed"] + carry_in
    unit = (1-sea)*up_air + sea*up_sea + P["dist"]
    var = unit*kg/1e6
    rent = SQFT*(P["rent_psf"]+2)*12/EUR_INR/1e6   # +2 ₹ de charges communes (CAM)
    fixed = rent+P["ops"]+P["wms"]
    return dict(base=base, base_unit=base_unit, unit=unit, var=var, rent=rent, ops=P["ops"], wms=P["wms"], fixed=fixed, total=var+fixed,
                sea=sea, up_air=up_air, up_sea=up_sea, carry=carry_in, P=P)

def breakeven_sea(sc):
    lo,hi=0,1
    for _ in range(40):
        mid=(lo+hi)/2
        if africa(sc,mid)["total"]>AF_BASE: lo=mid
        else: hi=mid
    return hi

if __name__=="__main__":
    res={}
    print("=== AFRIQUE ===")
    for sc in SC:
        a=africa(sc); W=a["W"]
        print(f"{sc:9s} base {a['base']:.3f} → {a['total']:.3f}  ({a['total']-a['base']:+.3f} M€, {(a['total']/a['base']-1)*100:+.1f} %)  | mer {W['sea']:+.3f} contrat {W['contrat']:+.3f} hub {W['hub']:+.3f} régional net {W['reg_net']:+.3f}  | sea_co {a['sea_co']:.2f} sea_sa {a['sea_sa']:.2f}")
        res["africa_"+sc]=dict(base=a["base"],total=a["total"],W=W,sea_co=a["sea_co"],sea_sa=a["sea_sa"],air_main=a["air_main"],air_main_base=a["air_main_base"])
    print("seuil de rentabilité (part mer) central :", round(breakeven_sea('central'),3), " prudent:", round(breakeven_sea('prudent'),3))
    print("=== INDE ===")
    for sc in SC:
        for ph in (1,2):
            i=india(sc,ph)
            print(f"{sc:9s} P{ph} base {i['base']:.3f} → {i['total']:.3f} (var {i['var']:.3f} + fixe {i['fixed']:.3f} = loyer {i['rent']:.3f}+ops {i['ops']:.2f}+wms {i['wms']:.3f}) écart {i['total']-i['base']:+.3f}  | carry {i['carry']:.2f} unit {i['unit']:.2f} base_unit {i['base_unit']:.2f}")
            res[f"india_{sc}_p{ph}"]={k:v for k,v in i.items() if k!='P'}
    print("=== TOTAL (écart vs 70 M€) ===")
    for sc in SC:
        for ph in (1,2):
            d=africa(sc)["total"]-AF_BASE + india(sc,ph)["total"]-india(sc,ph)["base"]
            print(f"{sc:9s} P{ph}: écart {d:+.3f} M€ → budget {BUDGET['total']+d:.2f} M€")
    a=africa("central")
    print()
    for r in sorted(a["rows"], key=lambda r:-r['t']): print(f"{r['pays']:15s} {r['hub']} {r['mode']:6s} {r['km']:5d} km reg {r['reg']:.2f} unit {r['unit']:.2f} cost {r['cost']*1000:5.0f} base {r['base']*1000:5.0f} d {(r['cost']-r['base'])*1000:+4.0f} k€")
    tot={'co':0,'sa':0}; tb={'co':0,'sa':0}; tt={'co':0,'sa':0}
    for r in a["rows"]: tot[r['hub']]+=r['cost']; tb[r['hub']]+=r['base']; tt[r['hub']]+=r['t']
    print(tot,tb,tt)
    nord=[r for r in a["rows"] if r['pays'] in ('Égypte','Maroc','Libye','Tunisie','Algérie')]
    print("Afrique du Nord: t",sum(r['t'] for r in nord)," surcoût central k€",round(sum(r['cost']-r['base'] for r in nord)*1000))
    json.dump(res, open("model7.json","w"), indent=1)
    json.dump([dict(r) for r in a["rows"]], open("rows_central.json","w"), indent=1)
