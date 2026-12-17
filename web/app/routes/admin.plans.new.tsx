import { redirect } from "react-router";

import { PageHeader } from "~/components/admin/fields";
import { PlanForm } from "~/components/admin/PlanForm";
import { withAdminApi } from "~/lib/admin-api.server";
import { planInputFromForm } from "~/lib/admin-forms";
import { firstErrors } from "~/lib/api/admin/errors";
import { saveAdminPlan } from "~/lib/api/admin/plans";
import { listAdminRoomTypes } from "~/lib/api/admin/room-types";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.plans.new";

export function meta() {
  return [
    { title: `プランの登録 | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const roomTypes = await withAdminApi(request, (api, token) =>
    listAdminRoomTypes(api, token),
  );
  return { roomTypes };
}

export async function action({ request }: Route.ActionArgs) {
  const input = planInputFromForm(await request.formData());
  const result = await withAdminApi(request, (api, token) =>
    saveAdminPlan(api, token, input),
  );
  if (!result.ok) return { errors: firstErrors(result.errors), values: input };
  return redirect(`/admin/plans/${result.data.id}?saved=1`);
}

export default function AdminPlanNew({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  return (
    <div className="space-y-6">
      <PageHeader title="プランの登録" />
      <PlanForm
        values={actionData?.values}
        roomTypes={loaderData.roomTypes}
        errors={actionData?.errors ?? {}}
        submitLabel="登録する"
      />
    </div>
  );
}
