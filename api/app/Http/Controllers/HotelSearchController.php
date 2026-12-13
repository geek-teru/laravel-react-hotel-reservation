<?php

namespace App\Http\Controllers;

use App\Http\Requests\SearchHotelsRequest;
use App\Http\Resources\HotelSummaryResource;
use App\Services\HotelSearchService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * 宿検索（GET /api/hotels）。
 */
class HotelSearchController extends Controller
{
    public function __invoke(SearchHotelsRequest $request, HotelSearchService $service): AnonymousResourceCollection
    {
        return HotelSummaryResource::collection($service->search($request));
    }
}
