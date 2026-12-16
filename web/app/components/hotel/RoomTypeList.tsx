import { Card } from "~/components/ui/Card";
import type { RoomType } from "~/lib/api/hotels";
import { roomSpec } from "~/lib/hotel-detail";

export function RoomTypeList({ roomTypes }: { roomTypes: RoomType[] }) {
  if (roomTypes.length === 0) {
    return <p className="text-sm text-muted">客室の情報はまだありません。</p>;
  }

  return (
    <ul className="grid gap-6 sm:grid-cols-2">
      {roomTypes.map((room) => (
        <li key={room.id}>
          <Card className="h-full">
            {room.image_url ? (
              <img
                src={room.image_url}
                alt={`${room.name}の写真`}
                loading="lazy"
                className="aspect-[3/2] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[3/2] items-center justify-center bg-ink-100 text-sm text-muted">
                画像なし
              </div>
            )}
            <div className="p-5">
              <h3 className="text-lg tracking-wider text-ink-900">
                {room.name}
              </h3>
              <p className="mt-1 text-xs tracking-wider text-gold-700">
                {roomSpec(room)}
              </p>
              {room.description && (
                <p className="mt-3 text-sm leading-relaxed text-body">
                  {room.description}
                </p>
              )}
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
