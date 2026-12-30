"use client";

import React, { useEffect, useState, useRef, use } from "react";
import {
    Mic,
    PhoneOff,
    Timer as TimerIcon,
    MessageSquare,
    Sparkles,
    Loader2,
    ArrowLeft,
    AlertTriangle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { UltravoxSession, UltravoxSessionStatus } from "ultravox-client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

// --- UI Components ---

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
    children: React.ReactNode;
};

function PrimaryButton({ children, className = "", ...props }: BtnProps) {
    return (
        <button
            className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 font-semibold text-white shadow-lg shadow-indigo-900/30 hover:bg-indigo-500 active:scale-[.98] transition cursor-pointer ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

function DangerButton({ children, className = "", ...props }: BtnProps) {
    return (
        <button
            className={`cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600/90 hover:bg-rose-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-rose-900/20 active:scale-[.98] transition ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

function Card({
    children,
    className = "",
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div
            className={`rounded-3xl bg-gradient-to-b from-slate-800/70 to-slate-900/70 p-6 lg:p-8 ring-1 ring-white/10 shadow-xl ${className}`}
        >
            {children}
        </div>
    );
}

function useStopwatch(running = false) {
    const [seconds, setSeconds] = useState(0);
    useEffect(() => {
        if (!running) return;
        const id = setInterval(() => setSeconds((s) => s + 1), 1000);
        return () => clearInterval(id);
    }, [running]);
    const hh = String(Math.floor(seconds / 3600)).padStart(2, "0");
    const mm = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
    const ss = String(seconds % 60).padStart(2, "0");
    return { label: `${hh}:${mm}:${ss}` };
}

export default function InterviewPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const router = useRouter();
    const [status, setStatus] = useState<UltravoxSessionStatus | "disconnected" | "connecting" | "processing">("disconnected");
    const [interview, setInterview] = useState<any>(null);
    const [transcripts, setTranscripts] = useState<any[]>([]);
    const [showLeaveModal, setShowLeaveModal] = useState(false);
    const sessionRef = useRef<UltravoxSession | null>(null);
    const isProcessingRef = useRef(false);
    const [isMicMuted, setIsMicMuted] = useState(false);

    // Only run stopwatch when call is actively live
    const isCallActive = status === "speaking" || status === "listening" || status === "thinking";
    const { label: elapsed } = useStopwatch(isCallActive);

    useEffect(() => {
        // Fetch interview details
        api.getInterview(id).then((data) => {
            if (data.interview?.status === "evaluated") {
                router.push(`/interview/${id}/feedback`);
                return;
            }
            setInterview(data.interview);
            // Pre-fill transcripts if any
            if (data.transcripts) {
                setTranscripts(data.transcripts.map((t: any) => ({
                    role: t.speaker === 'user' ? 'user' : 'agent',
                    text: t.transcript
                })));
            }
        }).catch(console.error);

        return () => {
            if (sessionRef.current) {
                sessionRef.current.leaveCall();
            }
        };
    }, [id, router]);

    // Polling fallback to ensure transcripts are always updated from session state
    useEffect(() => {
        if (status === "disconnected" || !sessionRef.current) return;

        const interval = setInterval(() => {
            if (sessionRef.current?.transcripts) {
                setTranscripts([...sessionRef.current.transcripts]);
            }
        }, 1500);

        return () => clearInterval(interval);
    }, [status]);

    // Polling for processing completion
    useEffect(() => {
        if (status !== "processing") return;

        const interval = setInterval(async () => {
            try {
                const data = await api.getInterview(id);
                const interviewStatus = data.interview?.status;

                if (interviewStatus === "evaluated") {
                    clearInterval(interval);
                    router.push(`/interview/${id}/feedback`);
                } else if (interviewStatus === "completed") {
                    clearInterval(interval);
                    toast.error("Evaluation could not be generated. The transcript may be empty or too short.");
                    setStatus("disconnected");
                    isProcessingRef.current = false;
                }
            } catch (err) {
                console.error("Error polling interview status:", err);
            }
        }, 3000);

        return () => clearInterval(interval);
    }, [status, id, router]);

    const startCall = async () => {
        if (!interview) return;
        setStatus("connecting");

        try {
            // 1. Get join URL from backend
            const response = await api.startVoiceSession({
                interviewId: interview.id,
                candidateName: interview.candidate_name,
                interviewType: interview.interview_type,
                resume: interview.resume
            });

            if (!response.joinUrl) {
                throw new Error("No join URL returned");
            }

            // 2. Initialize Ultravox Session
            const session = new UltravoxSession();
            sessionRef.current = session;

            // 3. Setup listeners
            session.addEventListener("status", () => {
                console.log("[Ultravox] Session status:", session.status);
                if (isProcessingRef.current) return;
                setStatus(session.status);
                if (session.transcripts) {
                    setTranscripts([...session.transcripts]);
                }
            });

            session.addEventListener("transcript", (event: any) => {
                const transcriptData = event.detail || event;
                console.log("[Ultravox] Transcript event received:", transcriptData);

                if (session.transcripts) {
                    setTranscripts([...session.transcripts]);
                }
            });

            session.addEventListener("error", (event: any) => {
                const errorData = (event as any).detail || event;
                console.error("[Ultravox] Session error:", errorData);
                toast.error("Connection error");
                setStatus("disconnected");
            });

            // 4. Join Call
            await session.joinCall(response.joinUrl);
            
            try {
                session.unmuteMic();
            } catch (e) {
                console.error("Could not unmute mic:", e);
            }
            setIsMicMuted(session.isMicMuted);

            toast.success("Connected to AI Interviewer");

        } catch (error: any) {
            console.error("Failed to start call:", error);
            toast.error("Failed to start call: " + error.message);
            setStatus("disconnected");
        }
    };

    const endCall = async () => {
        console.log("End Call button clicked");
        toast.info("Ending call and starting evaluation...");
        isProcessingRef.current = true;
        setStatus("processing");
        
        try {
            await api.stopInterview(Number(id));
        } catch (e) {
            console.error("Error stopping interview:", e);
            toast.error("Failed to process interview. Backend error.");
            isProcessingRef.current = false;
            setStatus("disconnected");
            return;
        }

        try {
            if (sessionRef.current) {
                sessionRef.current.leaveCall();
            }
        } catch (e) {
            console.error("Error leaving call:", e);
        }
    };

    const handleGoHomeClick = () => {
        if (status !== "disconnected" && status !== "processing") {
            setShowLeaveModal(true);
        } else {
            router.push("/");
        }
    };

    const confirmLeaveSession = () => {
        setShowLeaveModal(false);
        if (sessionRef.current) {
            try {
                sessionRef.current.leaveCall();
            } catch (e) {
                console.error("Error leaving call:", e);
            }
        }
        router.push("/");
    };

    if (!interview) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white relative">
                <button
                    onClick={() => router.push("/")}
                    className="fixed top-5 left-5 z-50 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-sm font-medium text-slate-300 backdrop-blur-md shadow-lg hover:bg-white/10 hover:text-white transition-all duration-200 group cursor-pointer"
                >
                    <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
                    Home
                </button>
                <Loader2 className="animate-spin h-8 w-8 text-indigo-500" />
            </div>
        );
    }

    const aiMessages = transcripts
        .filter(t => {
            const s = (t.role || t.speaker || "").toLowerCase();
            return s === 'agent' || s === 'assistant' || s === 'ai';
        })
        .map(t => t.text || t.transcript || "");

    const userMessages = transcripts
        .filter(t => {
            const s = (t.role || t.speaker || "").toLowerCase();
            return s === 'user' || s === 'candidate';
        })
        .map(t => t.text || t.transcript || "");
    const lastAiMessage = aiMessages[aiMessages.length - 1] || "Hello! I'm your AI interviewer.";

    const agentDisplayName = !interview.agent_name || interview.agent_name === "Alex"
        ? "AI Interviewer"
        : interview.agent_name;

    return (
        <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100">
            {/* Styled Leave Confirmation Modal */}
            {showLeaveModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150">
                    <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-white/10 p-6 shadow-2xl space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-semibold text-white">Leave Active Interview?</h3>
                                <p className="text-xs text-slate-400">Your session is currently in progress.</p>
                            </div>
                        </div>
                        <p className="text-sm text-slate-300 leading-relaxed">
                            Leaving now will disconnect your live call. Are you sure you want to exit and return to the home page?
                        </p>
                        <div className="flex items-center justify-end gap-2.5 pt-2">
                            <Button
                                variant="outline"
                                onClick={() => setShowLeaveModal(false)}
                                className="border-white/10 hover:bg-white/5 text-slate-300 rounded-xl text-xs h-9"
                            >
                                Stay in Call
                            </Button>
                            <Button
                                onClick={confirmLeaveSession}
                                className="bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs h-9 font-medium"
                            >
                                Leave Session
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Fullscreen Processing / Evaluation Overlay */}
            {status === "processing" && (
                <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-2xl flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-300">
                    <div className="relative mb-6">
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-2xl shadow-indigo-500/40">
                            <Sparkles className="w-10 h-10 text-white animate-pulse" />
                        </div>
                        <div className="absolute -inset-2 rounded-2xl border border-indigo-500/30 animate-ping opacity-25" />
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">
                        Evaluating Your Interview...
                    </h2>
                    <p className="text-slate-400 text-sm max-w-md leading-relaxed mb-6">
                        Our multi-agent AI system is synthesizing your responses, evaluating technical depth, and preparing your feedback report.
                    </p>
                    <div className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-xs text-indigo-300">
                        <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                        <span>Generating feedback report</span>
                    </div>
                </div>
            )}

            {/* Floating back button */}
            <button
                onClick={handleGoHomeClick}
                className="fixed top-5 left-5 z-40 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-sm font-medium text-slate-300 backdrop-blur-md shadow-lg hover:bg-white/10 hover:text-white transition-all duration-200 group cursor-pointer"
            >
                <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
                Home
            </button>

            {/* Top strip */}
            <header className="sticky top-0 z-10 border-b border-white/10 bg-black/40 backdrop-blur-sm">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 pl-28 2xl:pl-4">
                    <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-indigo-600/80 ring-1 ring-white/20">
                            <Sparkles size={18} />
                        </span>

                        <div className="flex flex-col leading-tight">
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-600/40 bg-indigo-900/40 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-100">
                                    {interview.interview_type || "Technical"} Interview
                                </div>
                                <div className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1.5 text-xs text-slate-300 ring-1 ring-white/10 capitalize">
                                    {status === "disconnected" ? "Not Started" : status}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 text-sm">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 text-xs text-slate-300 ring-1 ring-white/10">
                            <TimerIcon size={13} className="text-slate-400" /> {elapsed}
                        </span>

                        {/* End Call button is only displayed when an active call is established */}
                        {status !== "disconnected" && status !== "processing" && (
                            <DangerButton onClick={endCall}>
                                <PhoneOff size={15} /> End Call
                            </DangerButton>
                        )}
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="mx-auto grid max-w-6xl grid-cols-1 gap-1 px-4 py-6 lg:grid-cols-2">

                {/* AI panel */}
                <Card className="relative overflow-hidden min-h-[380px] p-4 scale-[0.95] lg:scale-[0.9]">
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-900/20 to-purple-900/20 z-0 pointer-events-none" />
                    <div className="relative z-20 flex flex-col justify-between h-full">
                        {/* Header */}
                        <div className="flex items-center justify-between">
                            <div className="text-base font-semibold text-slate-100 drop-shadow">
                                {agentDisplayName === "AI Interviewer" ? "AI Interviewer" : `AI Interviewer (${agentDisplayName})`}
                            </div>
                            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-600/40 bg-indigo-900/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-100 ring-1 ring-white/10">
                                AI
                            </div>
                        </div>

                        {/* Message box */}
                        <div className="flex flex-col items-center w-full mt-auto">
                            <div className="h-40 w-full overflow-y-auto rounded-2xl bg-black/55 p-4 ring-1 ring-white/10 backdrop-blur-sm scrollbar-thin scrollbar-thumb-indigo-600/50">
                                {aiMessages.length === 0 ? (
                                    <p className="text-slate-400 italic">Waiting for connection...</p>
                                ) : (
                                    aiMessages.map((msg, i) => (
                                        <p key={i} className="mb-2 text-slate-200 last:text-white last:font-medium">{msg}</p>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Candidate panel */}
                <Card className="relative overflow-hidden min-h-[380px] p-4 scale-[0.95] lg:scale-[0.9]">
                    <div className="absolute inset-0 bg-gradient-to-bl from-slate-800/20 to-black z-0 pointer-events-none" />
                    <div className="relative z-20 flex flex-col justify-between h-full">
                        {/* Header */}
                        <div className="flex items-center justify-between">
                            <div className="text-base font-semibold text-slate-100 drop-shadow">
                                You ({interview.candidate_name || "Candidate"})
                            </div>
                            <div className="inline-flex items-center gap-2 rounded-full border border-slate-600/40 bg-black/60 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-100 ring-1 ring-white/10 backdrop-blur-[1px]">
                                Candidate
                            </div>
                        </div>

                        {/* Message box */}
                        <div className="flex flex-col items-center w-full mt-auto">
                            <div className="h-40 w-full overflow-y-auto rounded-2xl bg-black/55 p-4 ring-1 ring-white/10 backdrop-blur-sm scrollbar-thin scrollbar-thumb-slate-600/50">
                                {userMessages.length === 0 ? (
                                    <p className="text-slate-400 italic">Your spoken responses will appear here...</p>
                                ) : (
                                    userMessages.map((msg, i) => (
                                        <p key={i} className="mb-2 text-slate-200 last:text-white">{msg}</p>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Question + controls */}
                <div className="lg:col-span-2">
                    <Card className="p-4 md:p-5">
                        <div className="flex items-center gap-2 text-slate-200/90">
                            <MessageSquare size={16} />
                            <span className="text-sm">Latest from AI</span>
                        </div>

                        <div className="mt-2 rounded-2xl bg-black/30 px-4 py-3 text-base font-medium ring-1 ring-white/10 min-h-[60px]">
                            {lastAiMessage}
                        </div>

                        {/* Controls */}
                        <div className="mt-6 flex flex-col items-center justify-center gap-4">
                            {status === "disconnected" ? (
                                <PrimaryButton onClick={startCall} className="px-8 py-4 text-base">
                                    <Mic className="mr-2" /> Start Interview
                                </PrimaryButton>
                            ) : status === "connecting" ? (
                                <div className="flex flex-col items-center gap-2 py-2">
                                    <Loader2 className="animate-spin h-7 w-7 text-indigo-500" />
                                    <p className="text-zinc-400 text-sm">Connecting to session...</p>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-2">
                                    <button 
                                        onClick={() => {
                                            if (sessionRef.current) {
                                                sessionRef.current.toggleMicMute();
                                                setIsMicMuted(sessionRef.current.isMicMuted);
                                            }
                                        }}
                                        className={`cursor-pointer rounded-full p-4 transition-all ${
                                            isMicMuted 
                                                ? 'bg-zinc-800 ring-1 ring-white/10' 
                                                : status === 'listening' 
                                                    ? 'bg-red-500/20 animate-pulse ring-1 ring-red-500/50' 
                                                    : 'bg-indigo-600 shadow-lg shadow-indigo-600/30'
                                        }`}
                                    >
                                        {isMicMuted ? (
                                            <div className="relative">
                                                <Mic className="h-8 w-8 text-zinc-500" />
                                                <div className="absolute inset-0 flex items-center justify-center">
                                                    <div className="h-0.5 w-10 rotate-45 bg-zinc-500" />
                                                </div>
                                            </div>
                                        ) : (
                                            <Mic className={`h-8 w-8 ${status === 'listening' ? 'text-red-400' : 'text-white'}`} />
                                        )}
                                    </button>
                                    <p className="text-zinc-400 text-xs capitalize">
                                        {isMicMuted ? "Microphone Muted" : `${status}...`}
                                    </p>
                                </div>
                            )}
                        </div>
                    </Card>
                </div>
            </main>
        </div>
    );
}
