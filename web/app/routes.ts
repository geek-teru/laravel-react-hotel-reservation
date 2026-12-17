import {
  type RouteConfig,
  index,
  layout,
  route,
} from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("search", "routes/search.tsx"),
  route("hotels/:hotelId", "routes/hotels.$hotelId.tsx"),
  route("signup", "routes/signup.tsx"),
  route("login", "routes/login.tsx"),
  route("logout", "routes/logout.tsx"),
  route("reservations/new", "routes/reservations.new.tsx"),
  route(
    "reservations/:code/complete",
    "routes/reservations.$code.complete.tsx",
  ),
  route("mypage", "routes/mypage.tsx", [
    index("routes/mypage._index.tsx"),
    route("reservations", "routes/mypage.reservations.tsx"),
    route("reservations/:code", "routes/mypage.reservations.$code.tsx"),
  ]),
  // 宿のスタッフ向けの管理画面。ログイン・ログアウトはスタッフ限定のレイアウトの外に置く。
  // スタッフの画面は /admin/〜 に置く（/admin ちょうどはダッシュボードへのリダイレクトだけ）
  route("admin", "routes/admin.index-redirect.tsx"),
  route("admin/login", "routes/admin.login.tsx"),
  route("admin/logout", "routes/admin.logout.tsx"),
  layout("routes/admin.tsx", [
    route("admin/dashboard", "routes/admin.dashboard.tsx"),
    route("admin/room-types", "routes/admin.room-types.tsx"),
    route("admin/room-types/new", "routes/admin.room-types.new.tsx"),
    route("admin/room-types/:id", "routes/admin.room-types.$id.tsx"),
    route("admin/plans", "routes/admin.plans.tsx"),
    route("admin/plans/new", "routes/admin.plans.new.tsx"),
    route("admin/plans/:id", "routes/admin.plans.$id.tsx"),
    route("admin/calendar", "routes/admin.calendar.tsx"),
    route("admin/reservations", "routes/admin.reservations.tsx"),
    route("admin/reservations/:code", "routes/admin.reservations.$code.tsx"),
  ]),
] satisfies RouteConfig;
