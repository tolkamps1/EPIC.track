import { AppConfig } from "config";
import { COMMON_ERROR_MESSAGE } from "constants/application-constant";
import { Endpoint, setupIntercepts } from "../../../../cypress/support/utils";
import { MOCK_306090_WORKS, generateMock306090ReportData } from "./mockData";
import ThirtySixtyNinety from "../30-60-90Report/ThirtySixtyNinety";

const reportUrl = `${AppConfig.apiUrl}reports/30-60-90`;
const fileUrl = `${AppConfig.apiUrl}reports/file/30-60-90`;

const endpoints: Endpoint[] = [
  {
    name: "get306090Report",
    method: "POST",
    url: reportUrl,
    response: { body: generateMock306090ReportData() },
  },
  {
    name: "download306090Report",
    method: "POST",
    url: fileUrl,
  },
  {
    name: "getIssueStaleness",
    method: "GET",
    url: `${AppConfig.apiUrl}staleness-settings/*`,
    response: { body: { warning_length: 7, staleness_length: 10 } },
  },
];

// Every test runs on 10 Dec 2026, so "today" in the date picker is the report date
const REPORT_DATE = "2026-12-10";
const { referral, decision, issue, commentPeriod, milestone } =
  MOCK_306090_WORKS;

const pickToday = () => {
  cy.get('[aria-label^="Choose date"]').click();
  cy.get('[aria-current="date"]').click();
  cy.get("body").type("{esc}");
  cy.get('[role="dialog"]').should("not.exist");
};

const generate = () => {
  pickToday();
  cy.contains("button", "Generate").click();
  cy.wait("@get306090Report");
};

const section = (days: string) =>
  cy.get(`section[aria-labelledby="${days}-day-heading"]`);
const card = (projectName: string) =>
  cy.contains(".MuiAccordion-root", projectName);
const openCard = (projectName: string) =>
  card(projectName).find(".MuiAccordionSummary-root").click();

