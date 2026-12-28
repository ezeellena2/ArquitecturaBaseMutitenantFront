/// El historial se puede abrir por enlace aunque el identificador del trabajo contenga puntos.
import { useSearchParams } from "react-router";
import { JobHistory } from "../components/JobHistory";
import { JobsOverview } from "../components/JobsOverview";
import { Schedules } from "../components/Schedules";

export function JobsPage() {
  const [params] = useSearchParams();
  const id = params.get("trabajo");
  if (id) return <JobHistory key={id} id={id} />;
  return <JobsOverview view="schedules">
    {({ jobs, scope, refreshing, refresh }) => <Schedules data={jobs} scope={scope} refreshing={refreshing} refresh={refresh} />}
  </JobsOverview>;
}
