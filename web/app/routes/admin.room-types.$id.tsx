import { Form, redirect, useNavigation } from "react-router";

import { adminButton } from "~/components/admin/button-class";
import { Notice, PageHeader } from "~/components/admin/fields";
import { RoomTypeForm } from "~/components/admin/RoomTypeForm";
import { parseId, withAdminApi } from "~/lib/admin-api.server";
import { roomTypeInputFromForm } from "~/lib/admin-forms";
import { firstErrors } from "~/lib/api/admin/errors";
import {
  deleteAdminRoomType,
  getAdminRoomType,
  saveAdminRoomType,
} from "~/lib/api/admin/room-types";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.room-types.$id";

export function meta({ data }: Route.MetaArgs) {
  const name = data?.roomType.name ?? "客室タイプ";
  return [
    { title: `${name}の編集 | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const id = parseId(params.id);
  const roomType = await withAdminApi(request, (api, token) =>
    getAdminRoomType(api, token, id),
  );
  const saved = new URL(request.url).searchParams.get("saved") === "1";
  return { roomType, saved };
}

export async function action({ request, params }: Route.ActionArgs) {
  const id = parseId(params.id);
  const form = await request.formData();

  if (form.get("intent") === "delete") {
    const result = await withAdminApi(request, (api, token) =>
      deleteAdminRoomType(api, token, id),
    );
    if (!result.ok) return { deleteError: result.message };
    return redirect("/admin/room-types");
  }

  const input = roomTypeInputFromForm(form);
  const result = await withAdminApi(request, (api, token) =>
    saveAdminRoomType(api, token, input, id),
  );
  if (!result.ok) return { errors: firstErrors(result.errors), values: input };
  return redirect(`/admin/room-types/${id}?saved=1`);
}

export default function AdminRoomTypeEdit({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { roomType, saved } = loaderData;
  const navigation = useNavigation();
  const deleting =
    navigation.state === "submitting" &&
    navigation.formData?.get("intent") === "delete";
  const errors =
    (actionData && "errors" in actionData ? actionData.errors : undefined) ??
    {};
  const values =
    actionData && "values" in actionData ? actionData.values : roomType;

  return (
    <div className="space-y-6">
      <PageHeader title={`${roomType.name}の編集`} />
      {saved && !actionData && <Notice tone="success">保存しました。</Notice>}
      {actionData && "deleteError" in actionData && (
        <Notice tone="error">{actionData.deleteError}</Notice>
      )}

      <RoomTypeForm
        key={roomType.updated_at ?? roomType.id}
        values={values}
        errors={errors}
        submitLabel="保存する"
      />

      <section className="max-w-2xl border-t border-slate-200 pt-6">
        <h2 className="text-sm font-medium text-slate-700">削除</h2>
        <p className="mt-1 text-sm text-slate-600">
          紐づくプランとの関係・在庫・料金も消えます。予約のある客室タイプは削除できません。
        </p>
        <Form
          method="post"
          className="mt-3"
          onSubmit={(event) => {
            if (
              !confirm(`「${roomType.name}」を削除します。よろしいですか？`)
            ) {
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
            {deleting ? "削除中…" : "この客室タイプを削除"}
          </button>
        </Form>
      </section>
    </div>
  );
}