describe("30-60-90 Report", () => {
  beforeEach(() => {
    cy.clock(new Date(2026, 11, 10, 12), ["Date"]);
    setupIntercepts(endpoints);
    cy.mount(<ThirtySixtyNinety />);
  });

  it("sends the report date and intake setting the API expects", () => {
    generate();

    cy.get("@get306090Report")
      .its("request.body")
      .should("deep.equal", { report_date: REPORT_DATE, first_phase: false });
  });

  it("heads each section with its days, dates and work count", () => {
    generate();

    section("30")
      .should("contain.text", "30 days")
      .and("contain.text", "Overdue and up to 09 Jan 2027")
      .and("contain.text", "3 works")
      .and("contain.text", referral.projectName)
      .and("contain.text", decision.projectName)
      .and("contain.text", issue.projectName);
    section("60")
      .should("contain.text", "10 Jan 2027 – 08 Feb 2027")
      .and("contain.text", "1 work")
      .and("contain.text", commentPeriod.projectName);
    section("90")
      .should("contain.text", "09 Feb 2027 – 13 Mar 2027")
      .and("contain.text", "1 work")
      .and("contain.text", milestone.projectName);
  });

  it("says when a section has no works", () => {
    const report = generateMock306090ReportData();
    report.data["90"] = [];
    cy.intercept("POST", reportUrl, { body: report }).as("get306090Report");

    generate();

    section("90")
      .should("contain.text", "No works in this period")
      .and("contain.text", "0 works");
  });

  it("shows each work's date, whether it is actual or anticipated, its kind, project and milestone", () => {
    const rows: [
      { projectName: string; eventTitle: string },
      string,
      string,
    ][] = [
      [referral, "04 Dec 2026", "Anticipated Referral Date"],
      [decision, "08 Dec 2026", "Actual Decision Date"],
      [issue, "20 Nov 2026", "Issue Update Date"],
      [commentPeriod, "20 Jan 2027", "Anticipated Comment Period Date"],
      [milestone, "25 Feb 2027", "Anticipated Milestone Date"],
    ];
    generate();

    rows.forEach(([work, date, label]) => {
      card(work.projectName)
        .find(".MuiAccordionSummary-root")
        .should("contain.text", date)
        .and("contain.text", label)
        .and("contain.text", work.eventTitle);
    });
  });

  it("marks milestones not done by the report date as overdue", () => {
    generate();

    card(referral.projectName).should("contain.text", "Overdue");
    // Done before the report date
    card(decision.projectName).should("not.contain.text", "Overdue");
    // An issue's date is its latest update, which is never overdue
    card(issue.projectName).should("not.contain.text", "Overdue");
  });

  it("says how fresh each work's updates are", () => {
    generate();

    card(referral.projectName).should("contain.text", "Updated 15 days ago");
    card(milestone.projectName).should("contain.text", "Needs status");
  });

  it("shows a work's details when it is opened", () => {
    generate();

    openCard(issue.projectName);
    card(issue.projectName).within(() => {
      cy.contains("dt", "Description")
        .next()
        .should("have.text", `${issue.projectName} description`);
      cy.contains("dt", "Status")
        .next()
        .should("contain.text", "Updated 25 Nov 2026")
        .and("contain.text", `${issue.projectName} status`);
      cy.contains("dt", "Issues")
        .next()
        .should("contain.text", "Dispute Resolution")
        .and("contain.text", "Updated 20 Nov 2026")
        .and("contain.text", "Approved update")
        .and("contain.text", "Awaiting Approval")
        .and("contain.text", "Needs update: no approved update");
    });

    openCard(referral.projectName);
    card(referral.projectName).within(() => {
      cy.contains("dt", "Issues")
        .next()
        .should("have.text", "No recent high-priority issues");
      cy.contains("dt", "Decision Information")
        .next()
        .should("have.text", "Referral notes");
    });

    openCard(commentPeriod.projectName);
    card(commentPeriod.projectName).within(() => {
      cy.contains("dt", "PCP Explanation")
        .next()
        .should("have.text", "Comment period topic");
    });

    openCard(milestone.projectName);
    card(milestone.projectName).within(() => {
      cy.contains("dt", "Status")
        .next()
        .should("have.text", "No approved status");
    });
  });

  it("centres each staleness dot on the line it belongs to", () => {
    const centreY = ($el: JQuery<HTMLElement>) => {
      const rect = $el[0].getBoundingClientRect();
      return rect.top + rect.height / 2;
    };
    const expectDotCentredOn = (text: string) =>
      cy.contains(text).then(($text) => {
        cy.wrap($text)
          .parent()
          .find('[role="img"]')
          .then(($dot) => {
            expect(centreY($dot)).to.be.closeTo(centreY($text), 1);
          });
      });
    generate();

    openCard(issue.projectName);
    card(issue.projectName).within(() => {
      cy.contains("dt", "Status")
        .next()
        .within(() => expectDotCentredOn("Updated 25 Nov 2026"));
      cy.contains("dt", "Issues")
        .next()
        .within(() => expectDotCentredOn("Dispute Resolution"));
    });
  });

  it("expands and collapses every work at once", () => {
    generate();

    cy.contains("button", "Expand all").click();
    cy.get('dt:contains("Description"):visible').should("have.length", 5);
    cy.contains("button", "Collapse all").click();
    cy.get("dt:visible").should("have.length", 0);
  });

  it("keeps the shown report's dates when the picker moves on", () => {
    generate();

    cy.get('[aria-label^="Choose date"]').click();
    cy.contains('[role="gridcell"]', /^15$/).click();
    cy.get("body").type("{esc}");

    cy.contains("Report for 10 Dec 2026").should("exist");
    section("30").should("contain.text", "Overdue and up to 09 Jan 2027");
    card(referral.projectName).should("contain.text", "Updated 15 days ago");
  });

  it("disables Generate while the report loads", () => {
    cy.intercept("POST", reportUrl, {
      body: generateMock306090ReportData(),
      delay: 500,
    }).as("slowReport");
    pickToday();

    cy.contains("button", "Generate").click().should("be.disabled");
    cy.wait("@slowReport");
    cy.contains("button", "Generate").should("not.be.disabled");
  });

  it("downloads the PDF under the API's file name without re-running the report", () => {
    cy.window().then((win) => {
      cy.stub(win.HTMLAnchorElement.prototype, "click").as("saveFile");
    });
    pickToday();

    cy.contains("button", "Download").click();

    cy.wait("@download306090Report")
      .its("request.body")
      .should("deep.equal", { report_date: REPORT_DATE, first_phase: false });
    cy.get("@saveFile")
      .should("have.been.calledOnce")
      .its("firstCall.thisValue.download")
      .should("equal", "30-60-90_2026_12_10.pdf");
    cy.get("@get306090Report.all").should("have.length", 0);
  });

  it("tells the user when the download fails", () => {
    cy.intercept("POST", fileUrl, { statusCode: 500 }).as("failedDownload");
    pickToday();

    cy.contains("button", "Download").click();

    cy.wait("@failedDownload");
    cy.contains(COMMON_ERROR_MESSAGE).should("be.visible");
  });
});
