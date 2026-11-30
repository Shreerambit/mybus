"""Build road-snapped Bagalkote bus routes from data/bagalkote-map.geojson."""

import heapq
import json
import math
from collections import defaultdict
from pathlib import Path


def haversine(lat1, lon1, lat2, lon2):
    r = math.pi / 180
    dl = (lat2 - lat1) * r
    dn = (lon2 - lon1) * r
    h = math.sin(dl / 2) ** 2 + math.cos(lat1 * r) * math.cos(lat2 * r) * math.sin(dn / 2) ** 2
    return 12742000 * math.asin(min(1, math.sqrt(h)))


def build_graph(geojson_path):
    with open(geojson_path, encoding="utf-8") as f:
        fc = json.load(f)

    drivable = {
        "motorway",
        "trunk",
        "primary",
        "secondary",
        "tertiary",
        "unclassified",
        "residential",
        "living_street",
        "motorway_link",
        "trunk_link",
        "primary_link",
        "secondary_link",
        "tertiary_link",
    }
    penalty = {
        "motorway": 1.0,
        "motorway_link": 1.0,
        "trunk": 1.0,
        "trunk_link": 1.0,
        "primary": 1.03,
        "primary_link": 1.03,
        "secondary": 1.08,
        "secondary_link": 1.08,
        "tertiary": 1.15,
        "tertiary_link": 1.15,
        "unclassified": 1.35,
        "residential": 1.45,
        "living_street": 1.6,
    }

    adj = defaultdict(list)
    nodes = set()
    for feat in fc["features"]:
        props = feat.get("properties", {})
        if props.get("kind") != "road":
            continue
        hw = props.get("h")
        if hw not in drivable:
            continue
        coords = feat["geometry"]["coordinates"]
        factor = penalty.get(hw, 1.3)
        for i in range(len(coords) - 1):
            lon1, lat1 = coords[i]
            lon2, lat2 = coords[i + 1]
            u = (lat1, lon1)
            v = (lat2, lon2)
            d = haversine(lat1, lon1, lat2, lon2)
            adj[u].append((v, d * factor, d))
            adj[v].append((u, d * factor, d))
            nodes.add(u)
            nodes.add(v)
    return adj, list(nodes)


def nearest_node(nodes, lat, lon):
    return min(nodes, key=lambda n: haversine(lat, lon, n[0], n[1]))


def shortest_path(adj, nodes, lat1, lon1, lat2, lon2):
    s = nearest_node(nodes, lat1, lon1)
    t = nearest_node(nodes, lat2, lon2)
    pq = [(0.0, s)]
    cost = {s: 0.0}
    real_dist = {s: 0.0}
    prev = {}
    while pq:
        c, u = heapq.heappop(pq)
        if u == t:
            pts = []
            cur = t
            while cur in prev:
                pts.append([round(cur[0], 5), round(cur[1], 5)])
                cur = prev[cur]
            pts.append([round(s[0], 5), round(s[1], 5)])
            pts.reverse()
            return real_dist[t], pts
        if c > cost.get(u, 1e18):
            continue
        for v, w, raw_d in adj[u]:
            nc = c + w
            if nc < cost.get(v, 1e18):
                cost[v] = nc
                real_dist[v] = real_dist[u] + raw_d
                prev[v] = u
                heapq.heappush(pq, (nc, v))
    return haversine(lat1, lon1, lat2, lon2), [[lat1, lon1], [lat2, lon2]]


