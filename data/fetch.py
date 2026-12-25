"""Downloads neighbourhoods from OpenStreetMap and turns them into walking networks: data/NAME.json.
Run: python3 data/fetch.py            (all areas below)
     python3 data/fetch.py NAME "Label" LAT LON   (any other place)"""
import json, math, os, sys, time, urllib.parse, urllib.request
from collections import defaultdict

AREAS = {"vienna": ("Vienna, Josefstadt and Neubau", 48.2055, 16.3480), "hamburg": ("Hamburg, Eimsbüttel", 53.5745, 9.9560),
         "edinburgh": ("Edinburgh, Marchmont", 55.9390, -3.1930), "bengaluru": ("Bengaluru, Indiranagar", 12.9719, 77.6412)}
HALF, EDGE, STEP = 600, 400, 10  # metres: half the study square, extra margin of streets around it, longest piece of street
NOT_WALKED = {"motorway", "motorway_link", "trunk", "trunk_link", "construction", "proposed", "corridor", "elevator", "platform", "raceway", "bus_guideway", "razed", "abandoned"}
SIDESTEP = 15  # metres: pavements and roadway are often drawn as separate lines; people can step between lines this close
MAIN_ROADS = {"primary", "primary_link", "secondary", "secondary_link", "trunk"}  # these are crossed only where the map shows a way
FOOT = {"footway", "pedestrian"}
SITE_TAGS = ("highway", "footway", "access", "foot", "incline", "width", "surface",
             "crossing", "bridge", "tunnel", "indoor", "motor_vehicle", "vehicle", "bicycle")

def way_kind(t):
    if (t["highway"] == "steps" or t.get("footway") == "crossing"
            or any(t.get(key, "no") != "no" for key in ("crossing", "bridge", "tunnel", "indoor"))):
        return "bad"
    # Conservative screening only. Unknown grade still requires a field check.
    if (t["highway"] in FOOT and t.get("incline", "0") in ("0", "0%", "0.0%")
            and all(t.get(k, "no") == "no" for k in ("vehicle", "motor_vehicle"))
            and t.get("bicycle") != "designated"):
        return "foot"
    return "road"

NOT_HOMES = {"garage", "garages", "shed", "roof", "carport", "hut", "school", "university", "college", "kindergarten", "church", "chapel", "cathedral", "mosque", "temple", "synagogue", "hospital", "office", "commercial", "retail", "industrial", "warehouse", "public", "civic", "government", "train_station", "transportation", "kiosk", "service", "greenhouse", "ruins", "construction", "hotel", "supermarket", "sports_centre", "grandstand", "toilets", "parking", "bunker", "storage_tank", "fire_station"}

def overpass(q):
    for wait in (5, 20, 40, 0):
        try:
            r = urllib.request.Request("https://overpass-api.de/api/interpreter", data=urllib.parse.urlencode({"data": q}).encode(), headers={"User-Agent": "next-bench/1.0"})
            return json.load(urllib.request.urlopen(r, timeout=180))
        except Exception as e:
            if not wait: raise
            print("  retry:", e); time.sleep(wait)

