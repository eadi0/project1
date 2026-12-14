/** Empanelled partners (fictitious, for the demo workbench). */
export const ADVOCATES = [
  { id: "adv-mh-01", name: "Adv. Meera S. Kulkarni", enrolmentNo: "MAH/2143/2009", barCouncil: "Bar Council of Maharashtra & Goa", stateCode: "MH", city: "Pune" },
  { id: "adv-ka-01", name: "Adv. Prakash N. Hegde", enrolmentNo: "KAR/1187/2011", barCouncil: "Karnataka State Bar Council", stateCode: "KA", city: "Bengaluru" },
] as const;

export const SURVEYORS = [
  { id: "srv-mh-01", name: "Rahul D. Jagtap", licenceNo: "LS/PUNE/0457", stateCode: "MH" },
  { id: "srv-ka-01", name: "Shivakumar B. R.", licenceNo: "LS/BLR/1129", stateCode: "KA" },
] as const;

export function advocateFor(stateCode: string) {
  return ADVOCATES.find((a) => a.stateCode === stateCode) ?? ADVOCATES[0];
}
export function surveyorFor(stateCode: string) {
  return SURVEYORS.find((s) => s.stateCode === stateCode) ?? SURVEYORS[0];
}
