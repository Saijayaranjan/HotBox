import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";
import { withUniwind } from "uniwind";

const ThemedPath = withUniwind(Path);

export function T3Wordmark(props: {
  readonly height: number;
  readonly color?: ColorValue;
  readonly colorClassName?: string;
}) {
  const aspectRatio = 9 / 10;
  return (
    <Svg
      accessibilityLabel="HotBox"
      height={props.height}
      width={props.height * aspectRatio}
      viewBox="0 0 9 10"
    >
      <ThemedPath
        d="M5 0h1v2h1v1h1v2h1v3H8v1H7v1H2V9H1V8H0V5h1V4h1v1h1V3h1V1h1zM4 6v1H3v2h3V7H5V6z"
        fillRule="evenodd"
        color={props.color}
        colorClassName={props.colorClassName}
        fill="currentColor"
      />
    </Svg>
  );
}
