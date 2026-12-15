import type { LandRecord } from "@/lib/types/domain";
import { LAND_RECORDS } from "@/lib/data/land-records";

/** The shape we index in Algolia: only public, non-personal parcel fields (no owner names). */
export interface ParcelSearchDoc {
  objectID: string;
  ulpin: string;
  stateCode: string;
  district: string;
  taluka: string;
  village: string;
  surveyNo: string;
  landClass: string;
  areaSqm: number;
  circleRatePerSqm: number;
  hasLitigation: boolean;
  hasEncumbrance: boolean;
  _geoloc: { lat: number; lng: number };
}

export function toSearchDoc(r: LandRecord): ParcelSearchDoc {
  return {
    objectID: r.id,
    ulpin: r.ulpin,
    stateCode: r.stateCode,
    district: r.district,
    taluka: r.taluka,
    village: r.village,
    surveyNo: r.hissa ? `${r.surveyNo}/${r.hissa}` : r.surveyNo,
    landClass: r.landClass,
    areaSqm: r.areaSqm,
    circleRatePerSqm: r.circleRatePerSqm,
    hasLitigation: r.litigation.length > 0,
    hasEncumbrance: r.encumbrances.length > 0,
    _geoloc: r.coords,
  };
}

export interface SearchFilters {
  stateCode?: string;
  district?: string;
  landClass?: string;
  minAreaSqm?: number;
  maxAreaSqm?: number;
  excludeLitigation?: boolean;
}

/** In-process search over the sample registry; used when Algolia keys are not set. */
export function localSearch(query: string, f: SearchFilters = {}, limit = 20): ParcelSearchDoc[] {
  const q = query.trim().toLowerCase();
  return LAND_RECORDS.map(toSearchDoc)
    .filter((d) => {
      if (f.stateCode && d.stateCode !== f.stateCode) return false;
      if (f.district && d.district.toLowerCase() !== f.district.toLowerCase()) return false;
      if (f.landClass && d.landClass !== f.landClass) return false;
      if (f.minAreaSqm != null && d.areaSqm < f.minAreaSqm) return false;
      if (f.maxAreaSqm != null && d.areaSqm > f.maxAreaSqm) return false;
      if (f.excludeLitigation && d.hasLitigation) return false;
      if (!q) return true;
      return [d.ulpin, d.district, d.taluka, d.village, d.surveyNo].some((v) => v.toLowerCase().includes(q));
    })
    .slice(0, limit);
}

/** Same filters as an Algolia `filters` string. Set these as filterable attributes on the index. */
export function algoliaFilters(f: SearchFilters): string {
  const parts: string[] = [];
  const quote = (s: string) => `"${s.replace(/"/g, "")}"`;
  if (f.stateCode) parts.push(`stateCode:${quote(f.stateCode)}`);
  if (f.district) parts.push(`district:${quote(f.district)}`);
  if (f.landClass) parts.push(`landClass:${quote(f.landClass)}`);
  if (f.minAreaSqm != null) parts.push(`areaSqm >= ${Number(f.minAreaSqm)}`);
  if (f.maxAreaSqm != null) parts.push(`areaSqm <= ${Number(f.maxAreaSqm)}`);
  if (f.excludeLitigation) parts.push("hasLitigation:false");
  return parts.join(" AND ");
}
