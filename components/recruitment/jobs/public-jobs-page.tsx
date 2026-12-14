"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { apiClient } from "@/lib/recruitment/api-client"
import { Search, MapPin, ArrowRight, Loader2, X } from "lucide-react"
import type { JobPosting } from "@/lib/recruitment/types"
import { stripHtmlToText } from "@/lib/recruitment/job-content"
import { MarketingShell } from "./marketing-shell"

const toPlainText = (value?: string) => (value ? stripHtmlToText(value) : "")

const inputClass =
    "h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"

export default function PublicJobsPage() {
    const [jobs, setJobs] = useState<JobPosting[]>([])
    const [loading, setLoading] = useState(true)
    const [query, setQuery] = useState("")
    const [location, setLocation] = useState("")
    const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

    const runSearch = useCallback(async (q: string, loc: string) => {
        setLoading(true)
        try {
            const hasSearch = q.trim() || loc.trim()
            const response = hasSearch
                ? await apiClient.publicJobSearch(q.trim(), loc.trim() || null, 0, 40, "Open")
                : await apiClient.publicGetAllJobs(0, 40, "Open")
            setJobs(response.jobs || [])
        } catch {
            setJobs([])
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        if (debounceTimer.current) clearTimeout(debounceTimer.current)
        debounceTimer.current = setTimeout(() => {
            void runSearch(query, location)
        }, 400)
        return () => {
            if (debounceTimer.current) clearTimeout(debounceTimer.current)
        }
    }, [query, location, runSearch])

    return (
        <MarketingShell>
            {/* Hero */}
            <section className="border-b border-slate-200 dark:border-slate-800">
                <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
                    <p className="text-sm font-semibold text-green-700 dark:text-green-300">Careers</p>
                    <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
                        Open roles
                    </h1>
                    <p className="mt-4 max-w-2xl text-lg leading-7 text-slate-600 dark:text-slate-300">
                        Browse the roles open across businesses running on Colossal Hub. Find one that fits and apply in a few minutes.
                    </p>

                    {/* Search */}
                    <div className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-3">
                        <div className="relative md:col-span-2">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search job titles or keywords"
                                className={inputClass}
                            />
                            {loading && (query || location) ? (
                                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-primary" />
                            ) : query ? (
                                <button onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" aria-label="Clear search">
                                    <X className="h-4 w-4" />
                                </button>
                            ) : null}
                        </div>
                        <div className="relative">
                            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                                value={location}
                                onChange={(e) => setLocation(e.target.value)}
                                placeholder="Location"
                                className={inputClass}
                            />
                            {location && (
                                <button onClick={() => setLocation("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" aria-label="Clear location">
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* Results */}
            <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
                {loading ? (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="h-44 animate-pulse rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50" />
                        ))}
                    </div>
                ) : jobs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 py-16 text-center dark:border-slate-700">
                        <p className="text-sm text-slate-500 dark:text-slate-400">No open roles right now. Check back soon.</p>
                    </div>
                ) : (
                    <>
                        <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">
                            {jobs.length} open {jobs.length === 1 ? "role" : "roles"}
                        </p>
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            {jobs.map((job) => {
                                const descriptionPreview = toPlainText(job.job_description)
                                return (
                                    <Link
                                        key={job.name}
                                        href={`/recruitment/jobs/${encodeURIComponent(job.name)}`}
                                        className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition hover:border-primary/40 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <h2 className="text-base font-semibold leading-snug text-slate-900 group-hover:text-primary dark:text-white">
                                                    {job.job_title}
                                                </h2>
                                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                                                    {job.company && <span>{job.company}</span>}
                                                    {job.location && (
                                                        <span className="inline-flex items-center gap-1">
                                                            <MapPin className="h-3.5 w-3.5" />
                                                            {job.location}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <span className="shrink-0 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-700 dark:bg-green-900/40 dark:text-green-300">
                                                Open
                                            </span>
                                        </div>
                                        {descriptionPreview && (
                                            <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                                                {descriptionPreview}
                                            </p>
                                        )}
                                        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                                            View details
                                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                                        </span>
                                    </Link>
                                )
                            })}
                        </div>
                    </>
                )}
            </section>
        </MarketingShell>
    )
}
