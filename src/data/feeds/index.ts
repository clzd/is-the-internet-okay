import type { FeedFormat } from "../services";
import type { Parser } from "./common";
import { parseAws } from "./aws";
import { parseGoogle } from "./google";
import { parseRss } from "./rss";
import { parseSlack } from "./slack";
import { parseStatuspage } from "./statuspage";

export const PARSERS: Record<FeedFormat, Parser> = {
  statuspage: parseStatuspage,
  google: parseGoogle,
  rss: parseRss,
  aws: parseAws,
  slack: parseSlack,
};
