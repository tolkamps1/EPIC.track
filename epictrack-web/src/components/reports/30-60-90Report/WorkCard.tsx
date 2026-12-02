import { ReactNode } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  DISPLAY_DATE_FORMAT,
  StalenessEnum,
} from "../../../constants/application-constant";
import { dateUtils } from "../../../utils";
import { staleLevel } from "utils/uiUtils";
import {
  ReportItem,
  approvedUpdateDate,
  dateLabel,
  freshnessLabel,
  isOverdue,
  itemNote,
} from "./reportItem";

const formatDate = (date: string) =>
  dateUtils.formatDate(date, DISPLAY_DATE_FORMAT);

const LABEL_WIDTH = 150;

interface DetailProps {
  label: string;
  children: ReactNode;
}

/** One labelled row of a work's details. */
const Detail = ({ label, children }: DetailProps) => (
  <>
    <Typography component="dt" fontWeight="bold">
      {label}
    </Typography>
    <Box component="dd" sx={{ m: 0 }}>
      {children}
    </Box>
  </>
);

const Muted = ({ children }: { children: ReactNode }) => (
  <Typography color="text.secondary">{children}</Typography>
);

/** A coloured dot for an update's staleness, named for screen readers. */
export const StalenessDot = ({ staleness }: { staleness: string }) => (
  <Box
    role="img"
    aria-label={`Staleness: ${staleness.toLowerCase()}`}
    sx={{
      width: 10,
      height: 10,
      borderRadius: "50%",
      flexShrink: 0,
      mt: "7px",
      ...staleLevel(staleness),
    }}
  />
);

interface WorkCardProps {
  workKey: string;
  item: ReportItem;
  reportDate?: string;
  expanded: boolean;
  onToggle: (workKey: string) => void;
  staleness: string;
  issueStaleness: (issue: any) => string;
}

/** One work on the 30-60-90: its main date, project and freshness, with its details below. */
export default function WorkCard({
  workKey,
  item,
  reportDate,
  expanded,
  onToggle,
  staleness,
  issueStaleness,
}: WorkCardProps) {
  const issues: any[] = item.work_issues ?? [];
  const note = itemNote(item);

  return (
    <Accordion
      expanded={expanded}
      onChange={() => onToggle(workKey)}
      disableGutters
      variant="outlined"
      sx={{ "&:before": { display: "none" }, "& + &": { borderTop: 0 } }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        aria-controls={`${workKey}-details`}
        id={`${workKey}-summary`}
      >
        <Stack direction="row" spacing={3} alignItems="center" width="100%">
          <Box sx={{ width: LABEL_WIDTH, flexShrink: 0 }}>
            <Typography fontWeight="bold">
              {formatDate(item.event_date)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {dateLabel(item)}
            </Typography>
            {isOverdue(item, reportDate) && (
              <Chip
                label="Overdue"
                size="small"
                color="error"
                variant="outlined"
                sx={{ mt: 0.5 }}
              />
            )}
          </Box>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography fontWeight="bold">{item.project_name}</Typography>
            <Typography variant="body2" color="text.secondary">
              {item.work_report_title} · {item.event_title}
            </Typography>
          </Box>
          <Tooltip title="Time since the oldest of the work's status and high-priority issue updates">
            <Chip
              label={freshnessLabel(item, reportDate)}
              sx={{
                fontWeight: "bold",
                flexShrink: 0,
                ...staleLevel(staleness),
              }}
            />
          </Tooltip>
        </Stack>
      </AccordionSummary>
      <AccordionDetails id={`${workKey}-details`}>
        <Box
          component="dl"
          sx={{
            display: "grid",
            gridTemplateColumns: `${LABEL_WIDTH}px 1fr`,
            columnGap: 3,
            rowGap: 2,
            m: 0,
          }}
        >
          <Detail label="Description">
            {item.work_short_description ? (
              <Typography sx={{ whiteSpace: "pre-line" }}>
                {item.work_short_description}
              </Typography>
            ) : (
              <Muted>No description</Muted>
            )}
          </Detail>
          <Detail label="Status">
            {item.status_date_updated ? (
              <Stack direction="row" spacing={1.5}>
                <StalenessDot
                  staleness={item.status_staleness ?? StalenessEnum.CRITICAL}
                />
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    Updated {formatDate(item.status_date_updated)}
                  </Typography>
                  <Typography sx={{ whiteSpace: "pre-line" }}>
                    {item.work_status_text}
                  </Typography>
                </Box>
              </Stack>
            ) : (
              <Muted>No approved status</Muted>
            )}
          </Detail>
          <Detail label="Issues">
            {issues.length === 0 && <Muted>No high-priority issues</Muted>}
            <Stack spacing={1.5}>
              {issues.map((issue) => {
                const updateDate = approvedUpdateDate(issue);
                return (
                  <Stack key={issue.id} direction="row" spacing={1.5}>
                    <StalenessDot staleness={issueStaleness(issue)} />
                    <Box>
                      <Typography fontWeight="bold">{issue.title}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {updateDate
                          ? `Updated ${formatDate(updateDate)}`
                          : "Needs update: no approved update"}
                      </Typography>
                      {issue.latest_update?.description && (
                        <Typography sx={{ whiteSpace: "pre-line" }}>
                          {issue.latest_update.description}
                        </Typography>
                      )}
                    </Box>
                  </Stack>
                );
              })}
            </Stack>
          </Detail>
          {note && (
            <Detail label={note.label}>
              <Typography sx={{ whiteSpace: "pre-line" }}>
                {note.text}
              </Typography>
            </Detail>
          )}
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}
