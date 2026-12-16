import { useId } from "react";

// Representative cities, in longitude and latitude. The artwork uses the same
// projection as the pins so each route stays anchored as the SVG scales.
const cities: Record<string, [number, number]> = {
  Bangladesh: [90.4, 23.8],
  Ghana: [-0.2, 5.6],
  India: [77.2, 28.6],
  Kenya: [36.8, -1.3],
  Pakistan: [73.1, 33.7],
  Philippines: [121, 14.6],
  "South Africa": [28, -26.2],
  Tanzania: [39.3, -6.8],
  Thailand: [100.5, 13.8],
  Uganda: [32.6, 0.3],
};

// Simplified coastlines drawn in degrees for a small, decorative map.
const land = [
  // Africa and Madagascar
  "M-17 15 -16 22 -12 26 -10 30 -6 36 1 36 10 37 11 34 16 31 21 33 25 31 32 31 35 24 39 17 43 12 51 12 49 6 42 -1 39 -8 40 -15 35 -20 35 -24 31 -29 26 -34 19 -35 16 -29 12 -19 13 -12 10 -5 9 4 6 4 4 6 -2 5 -8 4 -14 8Z",
  "M44 -16 49 -12 51 -16 47 -25 44 -25 43 -21Z",
  // Britain, Ireland and Iceland
  "M-6 58 -3 59 -1 57 -3 56 1 53 2 51 -5 50 -3 52 -5 53 -3 54Z",
  "M-10 52 -9 55 -6 55 -6 52Z M-24 66 -16 67 -13 65 -18 63 -23 64Z",
  // Continental Europe and Asia, with the Black and Caspian seas cut out
  `M-9 37 -10 43 -2 44 -1 47 -5 48 1 50 5 53 8 54 9 58 11 57 11 54
    17 54 21 56 24 59 30 60 22 60 21 63 25 66 22 66 17 62 19 59
    14 55 12 56 10 60 7 58 5 60 6 63 12 65 17 69 25 71 33 70 41 67
    38 66 33 66 37 64 43 67 49 68 58 69 63 68 68 72 72 73 73 68 77 72
    83 71 89 73 103 73 112 71 119 72 126 71 134 72 142 70 152 71
    161 69 171 70 173 65 164 63 162 59 156 51 155 55 158 61 151 59
    141 58 137 54 142 52 139 47 132 43 128 41 130 36 127 34 125 39
    121 40 119 38 122 37 120 34 122 30 119 25 114 22 109 21 106 21
    107 17 109 12 105 9 102 13 100 13 100 7 104 2 101 3 98 9 98 16
    95 16 91 22 87 21 82 16 80 10 77 8 74 15 72 21 69 22 66 25
    60 25 56 27 51 29 48 30 51 25 55 24 57 26 60 22 57 18 51 15
    44 12 40 19 34 28 33 31 36 36 29 36 26 39 24 40 23 37 20 40
    14 45 16 42 18 40 16 38 14 41 11 43 8 44 5 43 1 41 -1 37Z
    M28 42 29 46 34 45 37 46 42 42 37 41Z
    M48 47 51 47 54 42 53 37 49 37 50 41 47 44Z`,
  // Sri Lanka, East Asian islands and the Malay Archipelago
  "M80 10 82 7 81 5 79 6Z M121 26 122 25 121 22 119 23Z",
  "M141 45 145 44 144 42 140 41Z M141 41 142 38 139 35 133 33 130 31 129 34 136 36 140 39Z",
  "M120 19 123 18 122 14 125 12 121 12Z M124 11 127 8 125 5 122 7Z M120 12 117 7 116 8Z",
  "M95 6 100 5 106 -6 103 -5 98 1Z M105 -6 114 -8 112 -9 106 -8Z",
  "M109 2 114 4 117 7 119 5 117 1 116 -4 111 -3Z M120 1 125 2 122 -1 123 -5 119 -5Z",
  "M131 0 136 -2 141 -2 148 -6 151 -10 146 -10 142 -7 138 -8 137 -4 132 -3Z",
].join(" ");

function project([lon, lat]: [number, number]) {
  return { x: 42 + lon * 1.6, y: 99 - lat * 1.34 };
}

const london = project([-0.13, 51.51]);

export default function RouteMap({ destination }: { destination: string }) {
  const id = useId();
  const city = cities[destination];
  const end = city && project(city);
  const arc =
    end &&
    (city[0] < 45
      ? [london.x - (end.y - london.y) * 0.6, (london.y + end.y) / 2]
      : [(london.x + end.x) / 2, -(end.x - london.x) * 0.15]);

  return (
    <svg className="route-map" aria-hidden="true" viewBox="0 0 320 148" fill="none">
      <defs>
        <pattern id={id + "dots"} width="3.6" height="3.6" patternUnits="userSpaceOnUse">
          <circle cx="1.8" cy="1.8" r="1.07" fill="#acbff1" />
        </pattern>
        <clipPath id={id + "coast"}>
          <path transform="translate(42 99) scale(1.6 -1.34)" d={land} clipRule="evenodd" />
        </clipPath>
        <g id={id + "pin"}>
          <circle r="8.5" fill="#2455d9" opacity=".14" />
          <circle r="4.3" fill="#2455d9" stroke="white" strokeWidth="1.6" />
        </g>
      </defs>
      <rect width="320" height="148" fill={`url(#${id}dots)`} clipPath={`url(#${id}coast)`} />
      {end && arc && (
        <path
          d={`M${london.x} ${london.y} Q${arc.join(" ")} ${end.x} ${end.y}`}
          stroke="#2455d9"
          strokeWidth="1.65"
        />
      )}
      <use href={`#${id}pin`} x={london.x} y={london.y} />
      {end && <use href={`#${id}pin`} x={end.x} y={end.y} />}
    </svg>
  );
}
