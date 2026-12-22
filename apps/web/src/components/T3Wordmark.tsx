import type { SVGProps } from "react";

/** A small flame for places where the app itself is speaking. */
export function T3Wordmark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      viewBox="0 0 9 10"
      shapeRendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fill="currentColor"
        d="M5 0h1v2h1v1h1v2h1v3H8v1H7v1H2V9H1V8H0V5h1V4h1v1h1V3h1V1h1zM4 6v1H3v2h3V7H5V6z"
      />
    </svg>
  );
}
