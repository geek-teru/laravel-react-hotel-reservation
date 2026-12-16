<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\InUseException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SaveRoomTypeRequest;
use App\Http\Resources\Admin\RoomTypeResource;
use App\Models\Reservation;
use App\Models\RoomType;
use App\Models\StaffUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * 宿の客室タイプの管理（/api/admin/room-types）。スタッフの宿のものだけを扱い、他の宿の行は 404。
 */
class RoomTypeController extends Controller
{
    /**
     * GET /api/admin/room-types。自分の宿の客室タイプを id 順で返す。
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        /** @var StaffUser $staff */
        $staff = $request->user();

        return RoomTypeResource::collection(
            RoomType::query()->where('hotel_id', $staff->hotel_id)->orderBy('id')->get(),
        );
    }

    /**
     * POST /api/admin/room-types。
     */
    public function store(SaveRoomTypeRequest $request): JsonResponse
    {
        /** @var StaffUser $staff */
        $staff = $request->user();

        $roomType = RoomType::query()->create([
            ...$request->validated(),
            'hotel_id' => $staff->hotel_id,
        ]);

        return (new RoomTypeResource($roomType->refresh()))->response()->setStatusCode(201);
    }

    /**
     * GET /api/admin/room-types/{id}。
     */
    public function show(RoomType $roomType): RoomTypeResource
    {
        Gate::authorize('view', $roomType);

        return new RoomTypeResource($roomType);
    }

    /**
     * PUT|PATCH /api/admin/room-types/{id}。全項目を置き換える。
     */
    public function update(SaveRoomTypeRequest $request, RoomType $roomType): RoomTypeResource
    {
        Gate::authorize('update', $roomType);

        $roomType->update($request->validated());

        return new RoomTypeResource($roomType->refresh());
    }

    /**
     * DELETE /api/admin/room-types/{id}。予約（キャンセル済みを含む）のある客室タイプは 409。
     * 消すと紐づくプランとの関係・在庫・料金も消える。
     */
    public function destroy(RoomType $roomType): Response
    {
        Gate::authorize('delete', $roomType);

        if (Reservation::query()->where('room_type_id', $roomType->id)->exists()) {
            throw new InUseException('予約のある客室タイプは削除できません。プランから外すか、プランを非公開にしてください。');
        }

        $roomType->delete();

        return response()->noContent();
    }
}
