<?php

namespace App\Http\Controllers\Admin;

use App\Exceptions\InUseException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SavePlanRequest;
use App\Http\Resources\Admin\PlanResource;
use App\Models\Plan;
use App\Models\Reservation;
use App\Models\StaffUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * 宿のプランの管理（/api/admin/plans）。スタッフの宿のものだけを扱い、他の宿の行は 404。
 * 非公開（is_published: false）のプランも返す。
 */
class PlanController extends Controller
{
    /**
     * GET /api/admin/plans。自分の宿のプランを id 順で返す。
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        /** @var StaffUser $staff */
        $staff = $request->user();

        return PlanResource::collection(
            Plan::query()->where('hotel_id', $staff->hotel_id)->with('roomTypes:id')->orderBy('id')->get(),
        );
    }

    /**
     * POST /api/admin/plans。room_type_ids で売る客室タイプを決める。
     */
    public function store(SavePlanRequest $request): JsonResponse
    {
        /** @var StaffUser $staff */
        $staff = $request->user();

        $plan = DB::transaction(function () use ($request, $staff) {
            $plan = Plan::query()->create([
                ...$request->safe()->except('room_type_ids'),
                'hotel_id' => $staff->hotel_id,
            ]);
            $plan->roomTypes()->sync($request->roomTypeIds());

            return $plan;
        });

        return (new PlanResource($plan->refresh()->load('roomTypes:id')))->response()->setStatusCode(201);
    }

    /**
     * GET /api/admin/plans/{id}。
     */
    public function show(Plan $plan): PlanResource
    {
        Gate::authorize('view', $plan);

        return new PlanResource($plan->load('roomTypes:id'));
    }

    /**
     * PUT|PATCH /api/admin/plans/{id}。全項目を置き換え、room_type_ids で客室タイプを sync する。
     * 外した客室タイプの料金は残る（検索・予約は plan_room_type で絞るので売られない）。
     */
    public function update(SavePlanRequest $request, Plan $plan): PlanResource
    {
        Gate::authorize('update', $plan);

        DB::transaction(function () use ($request, $plan) {
            $plan->update($request->safe()->except('room_type_ids'));
            $plan->roomTypes()->sync($request->roomTypeIds());
        });

        return new PlanResource($plan->refresh()->load('roomTypes:id'));
    }

    /**
     * DELETE /api/admin/plans/{id}。予約（キャンセル済みを含む）のあるプランは 409。消すと料金も消える。
     */
    public function destroy(Plan $plan): Response
    {
        Gate::authorize('delete', $plan);

        if (Reservation::query()->where('plan_id', $plan->id)->exists()) {
            throw new InUseException('予約のあるプランは削除できません。非公開にしてください。');
        }

        $plan->delete();

        return response()->noContent();
    }
}
