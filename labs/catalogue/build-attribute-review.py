"""Generate a review-only crosswalk from pinned APA and ABAAE sources."""
import argparse
import csv
import hashlib
import json
import math
import re
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

from bs4 import BeautifulSoup


ROOT = Path(__file__).resolve().parents[2]
INVENTORY = ROOT / "docs" / "inventory"
APA_PROFILE = "https://infoagua.apambiente.pt/pt/praias/praia-detalhe/"
ABA = "https://bandeiraazul.abaae.pt/galardoados/galardoados-2026/"
UNKNOWN = "Unknown"
APA_FACILITY_FIELDS = {"parking": "estacionamento", "toilets": "sanitarios", "showers": "duche"}
ADDITIONAL_APA_FIELDS = {
    "firstAid": "posto_socorros", "bathingSupport": "apoio_balnear", "beachSupport": "apoio_praia",
    "beachAccessibility": "acessivel", "amphibiousChair": "cadeira_anfibia"
}
WATER_QUALITY_CODES = {1: "excellent", 2: "good", 3: "sufficient", 4: "poor"}
# Checked against the visible InfoÁgua profiles. Apply only to an unambiguous linked site.
APA_WATER_TYPES = {"1": "coastal", "3": "transitional"}
APA_BEACH_LAYER = "https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0"
# These two awards match the official bathing-water code despite the municipality naming mismatch.
REVIEWED_AWARD_LINKS = {
    "PTCL7Q": "https://bandeiraazul.abaae.pt/local-galardoado/caneiros/",
    "PTCJ8F": "https://bandeiraazul.abaae.pt/local-galardoado/vale-do-olival/",
}
REVIEWED_AWARD_MUNICIPALITIES = {"Cascais", "Oeiras"}
CASC = "https://ambiente.cascais.pt/pt/"
PARKING_REVIEW = {
    "1258e47a-f334-4599-970e-a13a88a6e5a3": ("Yes", "Yes", CASC + "page/praia-carcavelos-acessibilidade",
        "Municipal 2026 declaration records three reserved spaces in the bathing zone and more in surrounding lots."),
    "099ecf76-7147-48b1-8ca9-117975cf279c": (UNKNOWN, "Yes", CASC + "page/praia-do-tamariz-acessibilidade",
        "Four reserved spaces on Rua Olivença. The municipal overview lists no dedicated general parking and describes limited roadside parking: "
        + CASC + "espacos/praias/praia-do-tamariz"),
    "676a5735-95c8-450c-91db-ba2da9a37bb3": ("Yes", "Yes", CASC + "page/praia-da-conceicao-acessibilidade",
        "One reserved space near the ramp in the 2026 declaration. General parking is listed at "
        + CASC + "espacos/praias/praia-da-conceicao"),
    "761f90d3-dc26-4263-9137-9b8160994c08": ("Yes", UNKNOWN, CASC + "espacos/praias/praia-da-poca",
        "Municipality identifies parking and the pedestrian approach from Vale de Santa Rita."),
    "3bc9c76b-5bb7-45d6-bc4b-9827527da3b1": ("Yes", UNKNOWN, CASC + "espacos/praias/praia-da-ribeira-cascais",
        "Municipality reports limited paid parking and identifies the site as unclassified for bathing use."),
    "6c3a3e1c-f5f9-4474-a661-c6c56deeed1f": ("Yes", UNKNOWN,
        "https://www.cm-mafra.pt/cmmafra/uploads/document/file/17600/ata_n_o_4_2024___16_fevereiro.pdf#page=171",
        "2024 municipal dossier records an organised car park south of the beach. Confirm current access before routing.")
}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def read_page(path):
    return BeautifulSoup(path.read_text(encoding="utf-8"), "html.parser")


def name_key(name):
    plain = unicodedata.normalize("NFKD", name.lower())
    words = re.sub(r"[^a-z0-9 ]", " ", "".join(c for c in plain if not unicodedata.combining(c))).split()
    if words and words[0] == "praia":
        words.pop(0)
    return " ".join("sao" if word == "s" else word for word in words
                    if word not in {"da", "das", "de", "do", "dos", "d"})


