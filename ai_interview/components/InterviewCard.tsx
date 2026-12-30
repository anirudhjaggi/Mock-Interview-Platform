import React from 'react'
import dayjs from 'dayjs';
import Image from 'next/image';
import { getRandomInterviewCover } from "@/lib/utils";
import Link from 'next/link';
import { Loader2, FileText, Play, AlertTriangle } from 'lucide-react';

interface InterviewCardProps {
  interviewid: string | number;
  userId: string;
  role: string;
  type: string;
  techstack: string[];
  createdAt: string;
  status?: string;
  score?: number | null;
}

const statusConfig: Record<
  string,
  {
    label: string;
    dotColor: string;
    labelColor: string;
    labelBg: string;
    btnText: string;
    btnIcon: React.ReactNode;
    btnClass: string;
  }
> = {
  evaluated: {
    label: 'Evaluated',
    dotColor: 'bg-emerald-500',
    labelColor: 'text-emerald-400',
    labelBg: 'bg-emerald-500/10 ring-emerald-500/20',
    btnText: 'View Report',
    btnIcon: <FileText size={13} />,
    btnClass:
      'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-900/30',
  },
  scheduled: {
    label: 'Not Started',
    dotColor: 'bg-slate-400',
    labelColor: 'text-slate-400',
    labelBg: 'bg-slate-500/10 ring-slate-500/20',
    btnText: 'Start',
    btnIcon: <Play size={13} />,
    btnClass:
      'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-900/30',
  },
  processing: {
    label: 'Processing',
    dotColor: 'bg-yellow-400',
    labelColor: 'text-yellow-400',
    labelBg: 'bg-yellow-500/10 ring-yellow-500/20',
    btnText: '',
    btnIcon: <Loader2 size={13} className="animate-spin" />,
    btnClass: 'bg-yellow-500/10 text-yellow-400 cursor-default',
  },
  completed: {
    label: 'Incomplete',
    dotColor: 'bg-orange-400',
    labelColor: 'text-orange-400',
    labelBg: 'bg-orange-500/10 ring-orange-500/20',
    btnText: 'Try Again',
    btnIcon: <AlertTriangle size={13} />,
    btnClass: 'bg-slate-700 hover:bg-slate-600 text-slate-200',
  },
};

const fallbackConfig = statusConfig['scheduled'];

const InterviewCard = ({
  interviewid,
  userId,
  role,
  type,
  techstack,
  createdAt,
  status = 'scheduled',
  score,
}: InterviewCardProps) => {
  const cfg = statusConfig[status] ?? fallbackConfig;
  const normalizedType = /mix/gi.test(type) ? 'Mixed' : type;
  const formattedDate = dayjs(createdAt || Date.now()).format('MMM DD, YYYY');

  const href =
    status === 'evaluated'
      ? `/interview/${interviewid}/feedback`
      : `/interview/${interviewid}`;

  const showScore = status === 'evaluated' && score != null && Number(score) > 0;
  const scoreNum = Number(score);
  const scoreColor =
    scoreNum >= 7.5
      ? 'text-emerald-400'
      : scoreNum >= 5
      ? 'text-yellow-400'
      : 'text-rose-400';

  return (
    <div className="card-border w-full">
      <div className="card-interview !p-4 !gap-3 !min-h-0">
        {/* Type badge */}
        <div className="absolute bottom-0 left-0 px-3 py-1 rounded-tr-lg bg-gradient-to-tr from-purple-600 to-blue-500 text-white text-[11px] font-semibold">
          {normalizedType}
        </div>

        {/* Top row: avatar + score */}
        <div className="flex items-center justify-between">
          <Image
            src={getRandomInterviewCover()}
            alt="cover-image"
            width={44}
            height={44}
            className="rounded-full object-cover size-[44px] shrink-0"
          />

          {/* Score — prominently shown for evaluated */}
          {showScore ? (
            <div className="flex flex-col items-end">
              <span className={`text-2xl font-extrabold leading-none ${scoreColor}`}>
                {score}
                <span className="text-xs font-normal text-slate-500">/10</span>
              </span>
              <span className="text-[10px] text-slate-500 mt-0.5">Score</span>
            </div>
          ) : (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ${cfg.labelBg} ${cfg.labelColor}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${cfg.dotColor}`} />
              {cfg.label}
            </span>
          )}
        </div>

        {/* Role */}
        <h3 className="!text-base !mt-0 capitalize leading-snug line-clamp-2">{role}</h3>

        {/* Date + status (for evaluated, show both) */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">{formattedDate}</span>
          {showScore && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ring-1 ${cfg.labelBg} ${cfg.labelColor}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${cfg.dotColor}`} />
              {cfg.label}
            </span>
          )}
        </div>

        {/* Action button */}
        <div className="flex justify-end mt-auto pt-1">
          {status === 'processing' ? (
            <span className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${cfg.btnClass}`}>
              {cfg.btnIcon} Evaluating…
            </span>
          ) : (
            <Link
              href={href}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition active:scale-[.97] ${cfg.btnClass}`}
            >
              {cfg.btnIcon}
              {cfg.btnText}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default InterviewCard;