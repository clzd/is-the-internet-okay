import type { PageCopy } from "@/content/copy";
import type { Verdict } from "./verdict";

const list = (names: string[]) =>
  names.length <= 1
    ? names.join("")
    : `${names.slice(0, -1).join(", ")}${names.length > 2 ? "," : ""} and ${names[names.length - 1]}`;

const fill = (template: string, names: string[], count?: number) =>
  template.replace("{names}", list(names)).replace("{count}", String(count ?? names.length));

/** Turns the verdict facts into plain sentences, using wording from the copy file. */
export function verdictLines(v: Verdict, copy: PageCopy["verdict"]): string[] {
  const pick = (names: string[], one: string, many: string) => fill(names.length === 1 ? one : many, names);
  const lines: string[] = [];
  const noServices = v.serviceCount > 0 && v.servicesUnreadable.length === v.serviceCount;
  if (noServices && !v.outageSourcesRead.length) return [copy.nothingRead];

  if (v.placesDown.length) lines.push(pick(v.placesDown, copy.placeDownOne, copy.placeDownMany));
  if (v.placesDisrupted.length) lines.push(pick(v.placesDisrupted, copy.placeDisruptedOne, copy.placeDisruptedMany));
  if (!v.outageSourcesRead.length) lines.push(copy.placesUnchecked);
  else {
    if (!v.placesDown.length && !v.placesDisrupted.length) lines.push(pick(v.outageSourcesRead, copy.noPlacesOne, copy.noPlacesMany));
    if (v.outageSourcesUnreadable.length) lines.push(fill(copy.outagesPartial, v.outageSourcesUnreadable));
  }

  if (v.servicesDown.length) lines.push(pick(v.servicesDown, copy.serviceDownOne, copy.serviceDownMany));
  if (v.servicesDegraded.length) lines.push(pick(v.servicesDegraded, copy.serviceDegradedOne, copy.serviceDegradedMany));
  if (noServices) lines.push(fill(copy.allServicesUnreadable, [], v.serviceCount));
  else if (!v.servicesDown.length && !v.servicesDegraded.length) lines.push(fill(copy.noServices, [], v.serviceCount));

  if (v.servicesMinor.length) lines.push(pick(v.servicesMinor, copy.minorOne, copy.minorMany));
  if (v.servicesUnreadable.length && !noServices) lines.push(fill(copy.unreadable, v.servicesUnreadable));
  return lines;
}
