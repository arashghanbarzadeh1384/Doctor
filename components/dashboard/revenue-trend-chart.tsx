import { formatJalaliDate, formatNumber } from "@/lib/format";

export type RevenuePoint = { date: string; value: number };

export function RevenueTrendChart({
  points,
  compact = false,
}: {
  points: RevenuePoint[];
  compact?: boolean;
}) {
  const width = 720;
  const height = compact ? 190 : 230;
  const values =
    points.length > 1
      ? points
      : [
          { date: "", value: 0 },
          { date: "", value: 0 },
        ];
  const max = Math.max(1, ...values.map((point) => point.value));
  const coords = values.map((point, index) => ({
    x: 14 + (index * (width - 28)) / (values.length - 1),
    y: height - 18 - (point.value / max) * (height - 44),
  }));
  const line = coords.map((point) => `${point.x},${point.y}`).join(" ");
  const area = `14,${height - 18} ${line} ${width - 14},${height - 18}`;
  const labelIndexes = Array.from(
    new Set([
      0,
      Math.floor((values.length - 1) / 4),
      Math.floor((values.length - 1) / 2),
      Math.floor(((values.length - 1) * 3) / 4),
      values.length - 1,
    ]),
  );

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
        <span>دریافت تأییدشده</span>
        <span>
          بیشترین روز:{" "}
          {formatNumber(Math.max(0, ...points.map((point) => point.value)))}
        </span>
      </div>
      <svg
        className={compact ? "h-40 w-full" : "h-52 w-full"}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="نمودار دریافت روزانهٔ تأییدشده"
      >
        <defs>
          <linearGradient
            id="revenue-area-gradient"
            x1="0"
            x2="0"
            y1="0"
            y2="1"
          >
            <stop offset="0%" stopColor="#27a69a" stopOpacity=".23" />
            <stop offset="100%" stopColor="#27a69a" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((row) => (
          <line
            key={row}
            x1="14"
            x2={width - 14}
            y1={20 + row * ((height - 38) / 3)}
            y2={20 + row * ((height - 38) / 3)}
            stroke="#edf0f5"
            strokeWidth="1"
          />
        ))}
        <polygon points={area} fill="url(#revenue-area-gradient)" />
        <polyline
          points={line}
          fill="none"
          stroke="#1b978d"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {coords.map((point, index) =>
          labelIndexes.includes(index) && points[index] ? (
            <circle
              key={index}
              cx={point.x}
              cy={point.y}
              r="4"
              fill="#fff"
              stroke="#1b978d"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            >
              <title>
                {formatJalaliDate(points[index].date)}:{" "}
                {formatNumber(points[index].value)}
              </title>
            </circle>
          ) : null,
        )}
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
        {labelIndexes.map((index) =>
          points[index] ? (
            <span key={points[index].date}>
              {formatJalaliDate(points[index].date, {
                day: "numeric",
                month: "short",
              })}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}
