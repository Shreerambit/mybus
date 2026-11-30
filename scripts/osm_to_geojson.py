"""Convert an OpenStreetMap (.osm) XML export into compact GeoJSON for My Bus."""

import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path


def assemble_rings(way_refs, ways_by_id):
    """Stitch ordered/unordered outer way coordinate lists into closed polygon rings."""
    segments = [list(ways_by_id[wid]) for wid in way_refs if wid in ways_by_id and len(ways_by_id[wid]) >= 2]
    rings = []
    while segments:
        ring = segments.pop(0)
        changed = True
        while changed and ring[0] != ring[-1]:
            changed = False
            for idx, seg in enumerate(segments):
                if seg[0] == ring[-1]:
                    ring.extend(seg[1:])
                    segments.pop(idx)
                    changed = True
                    break
                if seg[-1] == ring[-1]:
                    ring.extend(reversed(seg[:-1]))
                    segments.pop(idx)
                    changed = True
                    break
                if seg[-1] == ring[0]:
                    ring = seg[:-1] + ring
                    segments.pop(idx)
                    changed = True
                    break
                if seg[0] == ring[0]:
                    ring = list(reversed(seg[1:])) + ring
                    segments.pop(idx)
                    changed = True
                    break
        if len(ring) >= 4 and ring[0] == ring[-1]:
            rings.append(ring)
    return rings


