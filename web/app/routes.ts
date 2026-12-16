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
] satisfies RouteConfig;
