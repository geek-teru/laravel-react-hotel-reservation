import { Form, redirect, useNavigation } from "react-router";

import { adminButton } from "~/components/admin/button-class";
import { Notice, PageHeader } from "~/components/admin/fields";
import { PlanForm } from "~/components/admin/PlanForm";
import { parseId, withAdminApi } from "~/lib/admin-api.server";
import { planInputFromForm } from "~/lib/admin-forms";
import { firstErrors } from "~/lib/api/admin/errors";
import {
  deleteAdminPlan,
  getAdminPlan,
  saveAdminPlan,
} from "~/lib/api/admin/plans";
import { listAdminRoomTypes } from "~/lib/api/admin/room-types";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.plans.$id";

export function meta({ data }: Route.MetaArgs) {
  const name = data?.plan.name ?? "プラン";
  return [
    { title: `${name}の編集 | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const id = parseId(params.id);
  const { plan, roomTypes } = await withAdminApi(
    request,
    async (api, token) => {
      const [plan, roomTypes] = await Promise.all([
        getAdminPlan(api, token, id),
        listAdminRoomTypes(api, token),
      ]);
      return { plan, roomTypes };
    },
  );
  const saved = new URL(request.url).searchParams.get("saved") === "1";
  return { plan, roomTypes, saved };
}

export async function action({ request, params }: Route.ActionArgs) {
  const id = parseId(params.id);
  const form = await request.formData();

  if (form.get("intent") === "delete") {
    const result = await withAdminApi(request, (api, token) =>
      deleteAdminPlan(api, token, id),
    );
    if (!result.ok) return { deleteError: result.message };
    return redirect("/admin/plans");
  }

  const input = planInputFromForm(form);
  const result = await withAdminApi(request, (api, token) =>
    saveAdminPlan(api, token, input, id),
  );
  if (!result.ok) return { errors: firstErrors(result.errors), values: input };
  return redirect(`/admin/plans/${id}?saved=1`);
}

export default function AdminPlanEdit({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { plan, roomTypes, saved } = loaderData;
  const navigation = useNavigation();
  const deleting =
    navigation.state === "submitting" &&
    navigation.formData?.get("intent") === "delete";
  const errors =
    (actionData && "errors" in actionData ? actionData.errors : undefined) ??
    {};
  const values =
    actionData && "values" in actionData ? actionData.values : plan;

  return (
    <div className="space-y-6">
      <PageHeader title={`${plan.name}の編集`} />
      {saved && !actionData && <Notice tone="success">保存しました。</Notice>}
      {actionData && "deleteError" in actionData && (
        <Notice tone="error">{actionData.deleteError}</Notice>
      )}

      <PlanForm
        key={plan.updated_at ?? plan.id}
        values={values}
        roomTypes={roomTypes}
        errors={errors}
        submitLabel="保存する"
      />

      <section className="max-w-2xl border-t border-slate-200 pt-6">
        <h2 className="text-sm font-medium text-slate-700">削除</h2>
        <p className="mt-1 text-sm text-slate-600">
          料金も消えます。予約のあるプランは削除できません（非公開にしてください）。
        </p>
        <Form
          method="post"
          className="mt-3"
          onSubmit={(event) => {
            if (!confirm(`「${plan.name}」を削除します。よろしいですか？`)) {
              event.preventDefault();
            }
          }}
        >
          <input type="hidden" name="intent" value="delete" />
          <button
            type="submit"
            className={adminButton.danger}
            disabled={deleting}
          >
            {deleting ? "削除中…" : "このプランを削除"}
          </button>
        </Form>
      </section>
    </div>
  );
}
