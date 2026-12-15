export interface MapRegion {
  id: "PUNE" | "BLR";
  label: string;
  stateCode: string;
  bounds: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  center: { lat: number; lng: number };
  roads: { name: string; points: Array<[number, number]> }[];
  rivers: { name: string; points: Array<[number, number]> }[];
  lakes: { name: string; lat: number; lng: number; r: number }[];
  places: { name: string; lat: number; lng: number }[];
}

export const MAP_REGIONS: MapRegion[] = [
  {
    id: "PUNE",
    label: "Pune Metropolitan Region",
    stateCode: "MH",
    bounds: { minLat: 18.42, maxLat: 18.84, minLng: 73.45, maxLng: 74.1 },
    center: { lat: 18.5204, lng: 73.8567 },
    roads: [
      { name: "Mumbai–Pune Expressway", points: [[18.8, 73.45], [18.76, 73.55], [18.72, 73.66], [18.66, 73.75], [18.6, 73.79]] },
      { name: "Pune–Nashik Hwy", points: [[18.53, 73.86], [18.62, 73.85], [18.72, 73.87], [18.84, 73.88]] },
      { name: "Pune–Ahmednagar Rd", points: [[18.53, 73.87], [18.56, 73.93], [18.58, 73.99], [18.63, 74.1]] },
      { name: "Pune–Solapur Hwy", points: [[18.51, 73.87], [18.5, 73.95], [18.49, 74.02], [18.47, 74.1]] },
      { name: "Mumbai–Bengaluru Hwy", points: [[18.6, 73.79], [18.55, 73.8], [18.5, 73.82], [18.42, 73.85]] },
    ],
    rivers: [
      { name: "Mula–Mutha", points: [[18.6, 73.68], [18.57, 73.76], [18.54, 73.83], [18.53, 73.88], [18.54, 73.95], [18.52, 74.02], [18.5, 74.1]] },
      { name: "Indrayani", points: [[18.78, 73.5], [18.74, 73.62], [18.69, 73.75], [18.67, 73.88], [18.62, 74.0], [18.58, 74.1]] },
    ],
    lakes: [{ name: "Khadakwasla", lat: 18.44, lng: 73.77, r: 0.018 }],
    places: [
      { name: "Pune City", lat: 18.5204, lng: 73.8567 },
      { name: "Pimpri-Chinchwad", lat: 18.6298, lng: 73.7997 },
      { name: "Hinjewadi", lat: 18.5913, lng: 73.7389 },
      { name: "Wagholi", lat: 18.5793, lng: 73.9787 },
      { name: "Talegaon", lat: 18.7351, lng: 73.6755 },
      { name: "Kamshet", lat: 18.759, lng: 73.552 },
      { name: "Uruli Kanchan", lat: 18.485, lng: 74.14 },
    ],
  },
  {
    id: "BLR",
    label: "Bengaluru Metropolitan Region",
    stateCode: "KA",
    bounds: { minLat: 12.74, maxLat: 13.28, minLng: 77.4, maxLng: 77.92 },
    center: { lat: 12.9716, lng: 77.5946 },
    roads: [
      { name: "Bellary Rd (NH 44)", points: [[12.98, 77.59], [13.05, 77.59], [13.12, 77.61], [13.2, 77.66], [13.28, 77.7]] },
      { name: "Hosur Rd (NH 44)", points: [[12.95, 77.6], [12.9, 77.63], [12.85, 77.66], [12.8, 77.7], [12.74, 77.78]] },
      { name: "Old Madras Rd", points: [[12.98, 77.62], [13.0, 77.7], [13.03, 77.8], [13.06, 77.92]] },
      { name: "Mysuru Rd", points: [[12.95, 77.57], [12.92, 77.5], [12.87, 77.4]] },
      { name: "Tumakuru Rd", points: [[13.0, 77.56], [13.04, 77.5], [13.1, 77.4]] },
    ],
    rivers: [{ name: "Vrishabhavathi", points: [[13.0, 77.52], [12.94, 77.5], [12.88, 77.47], [12.8, 77.44]] }],
    lakes: [
      { name: "Bellandur", lat: 12.935, lng: 77.665, r: 0.012 },
      { name: "Varthur", lat: 12.946, lng: 77.733, r: 0.008 },
      { name: "Hebbal", lat: 13.046, lng: 77.594, r: 0.006 },
    ],
    places: [
      { name: "Bengaluru City", lat: 12.9716, lng: 77.5946 },
      { name: "Whitefield", lat: 12.9698, lng: 77.75 },
      { name: "Electronic City", lat: 12.8452, lng: 77.6602 },
      { name: "Yelahanka", lat: 13.1007, lng: 77.5963 },
      { name: "Devanahalli", lat: 13.2468, lng: 77.712 },
      { name: "Anekal", lat: 12.711, lng: 77.6955 },
    ],
  },
];
