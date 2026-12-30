"use client";

import { useEffect, useState } from "react";
import Link from 'next/link';
import Image from 'next/image';
import { Button } from "@/components/ui/button";
import ResumeUploadDialog from '@/components/ResumeUploadDialog';
import { supabase } from "@/lib/supabase";
import { User } from "@supabase/supabase-js";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { Plus, Menu, X, LayoutDashboard, LogOut } from "lucide-react";

const Navbar = () => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const router = useRouter();
    const pathname = usePathname();

    const isHome = pathname === "/";
    const isDashboard = pathname === "/dashboard" || pathname?.startsWith("/dashboard");

    useEffect(() => {
        const getSession = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            setUser(session?.user ?? null);
            setIsLoading(false);
        };

        getSession();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null);
        });

        return () => subscription.unsubscribe();
    }, []);

    // Close mobile menu on route change
    useEffect(() => {
        setMobileMenuOpen(false);
    }, [pathname]);

    const handleSignOut = async () => {
        try {
            await supabase.auth.signOut();
            toast.success("Signed out successfully");
            router.refresh();
        } catch (error) {
            toast.error("Failed to sign out");
        }
    };

    return (
        <nav className="fixed inset-x-0 top-0 z-50 bg-black/80 backdrop-blur-xl border-b border-white/10 px-6 sm:px-8 py-3.5 shadow-md">
            <div className="max-w-7xl mx-auto flex items-center justify-between">
                {/* Brand Logo */}
                <Link href='/' className='flex items-center gap-2.5 transition-opacity hover:opacity-90'>
                    <Image src="/logo.svg" alt="logo" width={34} height={30} style={{ height: 'auto' }} />
                    <h2 className='text-primary-100 font-bold text-lg tracking-tight'>HireReady</h2>
                </Link>

                {/* Centre nav links (Desktop) */}
                <div className="hidden sm:flex items-center gap-1.5 bg-white/[0.04] p-1 rounded-xl border border-white/5">
                    <Link
                        href="/"
                        className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                            isHome
                                ? "text-white bg-white/15 shadow-sm font-semibold border border-white/10"
                                : "text-slate-400 hover:text-white hover:bg-white/5"
                        }`}
                    >
                        Home
                    </Link>
                    <Link
                        href="/dashboard"
                        className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                            isDashboard
                                ? "text-white bg-white/15 shadow-sm font-semibold border border-white/10"
                                : "text-slate-400 hover:text-white hover:bg-white/5"
                        }`}
                    >
                        <LayoutDashboard className="w-4 h-4 text-slate-400 group-hover:text-white" />
                        Dashboard
                    </Link>
                </div>

                {/* Desktop Right Actions */}
                <div className="hidden sm:flex items-center font-sans gap-3">
                    {isLoading ? (
                        <div className="w-24 h-9 bg-white/5 animate-pulse rounded-lg" />
                    ) : user ? (
                        <>
                            {/* + New Interview CTA (only shown for authenticated users) */}
                            <ResumeUploadDialog
                                trigger={
                                    <Button className="cursor-pointer bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-medium text-sm shadow-md shadow-indigo-600/20 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all active:scale-98">
                                        <Plus className="w-4 h-4" />
                                        <span>New Interview</span>
                                    </Button>
                                }
                            />

                            <div className="flex items-center gap-3 pl-2 border-l border-white/10">
                                <span className="text-slate-300 text-xs font-medium max-w-[130px] truncate" title={user.email || ""}>
                                    {user.user_metadata?.full_name || user.email?.split('@')[0]}
                                </span>
                                <Button
                                    onClick={handleSignOut}
                                    variant="outline"
                                    size="sm"
                                    className="text-xs text-red-400 border-red-500/30 hover:bg-red-950/40 hover:text-red-300 bg-transparent rounded-lg h-8 px-2.5"
                                >
                                    Sign Out
                                </Button>
                            </div>
                        </>
                    ) : (
                        <div className="flex items-center gap-2">
                            <Button asChild variant="ghost" size="sm" className="text-slate-300 hover:text-white hover:bg-white/10 text-sm">
                                <Link href="/sign_in">Login</Link>
                            </Button>
                            <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg px-4 shadow-sm shadow-indigo-600/20">
                                <Link href="/sign_up">Register</Link>
                            </Button>
                        </div>
                    )}
                </div>

                {/* Mobile Hamburger Toggle */}
                <div className="flex sm:hidden items-center gap-2">
                    <button
                        onClick={() => setMobileMenuOpen(prev => !prev)}
                        className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 border border-white/10 transition-all focus:outline-none"
                        aria-label="Toggle navigation menu"
                    >
                        {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                </div>
            </div>

            {/* Mobile Menu Dropdown */}
            {mobileMenuOpen && (
                <div className="sm:hidden mt-3 pt-3 pb-2 border-t border-white/10 flex flex-col gap-2.5 animate-in fade-in-50 slide-in-from-top-2 duration-150">
                    <Link
                        href="/"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                            isHome
                                ? "text-white bg-white/15 font-semibold"
                                : "text-slate-300 hover:text-white hover:bg-white/5"
                        }`}
                    >
                        Home
                    </Link>
                    <Link
                        href="/dashboard"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                            isDashboard
                                ? "text-white bg-white/15 font-semibold"
                                : "text-slate-300 hover:text-white hover:bg-white/5"
                        }`}
                    >
                        <LayoutDashboard className="w-4 h-4 text-slate-400" />
                        Dashboard
                    </Link>

                    <div className="h-px bg-white/10 my-1" />

                    {isLoading ? (
                        <div className="w-full h-9 bg-white/5 animate-pulse rounded-lg" />
                    ) : user ? (
                        <div className="flex flex-col gap-2.5 pt-1">
                            <div className="text-xs text-slate-400 px-1">
                                Signed in as <span className="text-slate-200 font-medium">{user.user_metadata?.full_name || user.email}</span>
                            </div>
                            <ResumeUploadDialog
                                trigger={
                                    <Button
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-medium flex items-center justify-center gap-2 py-2.5 rounded-xl shadow-md shadow-indigo-600/20"
                                    >
                                        <Plus className="w-4 h-4" />
                                        New Interview
                                    </Button>
                                }
                            />
                            <Button
                                onClick={() => {
                                    setMobileMenuOpen(false);
                                    handleSignOut();
                                }}
                                variant="outline"
                                className="w-full text-red-400 border-red-500/30 hover:bg-red-950/40 bg-transparent rounded-xl flex items-center justify-center gap-2 text-sm h-10"
                            >
                                <LogOut className="w-4 h-4" />
                                Sign Out
                            </Button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                            <Button
                                asChild
                                variant="outline"
                                className="text-white border-white/20 bg-transparent rounded-xl text-sm"
                                onClick={() => setMobileMenuOpen(false)}
                            >
                                <Link href="/sign_in">Login</Link>
                            </Button>
                            <Button
                                asChild
                                className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm"
                                onClick={() => setMobileMenuOpen(false)}
                            >
                                <Link href="/sign_up">Register</Link>
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </nav>
    );
};

export default Navbar;
