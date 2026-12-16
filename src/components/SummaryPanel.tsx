import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { ClassSummary } from '../types';
import { formatCleanNumber, formatPercentage } from '../utils/format';

interface SummaryPanelProps {
  summary: ClassSummary;
  totalMarks: number;
  decimals: 1 | 2;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  showPending?: boolean;
}

export const SummaryPanel: React.FC<SummaryPanelProps> = ({
  summary,
  totalMarks,
  decimals,
  collapsible = false,
  defaultExpanded = true,
  showPending = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const totalStr = formatCleanNumber(totalMarks, 2);

  const passPctStr =
    summary.passPercentage !== null ? formatPercentage(summary.passPercentage, decimals) : '—';
  const highestStr =
    summary.highestMarks !== null ? `${formatCleanNumber(summary.highestMarks, 2)}/${totalStr}` : '—';
  const lowestStr =
    summary.lowestMarks !== null ? `${formatCleanNumber(summary.lowestMarks, 2)}/${totalStr}` : '—';
  const avgStr =
    summary.averageMarks !== null
      ? `${formatCleanNumber(summary.averageMarks, decimals)}/${totalStr}`
      : '—';
  const avgPctStr =
    summary.averagePercentage !== null
      ? `${formatPercentage(summary.averagePercentage, decimals)} avg`
      : 'No scored entries';

  return (
    <div className="tp-card p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            Class Summary
          </h3>
          {showPending && summary.pendingStudents > 0 && (
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              {summary.pendingStudents} pending
            </span>
          )}
          {showPending && summary.invalidStudents > 0 && (
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums"
              style={{ backgroundColor: 'var(--status-fail-bg)', color: 'var(--status-fail)' }}
            >
              {summary.invalidStudents} invalid
            </span>
          )}
        </div>
        {collapsible && (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--accent-text)' }}
          >
            {expanded ? 'Less' : 'More stats'}
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Primary 5 count row */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5 mt-2.5">
        <div className="tp-card-elevated px-2 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--text-muted)' }}>
            Total
          </div>
          <div className="text-base sm:text-lg font-extrabold tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
            {summary.totalStudents}
          </div>
        </div>
        <div className="tp-card-elevated px-2 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--text-muted)' }}>
            Passed
          </div>
          <div className="text-base sm:text-lg font-extrabold tabular-nums mt-0.5" style={{ color: 'var(--status-pass)' }}>
            {summary.passedCount}
          </div>
        </div>
        <div className="tp-card-elevated px-2 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--text-muted)' }}>
            Failed
          </div>
          <div className="text-base sm:text-lg font-extrabold tabular-nums mt-0.5" style={{ color: 'var(--status-fail)' }}>
            {summary.failedCount}
          </div>
        </div>
        <div className="tp-card-elevated px-2 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--text-muted)' }}>
            Absent
          </div>
          <div className="text-base sm:text-lg font-extrabold tabular-nums mt-0.5" style={{ color: 'var(--status-absent)' }}>
            {summary.absentCount}
          </div>
        </div>
        <div className="tp-card-elevated px-2 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: 'var(--text-muted)' }}>
            Not Gvn
          </div>
          <div className="text-base sm:text-lg font-extrabold tabular-nums mt-0.5" style={{ color: 'var(--status-notgiven)' }}>
            {summary.notGivenCount}
          </div>
        </div>
      </div>

      {/* Extended 4 analytical metrics */}
      {(!collapsible || expanded) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2.5">
          <div className="tp-card-elevated px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Pass Percentage
            </div>
            <div className="text-sm sm:text-base font-bold tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {passPctStr}
            </div>
            <div className="text-[10.5px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {summary.appearedStudents > 0
                ? `${summary.passedCount} of ${summary.appearedStudents} appeared`
                : 'No scored entries'}
            </div>
          </div>

          <div className="tp-card-elevated px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Highest Marks
            </div>
            <div className="text-sm sm:text-base font-bold tabular-nums mt-0.5" style={{ color: 'var(--status-pass)' }}>
              {highestStr}
            </div>
            <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
              Scored students
            </div>
          </div>

          <div className="tp-card-elevated px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Lowest Marks
            </div>
            <div className="text-sm sm:text-base font-bold tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {lowestStr}
            </div>
            <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
              Scored students
            </div>
          </div>

          <div className="tp-card-elevated px-3 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Class Average
            </div>
            <div className="text-sm sm:text-base font-bold tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
              {avgStr}
            </div>
            <div className="text-[10.5px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {avgPctStr}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
