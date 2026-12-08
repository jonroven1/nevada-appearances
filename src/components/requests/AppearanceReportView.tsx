import { AttachmentList } from "@/components/requests/AttachmentList";
import { formatDate, formatIsoDateOnly } from "@/lib/utils";
import type { RequestAttachment } from "@/lib/types";

export interface AppearanceReportViewData {
  appeared: boolean;
  outcome: string;
  nextHearingDate: string | null;
  notes: string;
  attachments: RequestAttachment[];
  submittedAt: Date | null;
}

export function AppearanceReportView({
  report,
  attorneyName,
}: {
  report: AppearanceReportViewData;
  attorneyName?: string;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-navy-100 bg-navy-50/50 p-4">
      <div>
        <p className="font-semibold text-navy-900">Appearance report</p>
        <p className="text-xs text-navy-500">
          {attorneyName ? `Submitted by ${attorneyName}` : "Submitted"}
          {report.submittedAt ? ` · ${formatDate(report.submittedAt)}` : ""}
        </p>
      </div>
      <p className="text-sm text-navy-800">
        <span className="font-medium">Appeared:</span>{" "}
        {report.appeared ? "Yes — attorney confirmed they appeared" : "Not confirmed"}
      </p>
      <div>
        <p className="text-xs font-medium uppercase text-navy-500">
          Outcome / minute order
        </p>
        <p className="whitespace-pre-wrap text-sm text-navy-900">{report.outcome}</p>
      </div>
      <div>
        <p className="text-xs font-medium uppercase text-navy-500">Next hearing</p>
        <p className="text-sm text-navy-900">
          {report.nextHearingDate
            ? formatIsoDateOnly(report.nextHearingDate)
            : "None set"}
        </p>
      </div>
      <div>
        <p className="text-xs font-medium uppercase text-navy-500">Notes</p>
        <p className="whitespace-pre-wrap text-sm text-navy-900">{report.notes}</p>
      </div>
      <AttachmentList attachments={report.attachments} />
    </div>
  );
}
