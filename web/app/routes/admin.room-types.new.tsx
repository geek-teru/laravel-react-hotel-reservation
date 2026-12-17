import { redirect } from "react-router";

import { PageHeader } from "~/components/admin/fields";
import { RoomTypeForm } from "~/components/admin/RoomTypeForm";
import { withAdminApi } from "~/lib/admin-api.server";
import { roomTypeInputFromForm } from "~/lib/admin-forms";
import { firstErrors } from "~/lib/api/admin/errors";
import { saveAdminRoomType } from "~/lib/api/admin/room-types";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.room-types.new";

export function meta() {
  return [
    { title: `客室タイプの登録 | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  // ログインの確認だけ（未ログインならログインへ）
  await withAdminApi(request, async () => null);
  return null;
}

export async function action({ request }: Route.ActionArgs) {
  const input = roomTypeInputFromForm(await request.formData());
  const result = await withAdminApi(request, (api, token) =>
    saveAdminRoomType(api, token, input),
  );
  if (!result.ok) return { errors: firstErrors(result.errors), values: input };
  return redirect(`/admin/room-types/${result.data.id}?saved=1`);
}

export default function AdminRoomTypeNew({ actionData }: Route.ComponentProps) {
  return (
    <div className="space-y-6">
      <PageHeader title="客室タイプの登録" />
      <RoomTypeForm
        values={actionData?.values}
        errors={actionData?.errors ?? {}}
        submitLabel="登録する"
      />
    </div>
  );
}
