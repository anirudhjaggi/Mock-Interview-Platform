"use client";

import React, { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dayjs from "dayjs";
import { api } from "@/lib/api";
import ResumeUploadDialog from "@/components/ResumeUploadDialog";
import {
    Loader2,
    ArrowRight,
    ArrowLeft,
    CheckCircle2,
    TrendingUp,
    MessageSquare,
    ShieldCheck,
    Sparkles,
    BarChart3,
    AlertCircle,
    Calendar,
    Printer,
    Plus,
} from "lucide-react";

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return (
        <div className={`rounded-3xl bg-gradient-to-b from-slate-800/70 to-slate-900/70 p-6 shadow-xl ring-1 ring-white/10 ${className}`}>
            {children}
        </div>
    );
}

export default function FeedbackPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const router = useRouter();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.getInterview(id).then((res) => {
            setData(res);
            setLoading(false);
        }).catch(err => {
            console.error(err);
            setLoading(false);
        });
    }, [id]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
                <Loader2 className="animate-spin h-8 w-8 text-indigo-500" />
            </div>
        );
    }

    const evaluation = data?.evaluation;
    if (!evaluation) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-slate-300 gap-6 p-4">
                <div className="rounded-3xl bg-slate-900/80 p-8 ring-1 ring-white/10 max-w-md text-center space-y-4">
                    <AlertCircle className="w-12 h-12 text-yellow-500 mx-auto" />
                    <h2 className="text-xl font-bold text-white">No Evaluation Found</h2>
                    <p className="text-slate-400 text-sm">
                        This interview may still be processing, or the session was ended before a transcript could be captured.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <Link
                            href="/dashboard"
                            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition"
                        >
                            <ArrowLeft size={16} /> Back to Dashboard
                        </Link>
                        <ResumeUploadDialog
                            trigger={
                                <button className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-700 transition cursor-pointer">
                                    <Plus size={16} /> Try New Interview
                                </button>
                            }
                        />
                    </div>
                </div>
            </div>
        );
    }

    let groqFeedback = evaluation.groq_feedback || {};
    if (typeof groqFeedback === 'string') {
        try {
            groqFeedback = JSON.parse(groqFeedback);
        } catch (e) {
            console.error("Failed to parse groq_feedback");
        }
    }

    const renderScoreValue = (score: any) => {
        const num = Number(score);
        if (!score || isNaN(num) || num <= 0) {
            return (
                <div className="flex items-baseline justify-center">
                    <span className="text-2xl font-bold text-slate-500">N/A</span>
                    <span className="text-xs text-slate-500 ml-1">(Not tested)</span>
                </div>
            );
        }
        return (
            <div className="flex items-baseline justify-center">
                <span className="text-3xl font-bold text-slate-200">{num.toFixed(1)}</span>
                <span className="text-lg text-slate-500">/10</span>
            </div>
        );
    };

    const overallScoreNum = Number(evaluation.overall_score || 0);
    const overallColor = overallScoreNum >= 7.5
        ? "text-emerald-400"
        : overallScoreNum >= 5
        ? "text-yellow-400"
        : "text-rose-400";

    const createdAt = data.interview?.created_at;
    const formattedDate = createdAt ? dayjs(createdAt).format("MMM D, YYYY • h:mm A") : null;
    const transcriptCount = data.transcripts?.length || 0;

    return (
        <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100 py-10 px-4 relative">
            {/* Print Stylesheet */}
            <style jsx global>{`
                @media print {
                    .no-print {
                        display: none !important;
                    }
                    body {
                        background: white !important;
                        color: black !important;
                    }
                    .text-slate-100, .text-slate-200, .text-slate-300, .text-slate-400 {
                        color: #1e293b !important;
                    }
                    .bg-slate-950, .bg-slate-900, .bg-slate-800 {
                        background: #f8fafc !important;
                        border: 1px solid #cbd5e1 !important;
                    }
                }
            `}</style>

            {/* Top Navigation */}
            <div className="fixed top-5 left-5 z-50 flex items-center gap-2 no-print">
                <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/60 px-4 py-2.5 text-sm font-medium text-slate-300 backdrop-blur-md shadow-lg hover:bg-white/10 hover:text-white transition-all duration-200 group"
                >
                    <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
                    Dashboard
                </Link>
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/60 px-4 py-2.5 text-sm font-medium text-slate-300 backdrop-blur-md shadow-lg hover:bg-white/10 hover:text-white transition-all duration-200 group"
                >
                    Home
                </Link>
                <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/60 px-4 py-2.5 text-sm font-medium text-slate-300 backdrop-blur-md shadow-lg hover:bg-white/10 hover:text-white transition-all duration-200 cursor-pointer"
                    title="Print or Save Report as PDF"
                >
                    <Printer size={16} />
                    <span className="hidden sm:inline">Print Report</span>
                </button>
            </div>

            <div className="max-w-5xl mx-auto space-y-8 pt-8 sm:pt-6">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div>
                        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-600/40 bg-indigo-900/40 px-4 py-2 text-sm font-semibold uppercase tracking-wide text-indigo-100 mb-4">
                            <Sparkles size={16} /> Evaluation Complete
                        </div>
                        <h1 className="text-4xl font-bold bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
                            Interview Feedback
                        </h1>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400 mt-2.5">
                            <span className="text-slate-200 font-semibold">{data.interview?.candidate_name}</span>
                            <span>•</span>
                            <span className="text-slate-300">{data.interview?.role}</span>
                            <span className="bg-indigo-950/60 border border-indigo-500/30 text-xs px-2.5 py-0.5 rounded-full text-indigo-300 font-medium">
                                {data.interview?.interview_type || "Technical"}
                            </span>
                            {formattedDate && (
                                <>
                                    <span>•</span>
                                    <span className="flex items-center gap-1.5 text-slate-400">
                                        <Calendar size={13} className="text-slate-500" /> {formattedDate}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Header Action Buttons */}
                    <div className="flex flex-wrap items-center gap-3 no-print">
                        <ResumeUploadDialog
                            trigger={
                                <button className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 px-5 py-2.5 font-semibold text-white shadow-lg shadow-indigo-900/30 active:scale-[.98] transition">
                                    <Plus size={18} /> Practice Again
                                </button>
                            }
                        />
                        <button
                            onClick={() => router.push("/dashboard")}
                            className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-slate-800/80 hover:bg-white/10 px-5 py-2.5 font-medium text-slate-300 hover:text-white transition"
                        >
                            <BarChart3 size={18} /> View Dashboard
                        </button>
                    </div>
                </div>

                {/* Score Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card className="flex flex-col items-center justify-center text-center p-6 bg-gradient-to-br from-indigo-900/40 to-slate-900/40 border-indigo-500/20">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Overall Score</span>
                        <div className="flex items-baseline justify-center">
                            <span className={`text-4xl font-bold ${overallColor}`}>
                                {overallScoreNum > 0 ? overallScoreNum.toFixed(1) : "N/A"}
                            </span>
                            {overallScoreNum > 0 && <span className="text-xl text-slate-500">/10</span>}
                        </div>
                    </Card>

                    <Card className="flex flex-col items-center justify-center text-center p-6">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Problem Solving</span>
                        {renderScoreValue(evaluation.problem_solving)}
                    </Card>

                    <Card className="flex flex-col items-center justify-center text-center p-6">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Communication</span>
                        {renderScoreValue(evaluation.communication)}
                    </Card>

                    <Card className="flex flex-col items-center justify-center text-center p-6">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Technical Depth</span>
                        {renderScoreValue(evaluation.technical_depth)}
                    </Card>
                </div>

                <div className="grid md:grid-cols-3 gap-6">
                    {/* Multi-category feedback breakdown */}
                    <div className="md:col-span-2 space-y-6">
                        <Card>
                            <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                                <MessageSquare className="text-indigo-400" size={20} /> Detailed AI Feedback & Breakdown
                            </h3>
                            <div className="space-y-4">
                                <div className="bg-slate-950/50 rounded-2xl p-5 ring-1 ring-white/5">
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-sm shadow-blue-500/50"></div>
                                        <h4 className="font-semibold text-slate-200 text-sm">Technical Depth & Accuracy</h4>
                                    </div>
                                    <p className="text-slate-400 text-sm leading-relaxed">
                                        {groqFeedback.agent_1_feedback || "No specific technical feedback recorded."}
                                    </p>
                                </div>
                                <div className="bg-slate-950/50 rounded-2xl p-5 ring-1 ring-white/5">
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50"></div>
                                        <h4 className="font-semibold text-slate-200 text-sm">Communication & Articulation</h4>
                                    </div>
                                    <p className="text-slate-400 text-sm leading-relaxed">
                                        {groqFeedback.agent_2_feedback || "No specific communication feedback recorded."}
                                    </p>
                                </div>
                                <div className="bg-slate-950/50 rounded-2xl p-5 ring-1 ring-white/5">
                                    <div className="flex items-center gap-2 mb-2">
                                        <div className="w-2.5 h-2.5 rounded-full bg-purple-500 shadow-sm shadow-purple-500/50"></div>
                                        <h4 className="font-semibold text-slate-200 text-sm">Confidence & Presentation</h4>
                                    </div>
                                    <p className="text-slate-400 text-sm leading-relaxed">
                                        {groqFeedback.agent_3_feedback || "No specific confidence feedback recorded."}
                                    </p>
                                </div>
                            </div>
                        </Card>
                        
                        <Card>
                            <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                                <ShieldCheck className="text-indigo-400" size={20} /> Overall Evaluation Summary
                            </h3>
                            <p className="text-slate-300 leading-relaxed whitespace-pre-line text-sm">
                                {evaluation.full_report || "No summary report generated."}
                            </p>
                        </Card>

                        {/* Full Interview Transcript */}
                        {data.transcripts && data.transcripts.length > 0 && (
                            <Card>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-xl font-semibold flex items-center gap-2">
                                        <MessageSquare className="text-indigo-400" size={20} /> Full Interview Transcript
                                    </h3>
                                    <span className="text-xs font-medium text-slate-400 bg-white/5 border border-white/10 px-2.5 py-1 rounded-full">
                                        {transcriptCount} exchanges
                                    </span>
                                </div>
                                <div className="max-h-96 overflow-y-auto space-y-3 pr-2 scrollbar-thin scrollbar-thumb-indigo-600/40">
                                    {data.transcripts.map((t: any, idx: number) => {
                                        const isCandidate = t.speaker === 'user' || t.speaker === 'candidate';
                                        return (
                                            <div key={idx} className="bg-slate-950/60 rounded-2xl p-4 ring-1 ring-white/5 space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <span className={`text-[11px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full ${
                                                        isCandidate
                                                            ? 'bg-indigo-900/40 text-indigo-300 ring-1 ring-indigo-500/20'
                                                            : 'bg-emerald-900/40 text-emerald-300 ring-1 ring-emerald-500/20'
                                                    }`}>
                                                        {isCandidate ? (data.interview?.candidate_name || "Candidate") : "AI Interviewer"}
                                                    </span>
                                                    {t.timestamp && (
                                                        <span className="text-[11px] text-slate-500">
                                                            {new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">
                                                    {t.transcript || t.summary || "No transcript content"}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            </Card>
                        )}
                    </div>

                    {/* Sidebar: Strengths & Improvements */}
                    <div className="space-y-6">
                        <Card className="bg-gradient-to-br from-emerald-900/20 to-slate-900/40 border-emerald-500/20">
                            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-emerald-400">
                                <CheckCircle2 size={18} /> Strengths
                            </h3>
                            <ul className="space-y-3">
                                {Array.isArray(groqFeedback.strengths) && groqFeedback.strengths.length > 0 ? (
                                    groqFeedback.strengths.map((str: string, i: number) => (
                                        <li key={i} className="flex gap-2.5 text-sm text-slate-300">
                                            <span className="text-emerald-500 font-bold">•</span>
                                            <span>{str}</span>
                                        </li>
                                    ))
                                ) : (
                                    <p className="text-xs text-slate-400 italic">No specific strengths identified.</p>
                                )}
                            </ul>
                        </Card>

                        <Card className="bg-gradient-to-br from-rose-900/20 to-slate-900/40 border-rose-500/20">
                            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-rose-400">
                                <AlertCircle size={18} /> Areas to Improve
                            </h3>
                            <ul className="space-y-3">
                                {Array.isArray(groqFeedback.areas_of_improvement) && groqFeedback.areas_of_improvement.length > 0 ? (
                                    groqFeedback.areas_of_improvement.map((area: string, i: number) => (
                                        <li key={i} className="flex gap-2.5 text-sm text-slate-300">
                                            <span className="text-rose-500 font-bold">•</span>
                                            <span>{area}</span>
                                        </li>
                                    ))
                                ) : (
                                    <p className="text-xs text-slate-400 italic">No specific improvement areas flagged.</p>
                                )}
                            </ul>
                        </Card>

                        <Card className="bg-gradient-to-br from-blue-900/20 to-slate-900/40 border-blue-500/20">
                            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-blue-400">
                                <TrendingUp size={18} /> Actionable Next Steps
                            </h3>
                            <ul className="space-y-3">
                                {Array.isArray(groqFeedback.actionable_suggestions) && groqFeedback.actionable_suggestions.length > 0 ? (
                                    groqFeedback.actionable_suggestions.map((sug: string, i: number) => (
                                        <li key={i} className="flex gap-2.5 text-sm text-slate-300">
                                            <span className="text-blue-400 mt-0.5"><ArrowRight size={14}/></span>
                                            <span>{sug}</span>
                                        </li>
                                    ))
                                ) : (
                                    <p className="text-xs text-slate-400 italic">No actionable suggestions available.</p>
                                )}
                            </ul>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}
