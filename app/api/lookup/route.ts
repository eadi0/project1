import { z } from "zod";
import { errorResponse, json } from "@/lib/api/http";
import { buildLookupResponse } from "@/lib/api/lookup-response";
import { findByHierarchy, findByUlpin, findNearest, geographyTree, getRecordById, mapParcels } from "@/lib/data/land-records";
import { getRulePack } from "@/lib/rule-packs/registry";
import { isValidUlpin } from "@/lib/units";

const HierarchyQuery = z.object({
  state: z.string().length(2),
  district: z.string().min(1).max(80),
  taluka: z.string().min(1).max(80),
  village: z.string().min(1).max(80),
  survey: z.string().min(1).max(30),
});

const PinQuery = z.object({
  lat: z.coerce.number().min(6).max(37),
  lng: z.coerce.number().min(68).max(98),
});

/**
 * GET /api/lookup
 *   ?id=<recordId>
 *   ?mode=hierarchy&state=MH&district=Pune&taluka=Haveli&village=Wagholi&survey=1123/2
 *   ?mode=ulpin&ulpin=MH25PN0WGH1123
 *   ?mode=pin&lat=18.57&lng=73.97
 *   ?mode=geography&state=MH     (cascading dropdown tree)
 *   ?mode=parcels                (map markers)
 */
export async function GET(req: Request) {
  try {
    const sp = new URL(req.url).searchParams;
    const mode = sp.get("mode");
    const id = sp.get("id");

    if (id) {
      const record = getRecordById(id);
      return record ? json(buildLookupResponse(record, "id")) : json({ error: "Record not found" }, 404);
    }

    switch (mode) {
      case "geography": {
        const state = (sp.get("state") ?? "").toUpperCase();
        if (!getRulePack(state)) return json({ error: "State not supported yet" }, 404);
        return json({ state, districts: geographyTree(state) });
      }
      case "parcels":
        return json({ parcels: mapParcels() });
      case "ulpin": {
        const ulpin = sp.get("ulpin") ?? "";
        if (!isValidUlpin(ulpin)) return json({ error: "ULPIN must be 14 letters/digits (e.g. MH25PN0WGH1123)" }, 400);
        const record = findByUlpin(ulpin);
        return record ? json(buildLookupResponse(record, "ulpin")) : json({ error: "No parcel found for this ULPIN" }, 404);
      }
      case "hierarchy": {
        const q = HierarchyQuery.parse(Object.fromEntries(sp));
        const record = findByHierarchy({ stateCode: q.state, district: q.district, taluka: q.taluka, village: q.village, surveyNo: q.survey });
        return record ? json(buildLookupResponse(record, "hierarchy")) : json({ error: "No Record of Rights found for this survey / Gat number" }, 404);
      }
      case "pin": {
        const q = PinQuery.parse(Object.fromEntries(sp));
        const hit = findNearest(q.lat, q.lng);
        return hit
          ? json(buildLookupResponse(hit.record, "pin", { distanceKm: Number(hit.distanceKm.toFixed(2)) }))
          : json({ error: "No mapped parcel within 4 km of this pin. Try closer to a highlighted parcel." }, 404);
      }
      default:
        return json({ error: "Specify ?id or ?mode=hierarchy|ulpin|pin|geography|parcels" }, 400);
    }
  } catch (err) {
    return errorResponse(err);
  }
}
