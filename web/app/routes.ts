import { type RouteConfig, index, route } from "@react-router/dev/routes";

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
  // 宿のスタッフ向けの管理画面。ログイン・ログアウトはスタッフ限定のレイアウトの外に置く
  route("admin/login", "routes/admin.login.tsx"),
  route("admin/logout", "routes/admin.logout.tsx"),
  route("admin", "routes/admin.tsx", [index("routes/admin._index.tsx")]),
] satisfies RouteConfig;