def read_awards(path):
    by_municipality = defaultdict(list)
    for marker in read_page(path).select('[data-markerfor="map-awarded"][data-markertitle]'):
        header = marker.select_one(".a35-toolset-map-tooltip .header")
        if header.select_one(".type").get_text(" ", strip=True) != "praia costeira":
            continue
        county = next(div.get_text(" ", strip=True).partition(":")[2].strip()
                      for div in header.find_all("div", recursive=False)
                      if div.get_text(" ", strip=True).startswith("Concelho:"))
        name = marker["data-markertitle"]
        flag = header.select_one(".type i[title]")
        by_municipality[name_key(county)].append({
            "name": name, "key": name_key(name), "url": header.select_one("h6 a")["href"],
            "latitude": float(marker["data-markerlat"]), "longitude": float(marker["data-markerlon"]),
            "flag_status": flag["title"] if flag else ""
        })
    if sum(map(len, by_municipality.values())) < 200:
        raise ValueError("Incomplete award snapshot or changed page structure.")
    return by_municipality


def distance_metres(first, second):
    lat1, lat2 = (math.radians(p["latitude"]) for p in (first, second))
    dlon = math.radians(second["longitude"] - first["longitude"])
    h = math.sin((lat2 - lat1) / 2)**2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2)**2
    return 12742017.6 * math.asin(math.sqrt(min(1, h)))


def match_award(beach, link, awards, award_codes):
    names = [beach["preferredName"], *beach.get("aliases", [])]
    if link and link["scope"] in {"named-beach", "named-section"}:
        names.extend(link["observation"][field] for field in ("named_bathing_beach", "bathing_water_name"))
    keys = {name_key(part) for name in names for part in re.split(r"\s+ou\s+", name) if part}
    ranked = sorted(((distance_metres(beach["representativePoint"], award), award)
                     for award in awards), key=lambda item: item[0])
    exact = [(distance, award) for distance, award in ranked if award["key"] in keys]
    candidates = [(distance, award) for distance, award in ranked if distance <= 300 or (
        distance <= 1500 and any(award["key"].startswith(key + " ") or key.startswith(award["key"] + " ")
                                 for key in keys))]
    if link and link["scope"] != "shared-bathing-water":
        confirmed = [(distance, award) for distance, award in ranked
                     if award_codes.get(award["url"].rstrip("/").rsplit("/", 1)[-1]) == link["code"]]
        if confirmed:
            return "Matched by code", confirmed
    if len(exact) == 1 and exact[0][0] <= 500:
        detail_code = award_codes.get(exact[0][1]["url"].rstrip("/").rsplit("/", 1)[-1])
        if not (detail_code and link and detail_code != link["code"]):
            return "Matched", exact
    return ("Review", exact or candidates[:4]) if exact or candidates else ("No matched listing", [])


def read_award_codes(directory):
    codes = {}
    if directory:
        for path in directory.glob("*.html"):
            page = read_page(path).get_text(" ", strip=True)
            code = re.search(r"Código da praia\s+(PT[A-Z0-9]{3,8})\b", page)
            if code:
                codes[path.stem] = code[1]
    return codes


def read_profiles(directory):
    profiles = {}
    for path in directory.glob("*.html"):
        page = read_page(path)
        parking = page.select_one(".item.estacionamento")
        water = page.select_one('img[alt="Praia costeira"], img[alt="Praia de transição"]')
        if parking and water:
            profiles[path.stem] = {
                "parking": "active" in parking.get("class", []),
                "water": "Coastal" if water["alt"] == "Praia costeira" else "Transitional"
            }
    return profiles


