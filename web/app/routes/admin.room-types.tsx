import { Link } from "react-router";

import { adminButton } from "~/components/admin/button-class";
import { PageHeader } from "~/components/admin/fields";
import { withAdminApi } from "~/lib/admin-api.server";
import { listAdminRoomTypes } from "~/lib/api/admin/room-types";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.room-types";

export function meta() {
  return [
    { title: `客室タイプ | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const roomTypes = await withAdminApi(request, (api, token) =>
    listAdminRoomTypes(api, token),
  );
  return { roomTypes };
}

export default function AdminRoomTypes({ loaderData }: Route.ComponentProps) {
  const { roomTypes } = loaderData;

  return (
    <div className="space-y-6">
      <PageHeader title="客室タイプ">
        <Link to="/admin/room-types/new" className={adminButton.primary}>
          新規登録
        </Link>
      </PageHeader>

      {roomTypes.length === 0 ? (
        <p className="rounded border border-slate-200 bg-white p-6 text-sm text-slate-600">
          客室タイプがまだありません。「新規登録」から登録してください。
        </p>
      ) : (
        <div className="overflow-x-auto rounded border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  客室タイプ名
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  定員
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  広さ
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  ベッド
                </th>
                <th scope="col" className="px-4 py-2">
                  <span className="sr-only">操作</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {roomTypes.map((roomType) => (
                <tr key={roomType.id}>
                  <td className="px-4 py-3 font-medium">
                    <Link
                      to={`/admin/room-types/${roomType.id}`}
                      className="hover:underline"
                    >
                      {roomType.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                    {roomType.capacity_min}〜{roomType.capacity_max}名
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                    {roomType.size_sqm != null ? `${roomType.size_sqm}㎡` : "—"}
                  </td>
                  <td className="px-4 py-3">{roomType.bed_type ?? "—"}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <Link
                      to={`/admin/calendar?room_type_id=${roomType.id}`}
                      className="mr-4 text-slate-600 underline-offset-4 hover:underline"
                    >
                      在庫・料金
                    </Link>
                    <Link
                      to={`/admin/room-types/${roomType.id}`}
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