def build(name, label, lat, lon):
    kx, ky = 111320 * math.cos(math.radians(lat)), 110574
    xy = lambda p: ((p["lon"] - lon) * kx, (p["lat"] - lat) * ky)
    box = lambda m: f"{lat - m / ky:.6f},{lon - m / kx:.6f},{lat + m / ky:.6f},{lon + m / kx:.6f}"
    big, small = box(HALF + EDGE), box(HALF)
    saved = f"data/raw/{name}.json"
    data = json.load(open(saved)) if os.path.exists(saved) else overpass(f"""[out:json][timeout:170];(way[highway]({big});node[amenity=bench]({big});way[amenity=bench]({big});
      nwr[amenity=pharmacy]({big});nwr[shop~"^(supermarket|convenience|greengrocer|bakery)$"]({big});node[highway=bus_stop]({big});node[railway=tram_stop]({big});
      nwr[railway=subway_entrance]({big});way[building]({small}););out geom tags;""")
    os.makedirs("data/raw", exist_ok=True); json.dump(data, open(saved, "w"))
    pts, index, adj, streets = [], {}, defaultdict(dict), []
    def node(p):
        k = (round(p[0], 1), round(p[1], 1))
        if k not in index: index[k] = len(pts); pts.append(k)
        return index[k]
    segments, seats, places, homes = [], [], [], []
    way_tags = {}
    for e in data["elements"]:
        t = e.get("tags", {})
        if "highway" in t and e["type"] == "way":
            if t["highway"] in NOT_WALKED or t.get("foot") in ("no", "private") or t.get("access") in ("private", "no") and t.get("foot") not in ("yes", "designated") or t.get("area") == "yes": continue
            g = [xy(p) for p in e["geometry"]]
            kind = way_kind(t)
            way_tags[e["id"]] = {key:t[key] for key in SITE_TAGS if key in t}
            segments += [(a, b, t.get("name", ""), kind, e["id"], t["highway"] in MAIN_ROADS) for a, b in zip(g, g[1:]) if a != b]
            continue
        c = xy(e) if "lat" in e else xy({"lat": (e["bounds"]["minlat"] + e["bounds"]["maxlat"]) / 2, "lon": (e["bounds"]["minlon"] + e["bounds"]["maxlon"]) / 2})
        if t.get("amenity") == "bench" or t.get("bench") == "yes": seats.append(c)
        kind = "pharmacy" if t.get("amenity") == "pharmacy" else "food" if "shop" in t else "stop" if t.get("highway") == "bus_stop" or t.get("railway") in ("tram_stop", "subway_entrance") else None
        if kind: places.append((kind, c, t.get("name", "")))
        elif "building" in t and t["building"] not in NOT_HOMES and not any(k in t for k in ("amenity", "shop", "office", "tourism", "leisure", "historic")):
            g = [xy(p) for p in e.get("geometry", [])]
            area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(g, g[1:]))) / 2
            if area >= 40 and max(abs(c[0]), abs(c[1])) <= HALF: homes.append(c)
    # snap every point of interest to the nearest place on a street
    cell, near = 50, defaultdict(set)
    for i, (a, b, *_) in enumerate(segments):
        for gx in range(int(min(a[0], b[0]) // cell), int(max(a[0], b[0]) // cell) + 1):
            for gy in range(int(min(a[1], b[1]) // cell), int(max(a[1], b[1]) // cell) + 1): near[gx, gy].add(i)
    cuts = defaultdict(set)
    def snap(p, limit):
        best = (limit, None, None); gx, gy = int(p[0] // cell), int(p[1] // cell)
        for i in {i for dx in (-1, 0, 1) for dy in (-1, 0, 1) for i in near[gx + dx, gy + dy]}:
            (ax, ay), (bx, by) = segments[i][:2]; dx, dy = bx - ax, by - ay
            u = max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy))); d = math.hypot(p[0] - ax - u * dx, p[1] - ay - u * dy)
            if d < best[0]: best = (d, i, u)
        if best[1] is None: return None
        cuts[best[1]].add(best[2]); return best[1], best[2]
    at = lambda s: node((segments[s[0]][0][0] + s[1] * (segments[s[0]][1][0] - segments[s[0]][0][0]), segments[s[0]][0][1] + s[1] * (segments[s[0]][1][1] - segments[s[0]][0][1])))
    S = [snap(p, 30) for p in seats]; P = [(k, snap(p, 60), n) for k, p, n in places]; H = [(snap(p, 60), p) for p in homes]
    names, kinds, roads = {}, defaultdict(set), defaultdict(set)
    ways, on_main = defaultdict(set), set()
    for i, (a, b, street, kind, way, main_road) in enumerate(segments):
        length = math.hypot(b[0] - a[0], b[1] - a[1]); marks = {0.0, 1.0} | cuts[i]; n = max(1, math.ceil(length / STEP)); marks |= {j / n for j in range(n + 1)}
        ids = [at((i, u)) for u in sorted(marks)]
        for u, v in zip(ids, ids[1:]):
            if u != v: d = math.hypot(pts[u][0] - pts[v][0], pts[u][1] - pts[v][1]); adj[u][v] = adj[v][u] = max(.1, d)
            if kind == "road" and u != v: roads[u].add(v); roads[v].add(u)
        for u in ids:
            kinds[u].add(kind); ways[u].add(way)
            if main_road: on_main.add(u)
            if street: names.setdefault(u, street)
    # side steps between lines that run close together, unless a main road is in the way
    near_nodes, main_segments = defaultdict(list), [s for s in segments if s[5]]
    for u in ways: near_nodes[int(pts[u][0] // SIDESTEP), int(pts[u][1] // SIDESTEP)].append(u)
    main_grid = defaultdict(set)
    for i, (a, b, *_) in enumerate(main_segments):
        for gx in range(int(min(a[0], b[0]) // cell), int(max(a[0], b[0]) // cell) + 1):
            for gy in range(int(min(a[1], b[1]) // cell), int(max(a[1], b[1]) // cell) + 1): main_grid[gx, gy].add(i)
    side = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    def blocked(p, q):
        for i in {i for z in (p, q) for i in main_grid[int(z[0] // cell), int(z[1] // cell)]}:
            a, b = main_segments[i][:2]
            if side(p, q, a) * side(p, q, b) <= 0 and side(a, b, p) * side(a, b, q) <= 0: return True
        return False
    steps, links = 0, set()
    for u in list(ways):
        if u in on_main or "bad" in kinds[u]: continue
        best, (gx, gy) = {}, (int(pts[u][0] // SIDESTEP), int(pts[u][1] // SIDESTEP))
        for v in (v for dx in (-1, 0, 1) for dy in (-1, 0, 1) for v in near_nodes[gx + dx, gy + dy]):
            if v == u or v in on_main or "bad" in kinds[v] or ways[u] & ways[v] or v in adj[u]: continue
            d = math.dist(pts[u], pts[v])
            for way in ways[v]:
                if d <= SIDESTEP and d < best.get(way, (99,))[0]: best[way] = (d, v)
        for d, v in best.values():
            if v not in adj[u] and not blocked(pts[u], pts[v]): adj[u][v] = adj[v][u] = max(.1, d); links |= {(u, v), (v, u)}; steps += 1
    S = [at(s) for s in S if s]; P = [(k, at(s), n) for k, s, n in P if s]; H = [(at(s), p) for s, p in H if s]
    # keep the main connected network
    left, main = set(adj), set()
    while left:
        stack = [left.pop()]; group = set(stack)
        while stack:
            for v in adj[stack.pop()]:
                if v not in group: group.add(v); left.discard(v); stack.append(v)
        if len(group) > len(main): main = group
    # a footpath beside a street often has no name of its own: use the nearest named street within 40 m
    grid = defaultdict(list)
    for u in names: grid[int(pts[u][0] // 40), int(pts[u][1] // 40)].append(u)
    for u in main - set(names):
        gx, gy = int(pts[u][0] // 40), int(pts[u][1] // 40)
        d, v = min(((math.dist(pts[u], pts[v]), v) for dx in (-1, 0, 1) for dy in (-1, 0, 1) for v in grid[gx + dx, gy + dy]), default=(99, None))
        if d <= 40: roads["name", u] = v
    names.update({u: names[roads["name", u]] for u in main if ("name", u) in roads})
    # For new imports only propose pedestrian points. A footway does not
    # override a crossing, road, bridge, steps or tunnel at the same node.
    banned = {u for u in main if kinds[u] != {"foot"}}
    order = {u: i for i, u in enumerate(sorted(main))}; words = sorted({names.get(u, "") for u in main}); w = {s: i for i, s in enumerate(words)}
    out = {"name": label, "lat": lat, "lon": lon, "half": HALF, "source": "OpenStreetMap contributors, ODbL 1.0", "date": data["osm3s"]["timestamp_osm_base"][:10],
           "xy": [round(c * 10) for u in order for c in pts[u]], "street": [w[names.get(u, "")] for u in order], "streets": words,
           "edges": [n for u in order for v, d in adj[u].items() if u < v and (u, v) not in links for n in (order[u], order[v], round(d * 10))],
           "links": [n for u in order for v, d in adj[u].items() if u < v and (u, v) in links for n in (order[u], order[v], round(d * 10))],
           "banned": sorted(order[u] for u in banned),
           "wayTags": way_tags,
           "siteWays": {order[u]: sorted(ways[u]) for u in order if u not in banned},
           "seats": sorted({order[u] for u in S if u in order}), "places": [[k, order[u], n] for k, u, n in P if u in order],
           "homes": [[order[u], round(p[0] * 10), round(p[1] * 10)] for u, p in H if u in order]}
    save(name, out)
    print(name, "nodes", len(order), "side steps", steps, "streets kept", f"{len(main) / len(adj):.0%}", "banned", len(banned), "unnamed", f"{sum(not names.get(u) for u in main) / len(main):.0%}", "seats", len(out["seats"]), "of", len(seats), "homes", len(out["homes"]), "of", len(homes), {k: sum(p[0] == k for p in out["places"]) for k in ("pharmacy", "food", "stop")})


def exclude_junctions(data):
    """Recheck archived networks without Overpass. Ignore inferred side steps."""
    points = list(zip(data["xy"][::2], data["xy"][1::2]))
    neighbours = defaultdict(set)
    edges = data["edges"]
    for i in range(0, len(edges), 3):
        u, v = edges[i:i+2]
        neighbours[u].add(v)
        neighbours[v].add(u)
    clearance = 50  # 5 metres in decimetres, including nearby pavement points
    grid = defaultdict(list)
    for u, (x, y) in enumerate(points):
        if len(neighbours[u]) >= 3:
            grid[x // clearance, y // clearance].append((x, y))
    banned = set(data["banned"])
    for u, (x, y) in enumerate(points):
        if any(math.dist((x, y), point) <= clearance
               for dx in (-1, 0, 1) for dy in (-1, 0, 1)
               for point in grid.get((x // clearance + dx, y // clearance + dy), ())):
            banned.add(u)
    data["banned"] = sorted(banned)

def save(name, data):
    exclude_junctions(data)
    with open(f"data/{name}.json", "w") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

if __name__ == "__main__":
    if sys.argv[1:] == ["--recheck"]:
        for name in AREAS:
            with open(f"data/{name}.json") as f:
                data = json.load(f)
            save(name, data)
            print(name, len(data["banned"]), "excluded")
    elif len(sys.argv) == 5:
        build(sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]))
    elif len(sys.argv) == 1:
        for name, a in AREAS.items():
            build(name, *a)
            time.sleep(3)
    else:
        sys.exit(__doc__)
