/**
 * Push the parcel registry into Algolia and set filterable attributes.
 *   ALGOLIA_APP_ID=... ALGOLIA_ADMIN_KEY=... npm run search:index
 */
import { algoliasearch } from "algoliasearch";
import { LAND_RECORDS } from "../lib/data/land-records";
import { toSearchDoc } from "../lib/search/documents";

const appId = process.env.ALGOLIA_APP_ID;
const key = process.env.ALGOLIA_ADMIN_KEY;
const indexName = process.env.ALGOLIA_INDEX_PARCELS || "zc_parcels";

async function main() {
  if (!appId || !key) {
    console.error("Set ALGOLIA_APP_ID and ALGOLIA_ADMIN_KEY first.");
    process.exit(1);
  }
  const client = algoliasearch(appId, key);
  await client.setSettings({
    indexName,
    indexSettings: {
      searchableAttributes: ["ulpin", "surveyNo", "village", "taluka", "district"],
      attributesForFaceting: ["filterOnly(stateCode)", "searchable(district)", "landClass", "hasLitigation", "hasEncumbrance"],
      numericAttributesForFiltering: ["areaSqm", "circleRatePerSqm"],
    },
  });
  const objects = LAND_RECORDS.map(toSearchDoc);
  await client.saveObjects({ indexName, objects: objects as unknown as Record<string, unknown>[], waitForTasks: true });
  console.log(`Indexed ${objects.length} parcels into ${indexName}.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