def build_rows(catalogue, result, reconciliation, raw_sites, awards, profiles, award_codes):
    areas = {row["areaId"]: row for row in catalogue["areas"]}
    links = {item["beachId"]: item for item in result["waterLinks"] if item["status"] == "matched"}
    for beach in catalogue["identities"]:
        ident = beach["beachId"]
        link = links.get(ident)
        water = reconciliation.get(link["code"], {}) if link else {}
        obs = link["observation"] if link else {}
        sites = water["apa_beach_site_ids"].split("|") if water.get("apa_beach_site_ids") else []
        scope = link["scope"] if link else ""
        notes = []
        if not link:
            notes.append("Beach has no reviewed APA bathing-water link.")
        if scope in {"whole-beach", "named-section", "shared-bathing-water"} or len(sites) > 1:
            notes.append("Review the scope of named or shared sites before promoting beach-wide facts.")

        direct = [site for site in sites if site in profiles] if scope != "shared-bathing-water" else []
        complete = bool(sites) and len(direct) == len(sites)
        water_types = {profiles[site]["water"] for site in direct}
        water_type = next(iter(water_types)) if complete and len(water_types) == 1 else (
            "Coastal or transitional" if link else UNKNOWN
        )
        supervision = UNKNOWN
        if obs.get("named_bathing_beach") and scope != "shared-bathing-water":
            supervision = "Seasonal (published designation)"
            if scope == "whole-beach" and name_key(beach["preferredName"]) != name_key(obs["named_bathing_beach"]):
                supervision = "Seasonal (named part of beach)"
        elif link and not obs.get("named_bathing_beach"):
            notes.append("Annex did not list a supervised beach on this row. Later arrangements may exist.")

        parking, accessible, parking_source, parking_note = PARKING_REVIEW.get(ident, (UNKNOWN, UNKNOWN, "", ""))
        if parking_note:
            notes.append(parking_note)
        elif complete and any(profiles[site]["parking"] for site in direct):
            parking = "Yes"
            parking_source = " | ".join(APA_PROFILE + site for site in direct if profiles[site]["parking"])
        elif complete:
            parking_source = " | ".join(APA_PROFILE + site for site in direct)
            notes.append("The sampled profile has an inactive parking indicator. Parking beyond that profile's scope remains unknown.")

        # A partial or shared site match cannot establish a beach-wide facility.
        apa_facilities = {}
        if sites and scope != "shared-bathing-water":
            apa_facilities = {
                name: all(raw_sites.get(site, {}).get(field) == 1 for site in sites)
                for name, field in APA_FACILITY_FIELDS.items()
            }
        if parking_note and parking == UNKNOWN:
            apa_facilities.pop("parking", None)

        award_status, candidates = match_award(beach, link, awards[name_key(beach["municipality"])], award_codes)
        award_matched = award_status.startswith("Matched")
        if award_status == "Matched by code":
            notes.append("ABAAE award detail confirms the reviewed APA bathing-water code.")
        yield {
            "beach": beach["preferredName"], "region": areas[beach["areaId"]]["region"],
            "area": areas[beach["areaId"]]["name"], "municipality": beach["municipality"], "beach_id": ident,
            "water_type": water_type, "season_start_2026": obs.get("season_start", ""),
            "season_end_2026": obs.get("season_end", ""), "supervision": supervision,
            "blue_flag_2026": "Yes" if award_matched else UNKNOWN,
            "parking": parking, "accessible_parking": accessible,
            **{f"apa_listed_{name}": "Yes" if apa_facilities.get(name) else UNKNOWN
               for name in APA_FACILITY_FIELDS},
            "apa_water_code": link["code"] if link else "", "apa_link_scope": scope,
            "annex_named_beach": obs.get("named_bathing_beach", ""), "annex_source": link["source"] if link else "",
            "apa_site_profiles": " | ".join(APA_PROFILE + site for site in sites),
            "water_profile_evidence": " | ".join(APA_PROFILE + site for site in direct) if complete else "",
            "apa_raw_water_category": water.get("raw_category_values", ""),
            "apa_raw_parking_by_site": " | ".join(f"{site}={raw_sites[site].get('estacionamento')}" for site in sites if site in raw_sites),
            "apa_raw_supervision_by_site": " | ".join(f"{site}={raw_sites[site].get('vigilancia')}" for site in sites if site in raw_sites),
            "award_match": award_status,
            "award_names_and_offsets": " | ".join(f"{award['name']} ({distance:.0f} m)" for distance, award in candidates),
            "award_sources": " | ".join(award["url"] for _, award in candidates),
            "award_flag_status_reported": " | ".join(dict.fromkeys(award["flag_status"] for _, award in candidates)) if award_matched else "",
            "parking_evidence": parking_source, "review_notes": " ".join(notes)
        }


