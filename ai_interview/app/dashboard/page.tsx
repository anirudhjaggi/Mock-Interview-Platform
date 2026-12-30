"use client";

import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { User } from "@supabase/supabase-js";
import ResumeUploadDialog from "@/components/ResumeUploadDialog";
import {
    Loader2,
    TrendingUp,
    BarChart3,
    Clock,
    Target,
    Calendar,
    ArrowLeft,
    ChevronRight,
    FileText,
    Lock,
    PlusCircle,
    Trash2,
    Sparkles,
    Filter,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
    return (
        <div className={`rounded-3xl bg-gradient-to-b from-slate-800/70 to-slate-900/70 p-6 shadow-xl ring-1 ring-white/10 ${className}`}>
            {children}
        </div>
    );
}

export default function DashboardPage() {
    const router = useRouter();
    const [user, setUser] = useState<User | null>(null);
    const [interviews, setInterviews] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<"all" | "evaluated" | "processing" | "scheduled">("all");
    const [interviewToDelete, setInterviewToDelete] = useState<any | null>(null);
    const [deleting, setDeleting] = useState(false);

    const handleDeleteClick = (e: React.MouseEvent, interview: any) => {
        e.stopPropagation();
        setInterviewToDelete(interview);
    };

    const handleConfirmDelete = async () => {
        if (!interviewToDelete) return;
        try {
            setDeleting(true);
            await api.deleteInterview(interviewToDelete.id);
            toast.success("Interview record deleted successfully");
            setInterviews(prev => prev.filter(i => i.id !== interviewToDelete.id));
            setInterviewToDelete(null);
        } catch (err: any) {
            console.error("Failed to delete interview:", err);
            toast.error(err.message || "Failed to delete interview");
        } finally {
            setDeleting(false);
        }
    };

    useEffect(() => {
        const loadDashboardData = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                const currentUser = session?.user ?? null;
                setUser(currentUser);

                if (currentUser) {
                    const data = await api.getInterviews(currentUser.id, currentUser.email);
                    setInterviews(data.interviews || []);
                } else {
                    setInterviews([]);
                }
            } catch (err) {
                console.error("Error loading dashboard data:", err);
            } finally {
                setLoading(false);
            }
        };

        loadDashboardData();

        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
            const currentUser = session?.user ?? null;
            setUser(currentUser);
            if (currentUser) {
                try {
                    const data = await api.getInterviews(currentUser.id, currentUser.email);
                    setInterviews(data.interviews || []);
                } catch (err) {
                    console.error("Error reloading interviews on auth change:", err);
                }
            } else {
                setInterviews([]);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    const handleRowClick = (interview: any) => {
        if (interview.status === "evaluated") {
            router.push(`/interview/${interview.id}/feedback`);
        } else if (interview.status === "scheduled") {
            router.push(`/interview/${interview.id}`);
        } else if (interview.status === "processing") {
            router.push(`/interview/${interview.id}`);
        } else {
            router.push(`/interview/${interview.id}/feedback`);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white relative">
                <Link
                    href="/"
                    className="fixed top-5 left-5 z-50 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-sm font-medium text-slate-300 backdrop-blur-md shadow-lg hover:bg-white/10 hover:text-white transition-all duration-200 group"
                >
                    <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
                    Home
                </Link>
                <Loader2 className="animate-spin h-8 w-8 text-indigo-500" />
            </div>
        );
    }

    if (!user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100 p-4 relative">
                <Link
                    href="/"
                    className="fixed top-5 left-5 z-50 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-sm font-medium text-slate-300 backdrop-blur-md shadow-lg hover:bg-white/10 hover:text-white transition-all duration-200 group"
                >
                    <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
                    Home
                </Link>
                <div className="max-w-md w-full rounded-3xl bg-slate-900/80 p-8 ring-1 ring-white/10 text-center space-y-6 shadow-2xl backdrop-blur-xl">
                    <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/30 flex items-center justify-center mx-auto">
                        <Lock size={28} />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-white">Sign In Required</h2>
                        <p className="text-slate-400 text-sm mt-2">
                            Please sign in to view your personal interview performance, history, and detailed evaluation reports.
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Link
                            href="/sign_in"
                            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 font-semibold text-white shadow-lg shadow-indigo-900/30 hover:bg-indigo-500 transition active:scale-98"
                        >
                            Sign In
                        </Link>
                        <Link
                            href="/sign_up"
                            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-slate-800 px-6 py-3 font-medium text-slate-300 hover:bg-slate-700 transition"
                        >
                            Register
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    const completedInterviews = interviews.filter(i => Number(i.overall_score) > 0);
    const avgScore = completedInterviews.length > 0
        ? (completedInterviews.reduce((acc, curr) => acc + Number(curr.overall_score), 0) / completedInterviews.length).toFixed(1)
        : "0.0";

    const userName = user.user_metadata?.full_name || user.email?.split('@')[0] || "User";

    // Filtering logic
    const filteredInterviews = interviews.filter((interview) => {
        if (filter === "all") return true;
        if (filter === "evaluated") return interview.status === "evaluated";
        if (filter === "processing") return interview.status === "processing";
        if (filter === "scheduled") return interview.status === "scheduled";
        return true;
    });

    return (
        <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100 py-10 px-4">
            {/* Floating back button */}
            <Link
                href="/"
                className="fixed top-5 left-5 z-50 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-sm font-medium text-slate-300 backdrop-blur-md shadow-lg hover:bg-white/10 hover:text-white transition-all duration-200 group"
            >
                <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
                Home
            </Link>

            <div className="max-w-6xl mx-auto space-y-8 pt-8 sm:pt-4">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div>
                        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-600/40 bg-indigo-900/40 px-4 py-2 text-sm font-semibold uppercase tracking-wide text-indigo-100 mb-4">
                            <BarChart3 size={16} /> Progress Dashboard
                        </div>
                        <h1 className="text-4xl font-bold bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
                            Interview Performance
                        </h1>
                        <p className="text-slate-400 mt-2">
                            Welcome back, <span className="text-indigo-400 font-semibold">{userName}</span>. Track your performance insights and detailed evaluations.
                        </p>
                    </div>

                    {/* Start New Interview - opens dialog directly */}
                    <ResumeUploadDialog
                        trigger={
                            <button className="cursor-pointer inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-900/30 active:scale-98 transition text-sm">
                                <PlusCircle size={18} /> Start New Interview
                            </button>
                        }
                    />
                </div>

                {/* Stats Overview */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card className="flex flex-col p-6 bg-gradient-to-br from-indigo-900/40 to-slate-900/40 border-indigo-500/20 justify-between">
                        <div>
                            <div className="flex items-center gap-2 text-slate-400 mb-2">
                                <Target size={18} />
                                <span className="text-xs font-semibold uppercase tracking-wider">Average Score</span>
                            </div>
                            <span className="text-5xl font-bold text-white">
                                {avgScore}
                                <span className="text-2xl text-slate-500">/10</span>
                            </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-white/5">
                            {completedInterviews.length > 0
                                ? `Across ${completedInterviews.length} evaluated session${completedInterviews.length === 1 ? '' : 's'}`
                                : "Complete your first interview to see your rating!"}
                        </p>
                    </Card>

                    <Card className="flex flex-col p-6 justify-between">
                        <div>
                            <div className="flex items-center gap-2 text-slate-400 mb-2">
                                <TrendingUp size={18} className="text-emerald-400" />
                                <span className="text-xs font-semibold uppercase tracking-wider">Total Completed</span>
                            </div>
                            <span className="text-5xl font-bold text-slate-200">{completedInterviews.length}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-white/5">
                            {completedInterviews.length > 0 && interviews.length > 0
                                ? `${Math.round((completedInterviews.length / interviews.length) * 100)}% completed session rate`
                                : "Evaluated sessions with AI breakdown"}
                        </p>
                    </Card>

                    <Card className="flex flex-col p-6 justify-between">
                        <div>
                            <div className="flex items-center gap-2 text-slate-400 mb-2">
                                <Clock size={18} className="text-indigo-400" />
                                <span className="text-xs font-semibold uppercase tracking-wider">Total Sessions</span>
                            </div>
                            <span className="text-5xl font-bold text-slate-200">{interviews.length}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-3 pt-3 border-t border-white/5">
                            {interviews.length > 0
                                ? "All scheduled & completed attempts"
                                : "Ready whenever you are to practice"}
                        </p>
                    </Card>
                </div>

                {/* Interview History Table Card */}
                <Card className="p-0 overflow-hidden">
                    {/* Header + Filter Tabs */}
                    <div className="p-5 sm:p-6 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <h3 className="text-lg font-bold flex items-center gap-2 text-white">
                                <Calendar className="text-indigo-400" size={18} /> Interview History
                            </h3>
                            <p className="text-xs text-slate-400 mt-0.5">Click any row to open the complete report</p>
                        </div>

                        {/* Filter Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white/[0.03] rounded-xl border border-white/10">
                            {[
                                { id: "all", label: "All", count: interviews.length },
                                { id: "evaluated", label: "Evaluated", count: interviews.filter(i => i.status === "evaluated").length },
                                { id: "processing", label: "In Progress", count: interviews.filter(i => i.status === "processing").length },
                                { id: "scheduled", label: "Scheduled", count: interviews.filter(i => i.status === "scheduled").length },
                            ].map((tab) => {
                                const active = filter === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setFilter(tab.id as any)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer ${
                                            active
                                                ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30 font-semibold"
                                                : "text-slate-400 hover:text-white hover:bg-white/5"
                                        }`}
                                    >
                                        <span>{tab.label}</span>
                                        <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                                            active ? "bg-white/20 text-white font-bold" : "bg-white/5 text-slate-400"
                                        }`}>
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Table / Empty State */}
                    {interviews.length === 0 ? (
                        /* Full Empty State */
                        <div className="py-16 px-6 text-center flex flex-col items-center justify-center max-w-md mx-auto space-y-4">
                            <div className="w-16 h-16 rounded-2xl bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center">
                                <Sparkles size={28} />
                            </div>
                            <div>
                                <h4 className="text-lg font-bold text-white">No Interviews Yet</h4>
                                <p className="text-slate-400 text-sm mt-1 leading-relaxed">
                                    Ready to sharpen your interview skills? Set up a voice session and get detailed feedback in minutes.
                                </p>
                            </div>
                            <ResumeUploadDialog
                                trigger={
                                    <button className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-900/30 transition">
                                        <PlusCircle size={16} /> Start Your First Interview
                                    </button>
                                }
                            />
                        </div>
                    ) : filteredInterviews.length === 0 ? (
                        /* Filtered Empty State */
                        <div className="py-12 px-4 text-center text-slate-400">
                            <p className="text-sm">No interviews found under the "{filter}" filter.</p>
                            <button
                                onClick={() => setFilter("all")}
                                className="mt-2 text-xs text-indigo-400 hover:underline cursor-pointer font-medium"
                            >
                                View all interviews ({interviews.length})
                            </button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-900/50 border-b border-white/10 text-xs text-slate-400 uppercase tracking-wider font-semibold">
                                        <th className="p-4">Date</th>
                                        <th className="p-4">Target Role</th>
                                        <th className="p-4">Type</th>
                                        <th className="p-4">Status</th>
                                        <th className="p-4 text-center">Score</th>
                                        <th className="p-4 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {filteredInterviews.map((interview: any) => (
                                        <tr
                                            key={interview.id}
                                            onClick={() => handleRowClick(interview)}
                                            className="hover:bg-white/[0.06] transition-all cursor-pointer group"
                                            title="Click to view full evaluation"
                                        >
                                            <td className="p-4 text-slate-300 whitespace-nowrap text-sm">
                                                {new Date(interview.created_at).toLocaleDateString(undefined, {
                                                    month: "short",
                                                    day: "numeric",
                                                    year: "numeric"
                                                })}
                                            </td>
                                            <td className="p-4">
                                                <div className="text-slate-100 group-hover:text-indigo-300 transition-colors font-semibold text-sm">
                                                    {interview.role || "Software Engineer"}
                                                </div>
                                                {interview.company_name && (
                                                    <div className="text-xs text-slate-400 mt-0.5">
                                                        {interview.company_name}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-4 text-slate-300 text-sm">
                                                <span className="text-xs px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-slate-300 font-medium">
                                                    {interview.interview_type || "Technical"}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                                                    interview.status === 'evaluated' ? 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30' :
                                                    interview.status === 'processing' ? 'bg-yellow-500/15 text-yellow-400 ring-1 ring-yellow-500/30' :
                                                    interview.status === 'completed' ? 'bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/30' :
                                                    'bg-slate-500/15 text-slate-300 ring-1 ring-slate-500/30'
                                                }`}>
                                                    {interview.status === 'evaluated' ? 'Evaluated' :
                                                     interview.status === 'processing' ? 'In Progress' :
                                                     interview.status === 'scheduled' ? 'Scheduled' : interview.status}
                                                </span>
                                            </td>
                                            <td className="p-4 text-center">
                                                {interview.overall_score && Number(interview.overall_score) > 0 ? (
                                                    <span className="font-bold text-indigo-400 text-sm">
                                                        {Number(interview.overall_score).toFixed(1)}
                                                        <span className="text-xs text-slate-500">/10</span>
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-600 text-sm">-</span>
                                                )}
                                            </td>
                                            <td className="p-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    {interview.status === 'evaluated' ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-indigo-600/30 text-indigo-300 ring-1 ring-indigo-500/40 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-sm">
                                                            <FileText size={13} /> View Report <ChevronRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                                                        </span>
                                                    ) : interview.status === 'scheduled' ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-800/80 text-slate-300 ring-1 ring-white/10 group-hover:bg-slate-700 group-hover:text-white transition-all">
                                                            Start <ChevronRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                                                        </span>
                                                    ) : interview.status === 'processing' ? (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl bg-yellow-500/15 text-yellow-400 ring-1 ring-yellow-500/25">
                                                            <Loader2 size={12} className="animate-spin" /> Processing
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-800/80 text-slate-400 ring-1 ring-white/5 group-hover:bg-slate-700 group-hover:text-slate-200 transition-all">
                                                            Details <ChevronRight size={14} />
                                                        </span>
                                                    )}

                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleDeleteClick(e, interview)}
                                                        className="p-1.5 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/10 active:scale-95 transition-all ring-1 ring-transparent hover:ring-red-500/20 cursor-pointer"
                                                        title="Delete interview"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Card>
            </div>

            {/* Delete Confirmation Modal */}
            {interviewToDelete && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200"
                    onClick={() => !deleting && setInterviewToDelete(null)}
                >
                    <div
                        className="w-full max-w-md rounded-3xl bg-slate-900 border border-white/10 p-6 shadow-2xl space-y-4"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-3 text-red-400">
                            <div className="p-3 rounded-2xl bg-red-500/10 ring-1 ring-red-500/20">
                                <Trash2 size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-white">Delete Interview Record</h3>
                                <p className="text-xs text-slate-400">This action cannot be undone.</p>
                            </div>
                        </div>

                        <p className="text-sm text-slate-300">
                            Are you sure you want to permanently delete the interview for{" "}
                            <span className="font-semibold text-white">
                                {interviewToDelete.role}
                            </span>
                            ? All associated evaluation reports and transcripts will be removed.
                        </p>

                        <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setInterviewToDelete(null)}
                                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/10 transition disabled:opacity-50 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleConfirmDelete}
                                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold bg-red-600 text-white hover:bg-red-500 active:scale-95 transition shadow-lg shadow-red-900/30 disabled:opacity-50 cursor-pointer"
                            >
                                {deleting ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" /> Deleting...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 size={16} /> Delete Record
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
