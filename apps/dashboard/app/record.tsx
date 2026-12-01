import type { ReactNode } from "react";
import { Icon } from "./mark";

const statusGlyphs = {
  neutral: "source",
  frozen: "hold",
  released: "check",
  refused: "refused",
  pending: "clock",
  overdue: "alert",
} as const;

type StatusProps = {
  tone?: keyof typeof statusGlyphs;
  children: ReactNode;
};

export function Status({ tone = "neutral", children }: StatusProps) {
  return (
    <span className={`record-status status-${tone}`}>
      <Icon name={statusGlyphs[tone]} size={14} />
      {children}
    </span>
  );
}

type RecordProps = {
  title: ReactNode;
  authority: ReactNode;
  source: ReactNode;
  state?: ReactNode;
};

export function CaseRecord({ title, authority, source, state }: RecordProps) {
  return (
    <div className="case-record">
      <div className="record-decision">
        {state}
        <div className="record-title">{title}</div>
        <div className="record-authority">{authority}</div>
      </div>
      <div className="citation-margin">{source}</div>
    </div>
  );
}