def publish_attributes(rows, additional_sites):
    records = {}
    water_values = {"Coastal": "coastal", "Transitional": "transitional",
                    "Coastal or transitional": "coastal-or-transitional"}
    for row in rows:
        record = {}
        sources = {}
        if row["water_type"] in water_values:
            record["waterType"] = water_values[row["water_type"]]
            if row["water_profile_evidence"]:
                sources["water"] = row["water_profile_evidence"].split(" | ")
            raw_type = APA_WATER_TYPES.get(row["apa_raw_water_category"])
            if record["waterType"] == "coastal-or-transitional" and raw_type and row["apa_link_scope"] != "shared-bathing-water":
                record["waterType"] = raw_type
                sources["water"] = row["apa_site_profiles"].split(" | ") + [APA_BEACH_LAYER]
        if row["season_start_2026"] and row["season_end_2026"]:
            record["season"] = [row["season_start_2026"], row["season_end_2026"]]
            if row["apa_link_scope"] == "shared-bathing-water":
                record["sharedSeason"] = True
            sources["season"] = [row["annex_source"]]
        if row["supervision"].startswith("Seasonal"):
            record["seasonalSupervision"] = True
            if row["supervision"].endswith("(named part of beach)"):
                record["supervisionArea"] = row["annex_named_beach"]
        if row["blue_flag_2026"] == "Yes":
            record["blueFlag"] = True
            sources["award"] = row["award_sources"].split(" | ")
            names = [name.rsplit(" (", 1)[0] for name in row["award_names_and_offsets"].split(" | ")]
            if len(names) > 1 or names[0] == "Cabedelo Sul":
                record["awardAreas"] = names
        elif row["apa_water_code"] in REVIEWED_AWARD_LINKS:
            record["blueFlag"] = True
            sources["award"] = [REVIEWED_AWARD_LINKS[row["apa_water_code"]]]
        elif row["municipality"] in REVIEWED_AWARD_MUNICIPALITIES and row["award_match"] == "No matched listing":
            record["blueFlag"] = False
            sources["award"] = [ABA]
        if row["parking"] == "Yes":
            record["parking"] = True
            if row["beach_id"] == "6c3a3e1c-f5f9-4474-a661-c6c56deeed1f":
                record["parkingYear"] = 2024
        if row["accessible_parking"] == "Yes":
            record["accessibleParking"] = True
        if record.get("parking") or record.get("accessibleParking"):
            sources["parking"] = row["parking_evidence"].split(" | ")
        facilities = {name: True for name in APA_FACILITY_FIELDS if row[f"apa_listed_{name}"] == "Yes"}
        site_urls = row["apa_site_profiles"].split(" | ") if row["apa_site_profiles"] else []
        if site_urls and row["apa_link_scope"] != "shared-bathing-water":
            additional = [additional_sites.get(url.rsplit("/", 1)[-1], {}) for url in site_urls]
            facilities.update({name: True for name, field in ADDITIONAL_APA_FIELDS.items()
                               if all(site.get(field) == 1 for site in additional)})
            quality_codes = {site.get("classificacao_agua_balnear") for site in additional}
            if len(quality_codes) == 1:
                quality = WATER_QUALITY_CODES.get(next(iter(quality_codes)))
                if quality:
                    record["annualWaterQuality"] = quality
                    sources["quality"] = site_urls
        if facilities:
            record["apaFacilities"] = facilities
            sources["facilities"] = site_urls
        if sources:
            record["sources"] = sources
        if record:
            records[row["beach_id"]] = record

    output = {"schemaVersion": 1, "year": 2026, "byBeachId": records}
    (ROOT / "data/mainland-beach-attributes.json").write_text(
        json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def read_additional_sites(path):
    snapshot = read_json(path)
    if snapshot.get("error") or snapshot.get("exceededTransferLimit") or not snapshot.get("features"):
        raise ValueError("Invalid or incomplete additional APA snapshot.")
    sites = {}
    for feature in snapshot["features"]:
        site = feature["attributes"]
        season = site.get("data_inicio_epoca_balnear")
        if season is not None and datetime.fromtimestamp(season / 1000, timezone.utc).year == 2026:
            sites[str(site["codigo_praia"])] = site
    return sites


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--awards", type=Path, required=True, help="Saved 2026 ABAAE awards HTML")
    parser.add_argument("--apa-attributes", type=Path, required=True, help="Pinned APA beach attributes JSON")
    parser.add_argument("--profiles", type=Path, required=True, help="Saved InfoÁgua HTML named by site ID")
    parser.add_argument("--award-details", type=Path, help="Saved ABAAE detail HTML named by page slug")
    parser.add_argument("--additional-apa-attributes", type=Path, help="Saved APA facility and annual classification JSON")
    parser.add_argument("--snapshot-date", required=True, help="Review snapshot date (YYYY-MM-DD)")
    parser.add_argument("--publish", action="store_true", help="Export supported facts for the app")
    args = parser.parse_args()
    if args.publish and not args.additional_apa_attributes:
        parser.error("--publish requires --additional-apa-attributes")
    additional_sites = read_additional_sites(args.additional_apa_attributes) if args.additional_apa_attributes else {}
    catalogue = read_json(ROOT / "data/mainland-catalogue.json")
    result = read_json(ROOT / "labs/catalogue/pilot-result.json")
    with (INVENTORY / "mainland-water-reconciliation.csv").open(encoding="utf-8-sig", newline="") as stream:
        reconciliation = {row["gis_code"]: row for row in csv.DictReader(stream)}
    raw_sites = {str(item["attributes"]["codigo_praia"]): item["attributes"]
                 for item in read_json(args.apa_attributes)["features"]}
    profiles = read_profiles(args.profiles)
    awards = read_awards(args.awards)
    award_codes = read_award_codes(args.award_details)
    rows = list(build_rows(catalogue, result, reconciliation, raw_sites, awards, profiles, award_codes))
    duplicates = Counter(url for row in rows if row["award_match"].startswith("Matched")
                         for url in row["award_sources"].split(" | "))
    for row in rows:
        if row["award_match"].startswith("Matched") and any(
                duplicates[url] > 1 for url in row["award_sources"].split(" | ")):
            row.update(blue_flag_2026=UNKNOWN, award_match="Review", award_flag_status_reported="")
            row["review_notes"] += " The same award matched more than one catalogue entry."
    if len(rows) != len({row["beach_id"] for row in rows}):
        raise ValueError("Beach IDs must be unique.")
    rows.sort(key=lambda row: (name_key(row["region"]), name_key(row["municipality"]), name_key(row["beach"])))
    with (INVENTORY / "mainland-beach-attributes-review-2026.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

    counts = {field: dict(Counter(row[field] for row in rows)) for field in
              ("water_type", "supervision", "blue_flag_2026", "award_match", "parking", "accessible_parking",
               *(f"apa_listed_{name}" for name in APA_FACILITY_FIELDS))}
    parking_candidates = sum(any(raw.endswith("=1") for raw in row["apa_raw_parking_by_site"].split(" | "))
                             for row in rows if row["parking"] == UNKNOWN)
    review_keys = ("beach_id", "beach", "municipality", "award_names_and_offsets", "award_sources")
    summary = {
        "status": "Review only", "snapshotDate": args.snapshot_date, "season": 2026, "beaches": len(rows),
        "coverage": {"apaLinkedBeaches": sum(bool(row["apa_water_code"]) for row in rows),
                     "completeSeasonDates": sum(bool(row["season_start_2026"] and row["season_end_2026"]) for row in rows),
                     "allThreeFacilitiesListed": sum(all(row[f"apa_listed_{name}"] == "Yes" for name in APA_FACILITY_FIELDS)
                                                     for row in rows),
                     "unconfirmedParkingWithPositiveRawIndicator": parking_candidates, **counts},
        "sources": {"awardList": ABA,
                    "apaBeachLayer": "https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0",
                    "profileSnapshots": {site: hashlib.sha256((args.profiles / (site + ".html")).read_bytes()).hexdigest()
                                         for site in sorted(profiles)},
                    "awardDetailCodes": award_codes,
                    "awardsSha256": hashlib.sha256(args.awards.read_bytes()).hexdigest(),
                    "apaAttributesSha256": hashlib.sha256(args.apa_attributes.read_bytes()).hexdigest()},
        "needsAwardReview": [{key: row[key] for key in review_keys} for row in rows if row["award_match"] == "Review"],
        "withoutReviewedApaLink": [{key: row[key] for key in review_keys[:3]} for row in rows if not row["apa_water_code"]],
        "interpretation": [
            "Coastal or transitional is the scope of the pinned mainland Annex. Exact types require matching public profiles.",
            "Annex supervision is a dated designation. It gives no daily staffing hours. Named-part and shared links have limited scope.",
            "Award matches use municipality, reviewed names and pin proximity. Award and flag-flying status are separate source facts.",
            "No matched listing stays Unknown. A nearby award may cover a different beach or section.",
            "The APA-listed columns use positive indicators across the linked sites. Shared links, inactive indicators and the parking conflict at Tamariz stay unknown.",
            "The independent parking review column uses positive public profile or municipal evidence.",
            "Accessible parking requires evidence of reserved spaces."
        ]
    }
    if args.additional_apa_attributes:
        summary["sources"]["additionalApaAttributesSha256"] = hashlib.sha256(
            args.additional_apa_attributes.read_bytes()).hexdigest()
    (INVENTORY / "mainland-beach-attributes-review-2026-summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    if args.publish:
        publish_attributes(rows, additional_sites)
    print(json.dumps(summary["coverage"], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
