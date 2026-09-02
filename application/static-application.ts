import { StaticDataAdapter } from "./adapters/static-data-adapter";
import { ProjectGmQueryService } from "./query-service";

export const projectGmQueries = new ProjectGmQueryService(new StaticDataAdapter());
