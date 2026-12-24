/**
 * The ten Lucide icons the header's account menu and the chat button use, copied as they are from
 * react-icons/lu (same drawing, same size, same `app-icon` class).
 *
 * Why a copy: every `react-icons/lu` import in the whole project lands in one script file, so a public
 * page that needed six icons also downloaded the 180 the admin panel uses (80 KB to read, 11 KB to
 * download). These pages now take their icons from here and never load that file.
 * To add one: copy its line from node_modules/react-icons/lu/index.mjs.
 */
import { GenIcon } from "react-icons/lib";
import type { IconBaseProps } from "react-icons";

export function LuArrowUp(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"path","attr":{"d":"m5 12 7-7 7 7"},"child":[]},{"tag":"path","attr":{"d":"M12 19V5"},"child":[]}]})(props);
}

export function LuChevronDown(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"path","attr":{"d":"m6 9 6 6 6-6"},"child":[]}]})(props);
}

export function LuLayoutDashboard(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"rect","attr":{"width":"7","height":"9","x":"3","y":"3","rx":"1"},"child":[]},{"tag":"rect","attr":{"width":"7","height":"5","x":"14","y":"3","rx":"1"},"child":[]},{"tag":"rect","attr":{"width":"7","height":"9","x":"14","y":"12","rx":"1"},"child":[]},{"tag":"rect","attr":{"width":"7","height":"5","x":"3","y":"16","rx":"1"},"child":[]}]})(props);
}

export function LuLogIn(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"path","attr":{"d":"M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"},"child":[]},{"tag":"polyline","attr":{"points":"10 17 15 12 10 7"},"child":[]},{"tag":"line","attr":{"x1":"15","x2":"3","y1":"12","y2":"12"},"child":[]}]})(props);
}

export function LuLogOut(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"path","attr":{"d":"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"},"child":[]},{"tag":"polyline","attr":{"points":"16 17 21 12 16 7"},"child":[]},{"tag":"line","attr":{"x1":"21","x2":"9","y1":"12","y2":"12"},"child":[]}]})(props);
}

export function LuMessageCircle(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"path","attr":{"d":"M7.9 20A9 9 0 1 0 4 16.1L2 22Z"},"child":[]}]})(props);
}

export function LuSend(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"path","attr":{"d":"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"},"child":[]},{"tag":"path","attr":{"d":"m21.854 2.147-10.94 10.939"},"child":[]}]})(props);
}

export function LuShoppingBag(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"path","attr":{"d":"M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"},"child":[]},{"tag":"path","attr":{"d":"M3 6h18"},"child":[]},{"tag":"path","attr":{"d":"M16 10a4 4 0 0 1-8 0"},"child":[]}]})(props);
}

export function LuUserRound(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"circle","attr":{"cx":"12","cy":"8","r":"5"},"child":[]},{"tag":"path","attr":{"d":"M20 21a8 8 0 0 0-16 0"},"child":[]}]})(props);
}

export function LuX(props: IconBaseProps) {
  return GenIcon({"tag":"svg","attr":{"viewBox":"0 0 24 24","fill":"none","stroke":"currentColor","strokeWidth":"2","strokeLinecap":"round","strokeLinejoin":"round"},"child":[{"tag":"path","attr":{"d":"M18 6 6 18"},"child":[]},{"tag":"path","attr":{"d":"m6 6 12 12"},"child":[]}]})(props);
}
