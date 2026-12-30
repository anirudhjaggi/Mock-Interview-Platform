
"use client";

import React, { useEffect, useState } from 'react'
import Image from "next/image";
import { Button } from "@/components/ui/button";
import InterviewCard from '@/components/InterviewCard';
import { supabase } from '@/lib/supabase';
import ResumeUploadDialog from '@/components/ResumeUploadDialog';
import { Loader2, ChevronRight, Mic2 } from 'lucide-react';
import Link from 'next/link';

export default function Home() {
  const [interviews, setInterviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadInterviews() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user;
        if (!user) {
          setInterviews([]);
          setLoading(false);
          return;
        }

        const { data, error } = await supabase
          .from("interview_summaries")
          .select("*")
          .or(`created_by.eq.${user.id},candidate_email.eq.${user.email}`)
          .order("created_at", { ascending: false });

        if (error) {
          console.error("Error loading interviews:", error);
        } else {
          setInterviews(data || []);
        }
      } catch (err) {
        console.error("Failed to fetch interviews", err);
      } finally {
        setLoading(false);
      }
    }

    loadInterviews();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      loadInterviews();
    });

    return () => subscription.unsubscribe();
  }, []);

  // Show only the 4 most recent interviews
  const recentInterviews = interviews.slice(0, 4);

  return (
    <>
      {/* ── Hero / CTA ── */}
      <section className="card-cta">
        <div className="flex flex-col gap-5 max-w-lg">
          <h2>Your Smartest Interview Coach — Anytime, Anywhere.</h2>

          {/* 1a: sub-copy */}
          <p className="text-lg">
            AI-powered voice interviews, evaluated in seconds. Practice real
            questions &amp; get instant, detailed feedback reports.
          </p>

          {/* 1a: stats chip */}
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/40 bg-indigo-900/30 px-4 py-1.5 text-sm font-medium text-indigo-200">
              <Mic2 size={14} className="text-indigo-400" />
              1,200+ interviews conducted
            </span>
          </div>

          <ResumeUploadDialog trigger={
            <Button className="btn-primary max-sm:w-full">
              Start an Interview
            </Button>
          } />
        </div>

        <Image
          src="/Chatlayer-removebg-preview.png"
          alt="Interview Illustration"
          width={300}
          height={300}
          className="max-sm:hidden"
        />
      </section>

      {/* ── Your Interviews (recent activity feed) ── */}
      <section className="flex flex-col gap-6 mt-8">
        {/* Section header */}
        <div className="flex items-center justify-between">
          <div>
            <h2>Your Interviews</h2>
            <p className="text-sm text-slate-400 mt-1">
              Your 4 most recent sessions — pick up where you left off or review your reports.
            </p>
          </div>
          {interviews.length > 0 && (
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              View All <ChevronRight size={15} />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 w-full">
          {loading ? (
            <div className="col-span-2 lg:col-span-4 flex w-full justify-center py-10">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            </div>
          ) : recentInterviews.length === 0 ? (
            /* Empty state */
            <div className="col-span-2 lg:col-span-4 w-full rounded-2xl border border-dashed border-white/10 bg-white/[0.02] py-14 px-6 flex flex-col items-center justify-center gap-4 text-center">
              <span className="text-4xl">🎙</span>
              <p className="text-slate-300 font-medium">No interviews yet</p>
              <p className="text-sm text-slate-500 max-w-sm">
                Start your first AI-powered mock interview above and your session history will appear here.
              </p>
              <ResumeUploadDialog trigger={
                <Button className="btn-primary mt-2">
                  Start Your First Interview
                </Button>
              } />
            </div>
          ) : (
            recentInterviews.map((interview) => (
              <InterviewCard
                key={interview.id}
                interviewid={interview.id}
                userId={interview.created_by}
                role={interview.role}
                type={interview.interview_type}
                techstack={[interview.role]}
                createdAt={interview.created_at}
                status={interview.status}
                score={interview.overall_score}
              />
            ))
          )}
        </div>

        {/* Mobile "View All" link */}
        {interviews.length > 0 && (
          <div className="sm:hidden flex justify-center">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
            >
              View all {interviews.length} interviews <ChevronRight size={15} />
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
