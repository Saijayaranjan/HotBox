// The HotBox icon, for messages the app itself writes.
import appIconUrl from "../../../../assets/hotbox-apple-touch-180.png";

export function T3AppIcon(props: { readonly className?: string }) {
  return <img src={appIconUrl} alt="" className={props.className} />;
}