def main():
    adj, nodes = build_graph("data/bagalkote-map.geojson")

    def stop(sid, en, kn, lat, lon):
        return {
            "id": sid,
            "en": en,
            "kn": kn,
            "lat": lat,
            "lon": lon,
            "landmark_en": f"{en} bus stop",
            "landmark_kn": f"{kn} ಬಸ್ ನಿಲ್ದಾಣ",
        }

    route_defs = [
        {
            "id": "r4",
            "number": "BGK-101",
            "en": "Bagalkote – Kaladagi",
            "kn": "ಬಾಗಲಕೋಟೆ – ಕಲಾದಗಿ",
            "type": "express",
            "service": "public",
            "stops": [
                stop("bgk-stand", "Bagalkote Bus Stand", "ಬಾಗಲಕೋಟೆ ಬಸ್ ನಿಲ್ದಾಣ", 16.18410, 75.70243),
                stop("bgk-rail", "Bagalkote Railway Station", "ಬಾಗಲಕೋಟೆ ರೈಲ್ವೆ ನಿಲ್ದಾಣ", 16.17932, 75.69993),
                stop("navanagar", "Navanagara Bus Stand", "ನವನಗರ ಬಸ್ ನಿಲ್ದಾಣ", 16.15909, 75.67125),
                stop("college-circle", "College Circle Vidyagiri", "ಕಾಲೇಜು ವೃತ್ತ ವಿದ್ಯಾಗಿರಿ", 16.17435, 75.65920),
                stop("vidyagiri", "Vidyagiri Bus Stop", "ವಿದ್ಯಾಗಿರಿ ಬಸ್ ನಿಲ್ದಾಣ", 16.18179, 75.65878),
                stop("gaddanakeri", "Gaddanakeri", "ಗದ್ದನಕೇರಿ", 16.18392, 75.62339),
                stop("gaddanakeri-cross", "Gaddanakeri Cross", "ಗದ್ದನಕೇರಿ ಕ್ರಾಸ್", 16.18598, 75.61242),
                stop("murnal", "Murnal", "ಮುರನಾಳ", 16.17909, 75.60569),
                stop("tulasigeri", "Tulasigeri", "ತುಳಸಿಗೆರಿ", 16.18921, 75.55472),
                stop("kaladagi", "Kaladagi", "ಕಲಾದಗಿ", 16.20714, 75.49970),
            ],
        },
        {
            "id": "r5",
            "number": "BGK-202",
            "en": "Bagalkote – Keruru",
            "kn": "ಬಾಗಲಕೋಟೆ – ಕೆರೂರ",
            "type": "ordinary",
            "service": "public",
            "stops": [
                stop("bgk-stand", "Bagalkote Bus Stand", "ಬಾಗಲಕೋಟೆ ಬಸ್ ನಿಲ್ದಾಣ", 16.18410, 75.70243),
                stop("bgk-rail", "Bagalkote Railway Station", "ಬಾಗಲಕೋಟೆ ರೈಲ್ವೆ ನಿಲ್ದಾಣ", 16.17932, 75.69993),
                stop("vidyagiri", "Vidyagiri Bus Stop", "ವಿದ್ಯಾಗಿರಿ ಬಸ್ ನಿಲ್ದಾಣ", 16.18179, 75.65878),
                stop("navanagar", "Navanagara Bus Stand", "ನವನಗರ ಬಸ್ ನಿಲ್ದಾಣ", 16.15909, 75.67125),
                stop("simikeri", "Simikeri", "ಸೀಮಿಕೇರಿ", 16.17697, 75.61050),
                stop("hulageri", "Hulageri", "ಹೂಲಗೇರಿ", 16.08732, 75.58333),
                stop("yaragoppa", "Yaragoppa Inam", "ಯರಗೊಪ್ಪ ಇನಾಮ್", 16.07080, 75.55728),
                stop("agasanakoppa", "Agasanakoppa", "ಅಗಸನಕೊಪ್ಪ", 16.05730, 75.56495),
                stop("mattikatti", "Mattikatti", "ಮತ್ತಿಕಟ್ಟಿ", 16.02128, 75.56738),
                stop("keruru-stand", "Keruru Bus Stand", "ಕೆರೂರ ಬಸ್ ನಿಲ್ದಾಣ", 16.01742, 75.54924),
            ],
        },
        {
            "id": "r6",
            "number": "BGK-303",
            "en": "Bagalkote – Kamatagi",
            "kn": "ಬಾಗಲಕೋಟೆ – ಕಮತಗಿ",
            "type": "airavat",
            "service": "public",
            "stops": [
                stop("bgk-stand", "Bagalkote Bus Stand", "ಬಾಗಲಕೋಟೆ ಬಸ್ ನಿಲ್ದಾಣ", 16.18410, 75.70243),
                stop("salagundi", "Salagundi", "ಸಾಲಗುಂದಿ", 16.19010, 75.70522),
                stop("kirasura", "Kirasura", "ಕಿರಸೂರ", 16.19260, 75.75562),
                stop("honnakatti", "Honnakatti", "ಹೊನ್ನಾಕಟ್ಟಿ", 16.16926, 75.74618),
                stop("bevinamatti", "Bevinamatti", "ಬೇವಿನಮಟ್ಟಿ", 16.14612, 75.72896),
                stop("mannikatti", "Mannikatti", "ಮನ್ನಿಕಟ್ಟಿ", 16.16647, 75.77354),
                stop("benakatti", "Benakatti", "ಬೆನಕಟ್ಟಿ", 16.15130, 75.80878),
                stop("shirura", "Shirura", "ಶಿರೂರ", 16.09805, 75.78300),
                stop("ramathala", "Ramathala", "ರಾಮಥಾಳ", 16.09067, 75.87175),
                stop("kamatagi", "Kamatagi", "ಕಮತಗಿ", 16.10517, 75.86592),
            ],
        },
    ]

    for r in route_defs:
        segments = []
        total_m = 0.0
        for i in range(len(r["stops"]) - 1):
            a, b = r["stops"][i], r["stops"][i + 1]
            d, pts = shortest_path(adj, nodes, a["lat"], a["lon"], b["lat"], b["lon"])
            full_pts = [[a["lat"], a["lon"]]] + pts + [[b["lat"], b["lon"]]]
            cleaned = []
            for p in full_pts:
                if not cleaned or cleaned[-1] != p:
                    cleaned.append(p)
            segments.append(cleaned)
            total_m += d
        r["segments"] = segments
        print(f"{r['number']} ({r['en']}): {len(r['stops'])} stops, {sum(len(s) for s in segments)} road points, {total_m/1000:.2f} km")

    out_path = Path("data/bagalkote-routes.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(route_defs, f, separators=(",", ":"), ensure_ascii=False)
    print(f"Wrote {out_path} ({out_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
