import { fixtureSource, fixtures } from "@/app/fixture-data";
import { DatabaseDataAdapter, loadDatabaseSnapshot } from "./adapters/database-data-adapter.server";
import { StaticDataAdapter } from "./adapters/static-data-adapter";
import { ProjectGmQueryService } from "./query-service";

export type ProjectGmDataAdapterName = "static" | "database";

export async function loadProjectGmQueries() {
  const adapterName = (process.env.PROJECT_GM_DATA_ADAPTER ?? "static") as ProjectGmDataAdapterName;
  if (adapterName === "static") return new ProjectGmQueryService(new StaticDataAdapter());
  if (adapterName !== "database") throw new Error(`Unsupported PROJECT_GM_DATA_ADAPTER: ${adapterName}`);

  const snapshot = await loadDatabaseSnapshot();
  return new ProjectGmQueryService(new DatabaseDataAdapter(snapshot, fixtures, fixtureSource));
}
