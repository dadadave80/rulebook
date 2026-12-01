import { Suspense } from "react";
import { connection } from "next/server";
import { getFeed } from "../../lib/feed";
import { deployments } from "../../lib/deployments";
import Workspace from "../workspace";
import Loading from "./loading";
async function Overview() {
  await connection();
  const [feed, options] = await Promise.all([getFeed(), deployments()]);
  return <Workspace feed={feed} deployments={options} />;
}
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Overview />
    </Suspense>
  );
}
