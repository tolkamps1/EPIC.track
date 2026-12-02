import { DISPLAY_DATE_FORMAT } from "../../../constants/application-constant";
import { dateUtils } from "../../../utils";

/** A work's main item, as the 30-60-90 API sends it. */
export interface ReportItem {
  [field: string]: any;
}

export interface ReportGroup {
  group: string | number;
  items: ReportItem[];
}

// The API's EventTypeEnum.REFERRAL
const REFERRAL_EVENT_TYPE_ID = 5;
const DATE_SOURCES: Record<string, string> = {
  decision_referral: "Decision",
  work_issue: "Issue",
  pcp: "Comment Period",
  other: "Milestone",
};

/** The main item's date label: the PDF's wording, saying whether the date is actual or anticipated. */
export const dateLabel = (item: ReportItem) => {
  // An issue's date is its latest approved update
  if (item.event_type === "work_issue") return "Issue Update Date";
  const source =
    item.event_type_id === REFERRAL_EVENT_TYPE_ID
      ? "Referral"
      : (DATE_SOURCES[item.event_type] ?? "Milestone");
  return `${item.actual_date ? "Actual" : "Anticipated"} ${source} Date`;
};

/** The date of an issue's latest approved update; an issue with none has no posted_date. */
export const approvedUpdateDate = (issue: any): string | undefined =>
  issue.latest_update?.posted_date;

/** A milestone not yet done whose date is before the report date. Issue dates are update dates, never overdue. */
export const isOverdue = (item: ReportItem, reportDate?: string) =>
  Boolean(reportDate) &&
  item.event_type !== "work_issue" &&
  !item.actual_date &&
  dateUtils.isAfterDay(reportDate as string, item.event_date);

/** How long since the oldest of the work's status and high-priority issue updates. */
export const freshnessLabel = (item: ReportItem, reportDate?: string) => {
  if (!item.oldest_update || !reportDate) return "Needs status";
  const days = dateUtils.diff(reportDate, item.oldest_update, "days");
  if (days < 0) return "Updated after report date";
  if (days === 0) return "Updated today";
  return `Updated ${days} day${days === 1 ? "" : "s"} ago`;
};

/** The main item's details, labelled as the PDF labels them. */
export const itemNote = (
  item: ReportItem,
): { label: string; text: string } | undefined => {
  if (item.event_type === "decision_referral" && item.decision_information) {
    return { label: "Decision Information", text: item.decision_information };
  }
  if (item.event_type === "pcp" && item.pecp_explanation) {
    return { label: "PCP Explanation", text: item.pecp_explanation };
  }
  // An issue's text is its update, already listed under Issues
  if (item.event_type !== "work_issue" && item.event_description) {
    return { label: "Event Description", text: item.event_description };
  }
  return undefined;
};

/** The calendar days each section covers, counted from the report date. */
export const sectionRange = (section: string, reportDate?: string) => {
  if (!reportDate) return "";
  const day = (offset: number) =>
    dateUtils.add(reportDate, offset, "days").format(DISPLAY_DATE_FORMAT);
  switch (section) {
    case "30":
      return `Overdue and up to ${day(30)}`;
    case "60":
      return `${day(31)} – ${day(60)}`;
    case "90":
      return `${day(61)} – ${day(93)}`;
    default:
      return "";
  }
};