def convert(osm_path, out_path):
    tree = ET.parse(osm_path)
    root = tree.getroot()

    bounds_el = root.find("bounds")
    bounds = (
        {
            "minlat": float(bounds_el.attrib["minlat"]),
            "minlon": float(bounds_el.attrib["minlon"]),
            "maxlat": float(bounds_el.attrib["maxlat"]),
            "maxlon": float(bounds_el.attrib["maxlon"]),
        }
        if bounds_el is not None
        else None
    )

    nodes = {}
    places = []
    stops = []

    for n in root.findall("node"):
        nid = n.attrib["id"]
        lat = round(float(n.attrib["lat"]), 5)
        lon = round(float(n.attrib["lon"]), 5)
        nodes[nid] = [lon, lat]

        tags = {t.attrib["k"]: t.attrib["v"] for t in n.findall("tag")}
        if "place" in tags and (tags.get("name") or tags.get("name:kn")):
            places.append(
                {
                    "type": "Feature",
                    "geometry": {"type": "Point", "coordinates": [lon, lat]},
                    "properties": {
                        "kind": "place",
                        "place": tags["place"],
                        "name": tags.get("name") or tags.get("name:kn"),
                        "name_kn": tags.get("name:kn", ""),
                    },
                }
            )
        elif (
            tags.get("highway") == "bus_stop"
            or tags.get("amenity") == "bus_station"
            or tags.get("public_transport") == "platform"
            or tags.get("railway") == "station"
        ):
            is_rail = tags.get("railway") == "station"
            kind = "rail_station" if is_rail else ("bus_station" if tags.get("amenity") == "bus_station" else "bus_stop")
            name = tags.get("name") or tags.get("local_ref") or tags.get("name:kn") or (
                "Railway Station" if is_rail else "Bus Stop"
            )
            stops.append(
                {
                    "type": "Feature",
                    "geometry": {"type": "Point", "coordinates": [lon, lat]},
                    "properties": {
                        "kind": kind,
                        "name": name,
                        "name_kn": tags.get("name:kn", ""),
                    },
                }
            )

    ways_by_id = {}
    roads = []
    water = []
    rails = []

    keep_highways = {
        "motorway",
        "trunk",
        "primary",
        "secondary",
        "tertiary",
        "unclassified",
        "residential",
        "living_street",
        "service",
        "motorway_link",
        "trunk_link",
        "primary_link",
        "secondary_link",
        "tertiary_link",
    }

    for w in root.findall("way"):
        wid = w.attrib["id"]
        nds = [nodes[nd.attrib["ref"]] for nd in w.findall("nd") if nd.attrib["ref"] in nodes]
        if len(nds) < 2:
            continue
        ways_by_id[wid] = nds
        tags = {t.attrib["k"]: t.attrib["v"] for t in w.findall("tag")}

        hw = tags.get("highway")
        if hw in keep_highways:
            props = {"kind": "road", "h": hw}
            if tags.get("name"):
                props["name"] = tags["name"]
            if tags.get("name:kn"):
                props["name_kn"] = tags["name:kn"]
            if tags.get("ref"):
                props["ref"] = tags["ref"]
            roads.append({"type": "Feature", "geometry": {"type": "LineString", "coordinates": nds}, "properties": props})
        elif tags.get("waterway") in ("river", "canal", "stream") or tags.get("natural") == "water":
            is_poly = nds[0] == nds[-1] and len(nds) >= 4 and tags.get("natural") == "water"
            geom = {"type": "Polygon", "coordinates": [nds]} if is_poly else {"type": "LineString", "coordinates": nds}
            water.append(
                {
                    "type": "Feature",
                    "geometry": geom,
                    "properties": {
                        "kind": "water",
                        "w": tags.get("waterway") or "water",
                        "name": tags.get("name", ""),
                        "name_kn": tags.get("name:kn", ""),
                    },
                }
            )
        elif tags.get("railway") == "rail":
            rails.append(
                {
                    "type": "Feature",
                    "geometry": {"type": "LineString", "coordinates": nds},
                    "properties": {"kind": "rail", "name": tags.get("name", "")},
                }
            )
        elif tags.get("amenity") == "bus_station":
            lon = round(sum(p[0] for p in nds) / len(nds), 5)
            lat = round(sum(p[1] for p in nds) / len(nds), 5)
            stops.append(
                {
                    "type": "Feature",
                    "geometry": {"type": "Point", "coordinates": [lon, lat]},
                    "properties": {
                        "kind": "bus_station",
                        "name": tags.get("name", "Bus Station"),
                        "name_kn": tags.get("name:kn", ""),
                    },
                }
            )

    for rel in root.findall("relation"):
        tags = {t.attrib["k"]: t.attrib["v"] for t in rel.findall("tag")}
        outer_refs = [m.attrib["ref"] for m in rel.findall("member") if m.attrib.get("type") == "way" and m.attrib.get("role") in ("outer", "")]
        if tags.get("natural") == "water" and outer_refs:
            for ring in assemble_rings(outer_refs, ways_by_id):
                water.append(
                    {
                        "type": "Feature",
                        "geometry": {"type": "Polygon", "coordinates": [ring]},
                        "properties": {
                            "kind": "water",
                            "w": tags.get("water", "water"),
                            "name": tags.get("name", ""),
                            "name_kn": tags.get("name:kn", ""),
                        },
                    }
                )
        elif tags.get("amenity") == "bus_station" and outer_refs:
            pts = [pt for ref in outer_refs for pt in ways_by_id.get(ref, [])]
            if pts:
                lon = round(sum(p[0] for p in pts) / len(pts), 5)
                lat = round(sum(p[1] for p in pts) / len(pts), 5)
                stops.append(
                    {
                        "type": "Feature",
                        "geometry": {"type": "Point", "coordinates": [lon, lat]},
                        "properties": {
                            "kind": "bus_station",
                            "name": tags.get("name", "Bus Station"),
                            "name_kn": tags.get("name:kn", ""),
                        },
                    }
                )

    fc = {
        "type": "FeatureCollection",
        "bounds": bounds,
        "features": water + rails + roads + places + stops,
    }
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(fc, f, separators=(",", ":"), ensure_ascii=False)
    print(f"Wrote {len(fc['features'])} features ({Path(out_path).stat().st_size} bytes) to {out_path}")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python scripts/osm_to_geojson.py <input.osm> <output.geojson>")
        sys.exit(1)
    convert(sys.argv[1], sys.argv[2])
