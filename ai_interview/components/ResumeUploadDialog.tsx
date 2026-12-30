"use client";

import { useRef, useState, useEffect, DragEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Upload, FileText, X, Loader2, Sparkles, CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

type Props = {
  trigger: React.ReactNode;
};

const INTERVIEW_TYPES = [
  { id: "Technical", label: "Technical", desc: "Coding & Architecture" },
  { id: "Behavioural", label: "Behavioural", desc: "STAR & Leadership" },
  { id: "HR", label: "HR", desc: "Culture & Experience" },
  { id: "Mixed", label: "Mixed", desc: "Comprehensive Eval" },
];

export default function ResumeUploadDialog({ trigger }: Props) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [interviewType, setInterviewType] = useState<string>("Technical");
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parsedResume, setParsedResume] = useState<string>("");
  const [isAutoFilled, setIsAutoFilled] = useState(false);

  // Auto-populate user name & email from Supabase auth session
  const populateFromSession = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const fullName =
          session.user.user_metadata?.full_name ||
          session.user.user_metadata?.name ||
          "";
        if (fullName && !name) {
          setName(fullName);
          setIsAutoFilled(true);
        }
        if (session.user.email && !email) {
          setEmail(session.user.email);
          setIsAutoFilled(true);
        }
      }
    } catch (err) {
      console.warn("Failed to retrieve session for dialog auto-population:", err);
    }
  };

  useEffect(() => {
    if (open) {
      populateFromSession();
    }
  }, [open]);

  const parseFile = async (f: File) => {
    try {
      setParsing(true);
      toast.info("Parsing resume...");
      const res = await api.parseResume(f);
      if (res.success) {
        setParsedResume(JSON.stringify(res.parsed_data));

        // Auto-fill extracted info if currently empty
        if (res.parsed_data?.personal_info?.name && !name) {
          setName(res.parsed_data.personal_info.name);
        }
        if (res.parsed_data?.personal_info?.email && !email) {
          setEmail(res.parsed_data.personal_info.email);
        }
        if (res.parsed_data?.target_role && !role) {
          setRole(res.parsed_data.target_role);
        }

        toast.success("Resume parsed successfully!");
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to parse resume");
    } finally {
      setParsing(false);
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) {
      setFile(f);
      parseFile(f);
    }
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(true);
  };

  const onDragLeave = () => setDragging(false);

  const onBrowseClick = () => fileInputRef.current?.click();

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    if (f) {
      setFile(f);
      parseFile(f);
    } else {
      setFile(null);
    }
  };

  const reset = () => {
    setFile(null);
    setParsedResume("");
    setRole("");
    setCompany("");
    setInterviewType("Technical");
    setLoading(false);
  };

  const onContinue = async () => {
    if (loading || parsing) return;

    if (!role.trim()) {
      toast.error("Please enter a target role to tailor your interview questions");
      return;
    }

    try {
      setLoading(true);

      const resumeText = parsedResume || (file ? `Resume for ${file.name}` : "");

      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id || null;

      const response = await api.scheduleInterview({
        candidateName: name.trim() || "Candidate",
        candidateEmail: email.trim() || session?.user?.email || "candidate@example.com",
        role: role.trim(),
        companyName: company.trim() || "Target Company",
        resume: resumeText,
        userId: userId,
        interviewType: interviewType,
      });

      if (response.success && response.interviewId) {
        toast.success("Interview scheduled! Redirecting...");
        setOpen(false);
        router.push(`/interview/${response.interviewId}`);
      } else {
        toast.error("Failed to schedule interview");
        setLoading(false);
      }
    } catch (error: any) {
      toast.error(error.message || "Something went wrong");
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-xl font-sans bg-slate-950/95 backdrop-blur-2xl border border-white/10 text-zinc-100 shadow-2xl rounded-2xl p-6">
        <DialogHeader className="space-y-1.5 pb-2 border-b border-white/10">
          <DialogTitle className="text-xl font-bold flex items-center gap-2 text-white">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            Set Up Your Interview
          </DialogTitle>
          <DialogDescription className="text-slate-400 text-xs">
            Choose your interview type and target role. Uploading a resume is optional but helps customize question depth.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-3">
          {/* 1. Interview Type Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Interview Type
              </Label>
              <span className="text-[11px] text-indigo-400 font-medium">
                {interviewType} Session
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {INTERVIEW_TYPES.map((type) => {
                const selected = interviewType === type.id;
                return (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setInterviewType(type.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all relative flex flex-col justify-between ${
                      selected
                        ? "bg-indigo-600/25 border-indigo-500 shadow-sm shadow-indigo-600/20 ring-1 ring-indigo-500/50"
                        : "bg-white/[0.03] border-white/10 hover:border-white/20 hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span className={`text-xs font-semibold ${selected ? "text-white" : "text-slate-300"}`}>
                        {type.label}
                      </span>
                      {selected && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />}
                    </div>
                    <span className="text-[10px] text-slate-400 leading-tight">
                      {type.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Target Role & Company */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="role" className="text-xs font-semibold text-slate-300">
                Target Role <span className="text-rose-400">*</span>
              </Label>
              <Input
                id="role"
                placeholder="e.g. Senior Frontend Engineer"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="bg-white/[0.04] border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-indigo-500 rounded-xl text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="company" className="text-xs font-semibold text-slate-300">
                Company <span className="text-xs text-slate-500 font-normal">(Optional)</span>
              </Label>
              <Input
                id="company"
                placeholder="e.g. Google, Stripe, Startup"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="bg-white/[0.04] border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-indigo-500 rounded-xl text-sm"
              />
            </div>
          </div>

          {/* 3. Candidate Name & Email (Auto-populated from account) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="name" className="text-xs font-semibold text-slate-300">
                  Full Name
                </Label>
                {isAutoFilled && (
                  <span className="text-[10px] text-indigo-400">Account prefilled</span>
                )}
              </div>
              <Input
                id="name"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-white/[0.04] border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-indigo-500 rounded-xl text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-slate-300">
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="your.email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-white/[0.04] border-white/10 text-white placeholder:text-slate-500 focus-visible:ring-indigo-500 rounded-xl text-sm"
              />
            </div>
          </div>

          {/* 4. Resume Upload (Optional) */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Upload Resume
              </Label>
              <span className="text-[11px] text-slate-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/10 font-normal">
                Optional
              </span>
            </div>

            <div
              onDrop={onDrop}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onClick={onBrowseClick}
              role="button"
              tabIndex={0}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-all ${
                dragging
                  ? "border-indigo-500 bg-indigo-500/10"
                  : file
                  ? "border-indigo-500/50 bg-indigo-950/20"
                  : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]"
              }`}
            >
              {parsing ? (
                <div className="flex items-center gap-2 py-1 text-indigo-400 text-xs">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Parsing resume with AI...</span>
                </div>
              ) : file ? (
                <div className="flex items-center justify-between w-full px-2">
                  <div className="flex items-center gap-2.5 text-left">
                    <div className="p-2 rounded-lg bg-indigo-600/20 text-indigo-400">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-white truncate max-w-[280px]">
                        {file.name}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {(file.size / 1024 / 1024).toFixed(2)} MB • Ready
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                      setParsedResume("");
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="h-5 w-5 mb-1 text-slate-400 opacity-90" />
                  <p className="text-xs text-slate-300 font-medium">
                    Drop PDF resume here or <span className="text-indigo-400 underline">browse</span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    We will extract your skills to generate personalized interview questions
                  </p>
                </>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                onChange={onFileChange}
                className="hidden"
              />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-white/10">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              onClick={reset}
              disabled={loading}
              className="text-slate-300 border-white/10 hover:bg-white/5 hover:text-white rounded-xl text-xs h-9"
            >
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/20 rounded-xl text-xs h-9 px-5 transition-all"
            onClick={onContinue}
            disabled={loading || parsing}
          >
            {loading ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Scheduling Session...
              </>
            ) : parsing ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Reading Resume...
              </>
            ) : (
              "Start Interview"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
