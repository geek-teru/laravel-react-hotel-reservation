import { Link } from "react-router";

import { adminButton } from "~/components/admin/button-class";
import { PageHeader } from "~/components/admin/fields";
import { cn } from "~/components/ui/cn";
import { withAdminApi } from "~/lib/admin-api.server";
import { listAdminPlans } from "~/lib/api/admin/plans";
import { listAdminRoomTypes } from "~/lib/api/admin/room-types";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.plans";

export function meta() {
  return [
    { title: `プラン | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  return withAdminApi(request, async (api, token) => {
    const [plans, roomTypes] = await Promise.all([
      listAdminPlans(api, token),
      listAdminRoomTypes(api, token),
    ]);
    return { plans, roomTypes };
  });
}

export default function AdminPlans({ loaderData }: Route.ComponentProps) {
  const { plans, roomTypes } = loaderData;
  const roomTypeNames = new Map(roomTypes.map((r) => [r.id, r.name]));

  return (
    <div className="space-y-6">
      <PageHeader title="プラン">
        <Link to="/admin/plans/new" className={adminButton.primary}>
          新規登録
        </Link>
      </PageHeader>

      {plans.length === 0 ? (
        <p className="rounded border border-slate-200 bg-white p-6 text-sm text-slate-600">
          プランがまだありません。「新規登録」から登録してください。
        </p>
      ) : (
        <div className="overflow-x-auto rounded border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  プラン名
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  食事
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  販売する客室タイプ
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  状態
                </th>
                <th scope="col" className="px-4 py-2">
                  <span className="sr-only">操作</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {plans.map((plan) => (
                <tr key={plan.id}>
                  <td className="px-4 py-3 font-medium">
                    <Link
                      to={`/admin/plans/${plan.id}`}
                      className="hover:underline"
                    >
                      {plan.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {plan.meal_type_label}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {plan.room_type_ids
                      .map((id) => roomTypeNames.get(id) ?? `#${id}`)
                      .join("、")}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={cn(
                        "inline-block rounded px-2 py-0.5 text-xs",
                        plan.is_published
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700",
                      )}
                    >
                      {plan.is_published ? "公開" : "非公開"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {plan.room_type_ids[0] !== undefined && (
                      <Link
                        to={`/admin/calendar?room_type_id=${plan.room_type_ids[0]}&plan_id=${plan.id}`}
                        className="mr-4 text-slate-600 underline-offset-4 hover:underline"
                      >
                        在庫・料金
                      </Link>
                    )}
                    <Link
                      to={`/admin/plans/${plan.id}`}
                      className="text-slate-600 underline-offset-4 hover:underline"
                    >
                      編集
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
